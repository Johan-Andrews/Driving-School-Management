import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/requireRole.js';
import { validate } from '../../middleware/validate.js';
import { ok } from '../../shared/respond.js';
import { badRequest, forbidden, notFound, unauthorized } from '../../shared/errors.js';
import {
  getProviderStatus,
  validateTemplatePlaceholders,
  verifyMetaWebhookSignature,
} from './providers.js';
import * as repo from './repo.js';
import { runAllReminderJobs } from '../../jobs/index.js';

export const basePath = '/notifications';
export const router = Router();

const templateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9_]+$/, 'Use lowercase letters, numbers, and underscores'),
  channel: z.enum(['in_app', 'whatsapp', 'sms', 'email', 'push']),
  language: z.enum(['en', 'mr', 'hi']).default('en'),
  subject: z.string().trim().max(200).nullable().optional(),
  body: z.string().trim().min(3).max(2000),
});

const listQuerySchema = z.object({
  status: z.enum(['queued', 'sent', 'delivered', 'failed', 'cancelled']).optional(),
  channel: z.enum(['in_app', 'whatsapp', 'sms', 'email', 'push']).optional(),
  q: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().positive().optional().default(1),
  pageSize: z.coerce.number().int().positive().max(200).optional().default(100),
});

const inboxQuerySchema = z.object({
  filter: z.enum(['all', 'unread', 'read']).optional().default('all'),
  page: z.coerce.number().int().positive().optional().default(1),
  pageSize: z.coerce.number().int().positive().max(100).optional().default(30),
});

const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

const recipientsQuerySchema = z.object({
  role: z.enum(['owner', 'office_staff', 'instructor', 'learner', 'guardian']).optional(),
  q: z.string().trim().max(120).optional(),
});

const sendSchema = z.object({
  recipientUserIds: z.array(z.coerce.number().int().positive()).min(1, 'Select at least one recipient').max(200),
  title: z.string().trim().min(2, 'Subject must be at least 2 characters').max(120),
  message: z.string().trim().min(1, 'Message cannot be empty').max(2000),
  channel: z.enum(['in_app', 'whatsapp', 'sms', 'email', 'push']).optional().default('in_app'),
  alsoSendInApp: z.boolean().optional().default(true),
});

const replySchema = z.object({
  message: z.string().trim().min(1, 'Reply cannot be empty').max(2000),
});

const sentQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional().default(1),
  pageSize: z.coerce.number().int().positive().max(100).optional().default(50),
});

// ---------------------------------------------------------------------
// WhatsApp Business Cloud API Webhooks (challenge + HMAC-verified receipts)
// ---------------------------------------------------------------------
router.get('/webhooks/whatsapp', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  const expectedToken = process.env.WHATSAPP_VERIFY_TOKEN;

  if (!expectedToken) {
    return res.status(503).json({
      error: { code: 'WEBHOOK_NOT_CONFIGURED', message: 'WHATSAPP_VERIFY_TOKEN is not configured' },
    });
  }
  if (mode === 'subscribe' && token === expectedToken) {
    return res.status(200).send(challenge);
  }
  return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Webhook verification failed' } });
});

router.post('/webhooks/whatsapp', (req, res, next) => {
  if (!process.env.WHATSAPP_APP_SECRET) {
    return res.status(503).json({
      error: { code: 'WEBHOOK_NOT_CONFIGURED', message: 'WHATSAPP_APP_SECRET is not configured' },
    });
  }
  const signature = req.get('x-hub-signature-256');
  if (!verifyMetaWebhookSignature(req.rawBody, signature)) {
    return next(unauthorized('Invalid WhatsApp webhook signature'));
  }

  let receiptsUpdated = 0;
  let repliesLogged = 0;

  const entries = Array.isArray(req.body?.entry) ? req.body.entry : [];
  for (const entry of entries) {
    const changes = Array.isArray(entry?.changes) ? entry.changes : [];
    for (const change of changes) {
      const value = change?.value || {};
      const statuses = Array.isArray(value.statuses) ? value.statuses : [];
      for (const st of statuses) {
        const mapped =
          st.status === 'delivered' || st.status === 'read'
            ? 'delivered'
            : st.status === 'failed'
              ? 'failed'
              : null;
        if (!mapped) continue;
        const errTitle = st.errors?.[0]?.title || st.errors?.[0]?.message || null;
        const resUpdate = repo.applyDeliveryReceipt({
          providerMessageId: st.id,
          status: mapped,
          error: errTitle,
        });
        if (resUpdate.updated) receiptsUpdated += 1;
      }

      // Incoming replies are logged separately — NEVER auto-cancel or reschedule lessons
      const messages = Array.isArray(value.messages) ? value.messages : [];
      for (const msg of messages) {
        repo.logIncomingWhatsAppReply({
          from: msg.from || null,
          text: msg.text?.body || msg.type || '',
          messageId: msg.id || null,
          timestamp: msg.timestamp || null,
        });
        repliesLogged += 1;
      }
    }
  }

  return ok(res, { receiptsUpdated, repliesLogged });
});

// ---------------------------------------------------------------------
// Authenticated User Inbox (strictly scoped to the logged-in user)
// ---------------------------------------------------------------------
const INBOX_ROLES = ['owner', 'office_staff', 'instructor', 'learner', 'guardian'];

