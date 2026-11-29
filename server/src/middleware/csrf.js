import crypto from 'crypto';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function generateCsrfToken() {
  return crypto.randomBytes(32).toString('hex');
}

export function csrfProtection(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();
  const headerToken = req.get('x-csrf-token');
  const cookieToken = req.cookies?.csrfToken;
  if (!headerToken || !cookieToken) {
    return res.status(403).json({ success: false, error: { code: 'CSRF_MISSING', message: 'CSRF token missing.' } });
  }
  if (!crypto.timingSafeEqual(Buffer.from(headerToken), Buffer.from(cookieToken))) {
    return res.status(403).json({ success: false, error: { code: 'CSRF_INVALID', message: 'CSRF token invalid.' } });
  }
  next();
}

export function issueCsrfToken(req, res) {
  const token = generateCsrfToken();
  res.cookie('csrfToken', token, { httpOnly: false, secure: process.env.NODE_ENV === 'production', sameSite: process.env.COOKIE_SAMESITE || 'lax', path: '/' });
  return token;
}