import crypto from 'node:crypto';
import net from 'node:net';
import tls from 'node:tls';

export const SUPPORTED_PLACEHOLDER_PATTERN = /^[a-z][a-z0-9_]*$/;

export function extractPlaceholders(text = '') {
  if (!text) return [];
  const found = new Set();
  const re = /\{\{\s*([^{}]+?)\s*\}\}/g;
  let match;
  while ((match = re.exec(text)) !== null) {
    found.add(match[1]);
  }
  return [...found];
}

export function validateTemplatePlaceholders(body = '', subject = '') {
  const invalid = [];
  const fields = [
    { name: 'body', value: body || '' },
    { name: 'subject', value: subject || '' },
  ];

  for (const field of fields) {
    const stripped = field.value.replace(/\{\{[^{}]+\}\}/g, '');
    if (stripped.includes('{{') || stripped.includes('}}')) {
      invalid.push(`Unbalanced placeholder braces in ${field.name}`);
      continue;
    }
    const placeholders = extractPlaceholders(field.value);
    for (const p of placeholders) {
      if (!SUPPORTED_PLACEHOLDER_PATTERN.test(p)) {
        invalid.push(`Invalid placeholder '{{${p}}}' in ${field.name} (use lowercase_snake_case)`);
      }
    }
  }

  return {
    valid: invalid.length === 0,
    errors: invalid,
    placeholders: [...new Set([...extractPlaceholders(subject), ...extractPlaceholders(body)])],
  };
}

export function renderTemplate(templateBody, payload = {}) {
  if (!templateBody) return '';
  return templateBody.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key) =>
    payload[key] !== undefined && payload[key] !== null ? String(payload[key]) : ''
  );
}

export function normalizePhoneE164Digits(phone = '') {
  const digits = String(phone).replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function getProviderStatus() {
  const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_FROM);
  const whatsappConfigured = Boolean(
    process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_ACCESS_TOKEN
  );
  const twilioConfigured = Boolean(
    process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM
  );
  const smsWebhookConfigured = Boolean(process.env.SMS_WEBHOOK_URL);
  const pushConfigured = Boolean(process.env.PUSH_WEBHOOK_URL);

  return {
    in_app: {
      configured: true,
      provider: 'sqlite_inbox',
      reason: null,
    },
    email: {
      configured: smtpConfigured,
      provider: smtpConfigured ? 'smtp' : null,
      reason: smtpConfigured ? null : 'Set SMTP_HOST and SMTP_FROM (plus SMTP_PORT, SMTP_USER, SMTP_PASS) in server/.env',
    },
    whatsapp: {
      configured: whatsappConfigured,
      provider: whatsappConfigured ? 'whatsapp_cloud_api' : null,
      reason: whatsappConfigured
        ? null
        : 'Set WHATSAPP_PHONE_NUMBER_ID and WHATSAPP_ACCESS_TOKEN in server/.env',
    },
    sms: {
      configured: twilioConfigured || smsWebhookConfigured,
      provider: twilioConfigured ? 'twilio' : smsWebhookConfigured ? 'webhook' : null,
      reason:
        twilioConfigured || smsWebhookConfigured
          ? null
          : 'Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM or SMS_WEBHOOK_URL in server/.env',
    },
    push: {
      configured: pushConfigured,
      provider: pushConfigured ? 'webhook' : null,
      reason: pushConfigured ? null : 'Set PUSH_WEBHOOK_URL in server/.env',
    },
  };
}

