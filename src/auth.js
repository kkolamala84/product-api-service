const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const config = require('./config');

// Hash both sides first so timingSafeEqual always compares equal-length buffers.
function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function signIn(req, res) {
  const { username, password } = req.body || {};
  if (typeof username !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'username and password are required strings' } });
  }
  const ok = safeEqual(username, config.automationUsername) && safeEqual(password, config.automationPassword);
  if (!ok) {
    return res.status(401).json({ error: { code: 'INVALID_CREDENTIALS', message: 'Invalid username or password' } });
  }
  const accessToken = jwt.sign({ sub: username, role: 'automation' }, config.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: config.jwtExpiresIn,
    issuer: 'product-api-service',
    audience: 'product-api-clients',
  });
  return res.json({ accessToken, tokenType: 'Bearer', expiresIn: config.jwtExpiresIn });
}

function requireAuth(req, res, next) {
  const header = req.get('authorization') || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Missing Bearer token. POST /api/auth/signin first.' } });
  }
  try {
    req.user = jwt.verify(token, config.jwtSecret, {
      algorithms: ['HS256'],
      issuer: 'product-api-service',
      audience: 'product-api-clients',
    });
    return next();
  } catch {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid or expired Bearer token' } });
  }
}

module.exports = { signIn, requireAuth };
