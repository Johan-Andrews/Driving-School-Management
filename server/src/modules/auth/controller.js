import { created, ok } from '../../shared/respond.js';
import * as service from './service.js';

export function login(req, res, next) {
  try {
    const { user, token } = service.login(req.body);
    res.cookie('fg_token', token, {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    return ok(res, { user });
  } catch (err) {
    next(err);
  }
}

export function register(req, res, next) {
  try {
    const { user, token, learnerId, guardianId, linkedLearnerId } = service.register(req.body);
    res.cookie('fg_token', token, {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    return created(res, { user, learnerId, guardianId, linkedLearnerId });
  } catch (err) {
    next(err);
  }
}

export function logout(_req, res) {
  res.clearCookie('fg_token');
  return ok(res, { loggedOut: true });
}

export function me(req, res) {
  return ok(res, { user: req.user });
}

export function forgotPassword(req, res, next) {
  try {
    return ok(res, service.requestPasswordReset(req.body));
  } catch (err) {
    next(err);
  }
}

export function resetPassword(req, res, next) {
  try {
    return ok(res, service.resetPassword(req.body));
  } catch (err) {
    next(err);
  }
}

export function changePassword(req, res, next) {
  try {
    return ok(res, service.changePassword(req.user.id, req.body));
  } catch (err) {
    next(err);
  }
}

export function getProfile(req, res, next) {
  try {
    return ok(res, service.getProfile(req.user.id));
  } catch (err) {
    next(err);
  }
}

export function updateProfile(req, res, next) {
  try {
    const { user, profile, token } = service.updateProfile(req.user.id, req.body);
    res.cookie('fg_token', token, {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    return ok(res, { user, profile });
  } catch (err) {
    next(err);
  }
}
