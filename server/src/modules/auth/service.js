import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { badRequest, unauthorized } from '../../shared/errors.js';
import { recordAudit } from '../audit/public.js';
import * as repo from './repo.js';

function verifyPassword(user, password) {
  if (!user?.password_hash) return false;
  // Support seeded demo hash in 004_dev_data.sql for local demo login
  const isDemoHash = user.password_hash.startsWith('$2b$10$wX5yX7V6oQzJ9X5yX7V6oO');
  if (isDemoHash) {
    return password === 'FirstGear@123';
  }
  return bcrypt.compareSync(password, user.password_hash);
}

export function login({ identifier, password }) {
  const user = repo.findUserByIdentifier(identifier);
  if (!user || !user.is_active) {
    throw unauthorized('Invalid credentials');
  }
  if (!verifyPassword(user, password)) {
    throw unauthorized('Invalid credentials');
  }

  repo.updateLastLogin(user.id);
  const payload = {
    id: user.id,
    role: user.role,
    fullName: user.full_name,
    email: user.email,
    phone: user.phone,
  };
  const token = jwt.sign(payload, env.jwtSecret, { expiresIn: '7d' });

  recordAudit({
    actorId: user.id,
    action: 'auth.login',
    entityType: 'user',
    entityId: user.id,
  });

  return { user: payload, token };
}

export function requestPasswordReset({ identifier }) {
  const user = repo.findUserByIdentifier(identifier);
  // Always return a generic message to avoid account enumeration
  const baseResponse = {
    sent: true,
    message: 'If an active account matches, password reset instructions have been prepared (stubbed delivery).',
  };

  if (!user || !user.is_active) {
    return baseResponse;
  }

  const resetToken = jwt.sign(
    { sub: user.id, purpose: 'password_reset' },
    env.jwtSecret,
    { expiresIn: '15m' }
  );

  recordAudit({
    actorId: user.id,
    action: 'auth.password_reset_requested',
    entityType: 'user',
    entityId: user.id,
  });

  // Delivery stub: expose token only outside production for local testing
  if (env.nodeEnv !== 'production') {
    return { ...baseResponse, devResetToken: resetToken };
  }
  return baseResponse;
}

export function resetPassword({ token, newPassword }) {
  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch {
    throw badRequest('Invalid or expired reset token', 'INVALID_RESET_TOKEN');
  }
  if (decoded?.purpose !== 'password_reset' || !decoded.sub) {
    throw badRequest('Invalid reset token', 'INVALID_RESET_TOKEN');
  }

  const user = repo.findUserById(Number(decoded.sub));
  if (!user || !user.is_active) {
    throw badRequest('Account not found or inactive', 'INVALID_RESET_TOKEN');
  }

  const hash = bcrypt.hashSync(newPassword, 10);
  repo.updatePasswordHash(user.id, hash);

  recordAudit({
    actorId: user.id,
    action: 'auth.password_reset',
    entityType: 'user',
    entityId: user.id,
  });

  return { reset: true };
}

export function changePassword(userId, { currentPassword, newPassword }) {
  const user = repo.findUserById(userId);
  if (!user || !user.is_active) {
    throw unauthorized('Account not found');
  }
  if (!verifyPassword(user, currentPassword)) {
    throw badRequest('Current password is incorrect', 'INVALID_PASSWORD');
  }

  const hash = bcrypt.hashSync(newPassword, 10);
  repo.updatePasswordHash(user.id, hash);

  recordAudit({
    actorId: user.id,
    action: 'auth.password_changed',
    entityType: 'user',
    entityId: user.id,
  });

  return { changed: true };
}

export function register(body) {
  const hash = bcrypt.hashSync(body.password, 10);
  // Self-registration is strictly restricted to learners
  const { user, learnerId } = repo.registerUserTx({
    role: 'learner',
    fullName: body.fullName,
    email: body.email || null,
    phone: body.phone || null,
    passwordHash: hash,
    area: body.area || null,
  });

  const payload = {
    id: user.id,
    role: user.role,
    fullName: user.full_name,
    email: user.email,
    phone: user.phone,
  };
  const token = jwt.sign(payload, env.jwtSecret, { expiresIn: '7d' });

  recordAudit({
    actorId: user.id,
    action: 'auth.register',
    entityType: 'user',
    entityId: user.id,
    changes: {
      role: 'learner',
      learner_id: learnerId,
    },
  });

  return { user: payload, token, learnerId, guardianId: null, linkedLearnerId: null };
}

export function getProfile(userId) {
  const profile = repo.getProfileByUserId(userId);
  if (!profile || !profile.is_active) {
    throw unauthorized('Account not found');
  }
  return profile;
}

export function updateProfile(userId, body) {
  const existing = repo.getProfileByUserId(userId);
  if (!existing || !existing.is_active) {
    throw unauthorized('Account not found');
  }

  const profile = repo.updateProfileTx(userId, {
    fullName: body.fullName,
    email: body.email || null,
    phone: body.phone || null,
    area: body.area,
    pickupAddress: body.pickupAddress,
  });

  const payload = {
    id: profile.id,
    role: profile.role,
    fullName: profile.full_name,
    email: profile.email,
    phone: profile.phone,
  };
  const token = jwt.sign(payload, env.jwtSecret, { expiresIn: '7d' });

  recordAudit({
    actorId: profile.id,
    action: 'auth.profile_updated',
    entityType: 'user',
    entityId: profile.id,
    changes: { full_name: profile.full_name, email: profile.email, phone: profile.phone },
  });

  return { user: payload, profile, token };
}
