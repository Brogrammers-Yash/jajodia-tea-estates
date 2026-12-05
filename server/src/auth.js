import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

// Allow at most 8 login attempts per minute from one address.
const attempts = new Map();
export function loginLimiter(req, res, next) {
  const now = Date.now();
  const key = req.ip;
  const recent = (attempts.get(key) || []).filter((t) => now - t < 60_000);
  if (recent.length >= 8) {
    return res.status(429).json({ error: 'Too many attempts. Wait a minute and try again.' });
  }
  recent.push(now);
  attempts.set(key, recent);
  next();
}

export function login(req, res) {
  const given = Buffer.from(String((req.body && req.body.password) || ''));
  const expected = Buffer.from(process.env.ADMIN_PASSWORD || '');
  const ok = given.length === expected.length && given.length > 0 && crypto.timingSafeEqual(given, expected);
  if (!ok) return res.status(401).json({ error: 'Wrong password' });
  const token = jwt.sign({ role: 'admin' }, process.env.JWT_SECRET, { expiresIn: '30d' });
  res.json({ token });
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  try {
    jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Please sign in' });
  }
}
