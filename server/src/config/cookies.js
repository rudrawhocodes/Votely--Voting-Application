const VALID_SAMESITE = new Set(['lax', 'strict', 'none']);

export function cookieOptions() {
  const isProd = process.env.NODE_ENV === 'production';
  let sameSite = process.env.COOKIE_SAMESITE || (isProd ? 'none' : 'lax');
  if (!VALID_SAMESITE.has(sameSite)) {
    sameSite = isProd ? 'none' : 'lax';
  }
  const secure = sameSite === 'none' ? true : (isProd || process.env.COOKIE_SECURE === 'true');
  return {
    httpOnly: true,
    secure,
    sameSite,
    path: '/',
  };
}

export function clearCookieOptions() {
  return cookieOptions();
}