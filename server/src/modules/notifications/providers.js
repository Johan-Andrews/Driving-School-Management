export function renderTemplate(templateBody, payload = {}) {
  if (!templateBody) return JSON.stringify(payload);
  return templateBody.replace(/\{\{(\w+)\}\}/g, (_, key) =>
    payload[key] !== undefined && payload[key] !== null ? String(payload[key]) : ''
  );
}

const providers = {
  whatsapp: async ({ recipient, message }) => {
    console.log(`[WHATSAPP -> ${recipient}] ${message}`);
    return { delivered: true };
  },
  sms: async ({ recipient, message }) => {
    console.log(`[SMS -> ${recipient}] ${message}`);
    return { delivered: true };
  },
  email: async ({ recipient, subject, message }) => {
    console.log(`[EMAIL -> ${recipient}] ${subject || 'FirstGear Alert'}: ${message}`);
    return { delivered: true };
  },
  push: async ({ recipient, message }) => {
    console.log(`[PUSH -> ${recipient}] ${message}`);
    return { delivered: true };
  },
};

export function registerNotificationProvider(channel, fn) {
  providers[channel] = fn;
}

export async function sendViaProvider(channel, args) {
  const sender = providers[channel];
  if (!sender) {
    throw new Error(`No notification provider registered for channel '${channel}'`);
  }
  return sender(args);
}
