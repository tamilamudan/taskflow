import jwt from 'jsonwebtoken';

export function getJwtSecret() {
  const secret = typeof process.env.JWT_SECRET === 'string' ? process.env.JWT_SECRET.trim() : '';
  if (process.env.NODE_ENV === 'production' && !secret) {
    throw new Error('JWT_SECRET environment variable must be set in production.');
  }
  return secret || 'taskflow_dev_jwt_secret_change_in_production';
}

export function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      message: 'Authentication required. Missing or malformed Bearer token.'
    });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({
      message: 'Authentication required. Token cannot be empty.'
    });
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    if (!decoded || typeof decoded !== 'object' || !decoded.id) {
      return res.status(401).json({
        message: 'Invalid authentication token.'
      });
    }

    req.user = {
      id: decoded.id,
      name: decoded.name,
      email: decoded.email
    };

    return next();
  } catch {
    return res.status(401).json({
      message: 'Invalid or expired authentication token.'
    });
  }
}

export default authMiddleware;