// Minimal dependency-free SMTP client supporting plain TCP, implicit TLS (465), and STARTTLS (587)
function createSmtpReader(socket) {
  let buffer = '';
  const waiters = [];

  const onData = (chunk) => {
    buffer += chunk.toString('utf8');
    while (waiters.length > 0) {
      const lines = buffer.split(/\r?\n/);
      // Need a complete response ending with "XYZ ..." (space after 3-digit code)
      let endIdx = -1;
      for (let i = 0; i < lines.length - 1; i += 1) {
        if (/^\d{3} /.test(lines[i])) {
          endIdx = i;
          break;
        }
      }
      if (endIdx === -1) break;
      const response = lines.slice(0, endIdx + 1).join('\n');
      buffer = lines.slice(endIdx + 1).join('\n');
      const { resolve } = waiters.shift();
      resolve(response);
    }
  };

  const onError = (err) => {
    while (waiters.length > 0) {
      const { reject } = waiters.shift();
      reject(err);
    }
  };

  socket.on('data', onData);
  socket.on('error', onError);

  return {
    read: () =>
      new Promise((resolve, reject) => {
        waiters.push({ resolve, reject });
        onData(Buffer.alloc(0));
      }),
    detach: () => {
      socket.off('data', onData);
      socket.off('error', onError);
    },
  };
}

function assertSmtpCode(response, expectedCodes) {
  const code = Number(String(response).slice(0, 3));
  if (!expectedCodes.includes(code)) {
    throw new Error(`SMTP error (${code}): ${String(response).trim()}`);
  }
}

async function sendViaSmtp({ recipient, subject, message }) {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const from = process.env.SMTP_FROM;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const useImplicitTls = process.env.SMTP_SECURE === 'true' || port === 465;

  if (!host || !from) {
    return {
      notConfigured: true,
      reason: 'SMTP email provider not configured (missing SMTP_HOST or SMTP_FROM)',
    };
  }

  const openSocket = () =>
    new Promise((resolve, reject) => {
      const sock = useImplicitTls
        ? tls.connect({ host, port, servername: host }, () => resolve(sock))
        : net.connect({ host, port }, () => resolve(sock));
      sock.setTimeout(15_000, () => {
        sock.destroy(new Error('SMTP connection timed out'));
      });
      sock.once('error', reject);
    });

  let socket = await openSocket();
  let reader = createSmtpReader(socket);

  const cmd = async (line, expected) => {
    socket.write(`${line}\r\n`);
    const resp = await reader.read();
    assertSmtpCode(resp, expected);
    return resp;
  };

  try {
    assertSmtpCode(await reader.read(), [220]);
    const ehloResp = await cmd(`EHLO firstgear.local`, [250]);

    if (!useImplicitTls && /STARTTLS/i.test(ehloResp)) {
      await cmd('STARTTLS', [220]);
      reader.detach();
      socket = await new Promise((resolve, reject) => {
        const tlsSock = tls.connect({ socket, servername: host }, () => resolve(tlsSock));
        tlsSock.once('error', reject);
      });
      reader = createSmtpReader(socket);
      await cmd(`EHLO firstgear.local`, [250]);
    }

    if (user && pass) {
      await cmd('AUTH LOGIN', [334]);
      await cmd(Buffer.from(user).toString('base64'), [334]);
      await cmd(Buffer.from(pass).toString('base64'), [235]);
    }

    const msgId = `<${crypto.randomUUID()}@firstgear.local>`;
    await cmd(`MAIL FROM:<${from}>`, [250]);
    await cmd(`RCPT TO:<${recipient}>`, [250, 251]);
    await cmd('DATA', [354]);

    const safeBody = String(message || '').replace(/\r?\n\./g, '\r\n..');
    const mailData = [
      `From: ${from}`,
      `To: ${recipient}`,
      `Subject: ${subject || 'FirstGear Notification'}`,
      `Message-ID: ${msgId}`,
      `Date: ${new Date().toUTCString()}`,
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset=UTF-8',
      '',
      safeBody,
      '.',
      '',
    ].join('\r\n');

    socket.write(mailData);
    assertSmtpCode(await reader.read(), [250]);
    socket.write('QUIT\r\n');
    socket.end();

    return { accepted: true, delivered: false, providerMessageId: msgId };
  } catch (err) {
    socket.destroy();
    throw err;
  }
}

