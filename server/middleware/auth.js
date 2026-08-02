import jwt from 'jsonwebtoken';
import { createErrorResponse } from '../models.js';

const JWT_SECRET = process.env.JWT_SECRET || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiYWRtaW4iOnRydWUsImlhdCI6MTUxNjIzOTAyMn0.KMUFsIDTnFmyG3nMiGM6H9FNFUROf3wh7SmqJp-QV30';

/**
 * JWT Authentication Middleware
 * Verifies Bearer token from Authorization header
 * Attaches user object to req.user
 */
export function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json(createErrorResponse('Authentication required', 'AUTH_REQUIRED'));
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = {
      userId: decoded.userId,
      email: decoded.email,
      role: decoded.role
    };
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json(createErrorResponse('Token expired, please login again', 'TOKEN_EXPIRED'));
    }
    return res.status(401).json(createErrorResponse('Invalid token', 'AUTH_ERROR'));
  }
}

/**
 * Generate a JWT token for a user
 * @param {Object} user - User object { id, email, role }
 * @returns {string} JWT token
 */
export function generateToken(user) {
  return jwt.sign(
    { userId: user.id, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: '24h' }
  );
}

export { JWT_SECRET };