router.get('/inbox', requireAuth, requireRole(...INBOX_ROLES), validate(inboxQuerySchema, 'query'), (req, res) => {
  const { rows, meta } = repo.listInbox({
    user: req.user,
    filter: req.query.filter,
    page: req.query.page,
    pageSize: req.query.pageSize,
  });
  return ok(res, rows, meta);
});

router.get('/inbox/unread-count', requireAuth, requireRole(...INBOX_ROLES), (req, res) => {
  return ok(res, { unreadCount: repo.getUnreadCount({ user: req.user }) });
});

router.patch('/inbox/:id/read', requireAuth, requireRole(...INBOX_ROLES), validate(idParamSchema, 'params'), (req, res, next) => {
  const result = repo.markInboxNotificationRead({ id: req.params.id, user: req.user });
  if (result.notFound) return next(notFound('Notification not found'));
  if (result.forbidden) return next(forbidden('You cannot access another user\'s notification'));
  return ok(res, { notification: result.row, unreadCount: result.unreadCount });
});

router.post('/inbox/read-all', requireAuth, requireRole(...INBOX_ROLES), (req, res) => {
  return ok(res, repo.markAllInboxRead({ user: req.user }));
});

// ---------------------------------------------------------------------
// Two-way Messaging: Recipients, Send (staff/owner/instructor), Sent & Reply
// ---------------------------------------------------------------------
const SEND_ROLES = ['owner', 'office_staff', 'instructor'];

router.get('/recipients', requireAuth, requireRole(...SEND_ROLES), validate(recipientsQuerySchema, 'query'), (req, res) => {
  const rows = repo.listRecipients({
    user: req.user,
    role: req.query.role,
    q: req.query.q,
  });
  return ok(res, rows);
});

router.post('/send', requireAuth, requireRole(...SEND_ROLES), validate(sendSchema), (req, res, next) => {
  const result = repo.sendCustomNotifications({
    sender: req.user,
    recipientUserIds: req.body.recipientUserIds,
    title: req.body.title,
    message: req.body.message,
    channel: req.body.channel,
    alsoSendInApp: req.body.alsoSendInApp,
  });
  if (result.sent === 0) {
    return next(badRequest('No valid active recipients found'));
  }
  return ok(res, result);
});

router.get('/sent', requireAuth, requireRole(...INBOX_ROLES), validate(sentQuerySchema, 'query'), (req, res) => {
  const { rows, meta } = repo.listSentNotifications({
    user: req.user,
    page: req.query.page,
    pageSize: req.query.pageSize,
  });
  return ok(res, rows, meta);
});

router.post('/:id/reply', requireAuth, requireRole(...INBOX_ROLES), validate(idParamSchema, 'params'), validate(replySchema), (req, res, next) => {
  const result = repo.replyToNotification({
    id: req.params.id,
    user: req.user,
    message: req.body.message,
  });
  if (result.notFound) return next(notFound('Notification not found'));
  if (result.forbidden) return next(forbidden('You cannot reply to another user\'s notification'));
  if (result.noRecipient) return next(badRequest('No recipient available for this reply'));
  return ok(res, result);
});

// ---------------------------------------------------------------------
// Owner-only Global Notification Management & Configuration
// ---------------------------------------------------------------------
router.get('/providers/status', requireAuth, requireRole('owner'), (_req, res) => {
  return ok(res, getProviderStatus());
});

router.get('/templates', requireAuth, requireRole('owner'), (_req, res) => {
  return ok(res, repo.listTemplates());
});

router.put('/templates', requireAuth, requireRole('owner'), validate(templateSchema), (req, res, next) => {
  const check = validateTemplatePlaceholders(req.body.body, req.body.subject);
  if (!check.valid) {
    return next(badRequest(check.errors.join('; '), 'INVALID_PLACEHOLDER', { errors: check.errors }));
  }
  return ok(res, repo.upsertTemplate(req.body));
});

router.get('/', requireAuth, requireRole('owner'), validate(listQuerySchema, 'query'), (req, res) => {
  const { rows, meta } = repo.listNotifications(req.query);
  return ok(res, rows, meta);
});

router.post('/dispatch', requireAuth, requireRole('owner'), async (_req, res, next) => {
  try {
    return ok(res, await repo.dispatchQueuedNotifications({ respectBackoff: false }));
  } catch (err) {
    next(err);
  }
});

router.post('/run-jobs', requireAuth, requireRole('owner'), async (_req, res, next) => {
  try {
    const summary = runAllReminderJobs();
    const dispatch = await repo.dispatchQueuedNotifications({ respectBackoff: false });
    return ok(res, { jobs: summary, dispatch });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/retry', requireAuth, requireRole('owner'), validate(idParamSchema, 'params'), (req, res, next) => {
  const result = repo.retryNotification(req.params.id);
  if (result.notFound) return next(notFound('Notification not found'));
  if (result.invalidStatus) {
    return next(badRequest(`Only failed notifications can be retried (current status: '${result.invalidStatus}')`));
  }
  return ok(res, result.row);
});

router.post('/:id/cancel', requireAuth, requireRole('owner'), validate(idParamSchema, 'params'), (req, res, next) => {
  const result = repo.cancelNotification(req.params.id);
  if (result.notFound) return next(notFound('Notification not found'));
  if (result.invalidStatus) {
    return next(badRequest(`Only queued notifications can be cancelled (current status: '${result.invalidStatus}')`));
  }
  return ok(res, result.row);
});
