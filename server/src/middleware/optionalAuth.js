import jwt from 'jsonwebtoken';

/** Sets req.userId when a valid Bearer token is present; otherwise leaves it unset */
export function optionalAuth(req, _res, next) {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next();
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = payload.sub;
  } catch {
    /* invalid token — treat as anonymous */
  }
  next();
}