async function sendViaWhatsAppCloud({ recipient, message }) {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const apiVersion = process.env.WHATSAPP_API_VERSION || 'v21.0';

  if (!phoneNumberId || !accessToken) {
    return {
      notConfigured: true,
      reason: 'WhatsApp Business Cloud API not configured (missing WHATSAPP_PHONE_NUMBER_ID or WHATSAPP_ACCESS_TOKEN)',
    };
  }

  const to = normalizePhoneE164Digits(recipient);
  if (!to) throw new Error('Invalid recipient phone number for WhatsApp');

  const res = await fetch(`https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to,
      type: 'text',
      text: { body: message },
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg = data?.error?.message || `WhatsApp API HTTP ${res.status}`;
    throw new Error(errMsg);
  }

  return {
    accepted: true,
    delivered: false,
    providerMessageId: data?.messages?.[0]?.id || null,
  };
}

async function sendViaSms({ recipient, message, row }) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM;
  const webhookUrl = process.env.SMS_WEBHOOK_URL;

  if (sid && token && from) {
    const to = normalizePhoneE164Digits(recipient);
    const body = new URLSearchParams({ To: `+${to}`, From: from, Body: message });
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.message || `Twilio SMS HTTP ${res.status}`);
    }
    return { accepted: true, delivered: false, providerMessageId: data?.sid || null };
  }

  if (webhookUrl) {
    const headers = { 'Content-Type': 'application/json' };
    if (process.env.SMS_API_KEY) headers.Authorization = `Bearer ${process.env.SMS_API_KEY}`;
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({ to: recipient, message, notificationId: row?.id }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || `SMS webhook HTTP ${res.status}`);
    }
    return { accepted: true, delivered: false, providerMessageId: data?.id || data?.messageId || null };
  }

  return {
    notConfigured: true,
    reason: 'SMS provider not configured (missing Twilio credentials or SMS_WEBHOOK_URL)',
  };
}

async function sendViaPush({ recipient, subject, message, row }) {
  const webhookUrl = process.env.PUSH_WEBHOOK_URL;
  if (!webhookUrl) {
    return {
      notConfigured: true,
      reason: 'Push provider not configured (missing PUSH_WEBHOOK_URL)',
    };
  }
  const headers = { 'Content-Type': 'application/json' };
  if (process.env.PUSH_API_KEY) headers.Authorization = `Bearer ${process.env.PUSH_API_KEY}`;
  const res = await fetch(webhookUrl, {
    method: 'POST',
    headers,
    body: JSON.stringify({ to: recipient, title: subject || 'FirstGear', body: message, notificationId: row?.id }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Push webhook HTTP ${res.status}`);
  }
  return { accepted: true, delivered: false, providerMessageId: data?.id || null };
}

const defaultProviders = {
  in_app: async () => ({ accepted: true, delivered: true, providerMessageId: null }),
  email: sendViaSmtp,
  whatsapp: sendViaWhatsAppCloud,
  sms: sendViaSms,
  push: sendViaPush,
};

let providers = { ...defaultProviders };

export function registerNotificationProvider(channel, fn) {
  providers[channel] = fn;
}

export function resetDefaultProviders() {
  providers = { ...defaultProviders };
}

export async function sendViaProvider(channel, args) {
  const sender = providers[channel];
  if (!sender) {
    throw new Error(`No notification provider registered for channel '${channel}'`);
  }
  return sender(args);
}

/**
 * Verifies Meta X-Hub-Signature-256 HMAC header against the raw request body.
 */
export function verifyMetaWebhookSignature(rawBody, signatureHeader, appSecret = process.env.WHATSAPP_APP_SECRET) {
  if (!appSecret || !rawBody || !signatureHeader || !signatureHeader.startsWith('sha256=')) {
    return false;
  }
  const expected =
    'sha256=' + crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex');
  const a = Buffer.from(signatureHeader, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
