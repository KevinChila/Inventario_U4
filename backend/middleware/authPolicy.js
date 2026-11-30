const { publicRegistration } = require('../utils/config');

function limitAttempts(maxAttempts) {
  const windowMs = 15 * 60 * 1000;
  const attempts = new Map();
  setInterval(() => {
    const now = Date.now();
    for (const [ip, entry] of attempts) if (entry.until <= now) attempts.delete(ip);
  }, windowMs).unref();
  return (req, res, next) => {
    const now = Date.now();
    let entry = attempts.get(req.ip);
    if (!entry || entry.until <= now) {
      entry = { count: 0, until: now + windowMs };
      attempts.set(req.ip, entry);
    }
    if (++entry.count <= maxAttempts) return next();
    res.set('Retry-After', String(Math.ceil((entry.until - now) / 1000)));
    return res.status(429).json({ error: { code: 'TOO_MANY_REQUESTS', message: 'Demasiados intentos. Intenta más tarde.' } });
  };
}

function allowRegistration(req, res, next) {
  if (publicRegistration) return next();
  return res.status(403).json({ error: { code: 'REGISTRATION_DISABLED', message: 'El registro público está deshabilitado.' } });
}

module.exports = { loginLimit: limitAttempts(15), registrationLimit: limitAttempts(8), allowRegistration };
