import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { generateToken, authMiddleware } from '../middleware/auth.js';
import { createErrorResponse } from '../models.js';

const router = Router();

// In-memory user store
const users = [];

// Valid roles
const VALID_ROLES = ['Maintenance Engineer', 'Production Engineer', 'Plant Manager', 'Reliability Team'];

// Create default admin user at startup
async function createDefaultUser() {
  const hashedPassword = await bcrypt.hash('admin123', 10);
  users.push({
    id: uuidv4(),
    name: 'Admin User',
    email: 'admin@unominda.com',
    password: hashedPassword,
    role: 'Plant Manager',
    createdAt: new Date().toISOString()
  });
  console.log('Default user created: admin@unominda.com / admin123');
}
createDefaultUser();

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role } = req.body;

    // Validation
    if (!name || name.length < 2 || name.length > 100) {
      return res.status(400).json(createErrorResponse('Name must be 2-100 characters', 'VALIDATION_ERROR'));
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json(createErrorResponse('Valid email is required', 'VALIDATION_ERROR'));
    }

    if (!password || password.length < 8) {
      return res.status(400).json(createErrorResponse('Password must be at least 8 characters', 'VALIDATION_ERROR'));
    }

    if (!role || !VALID_ROLES.includes(role)) {
      return res.status(400).json(createErrorResponse(`Role must be one of: ${VALID_ROLES.join(', ')}`, 'VALIDATION_ERROR'));
    }

    // Check duplicate email
    const existingUser = users.find(u => u.email === email.toLowerCase());
    if (existingUser) {
      return res.status(400).json(createErrorResponse('Email is already registered', 'VALIDATION_ERROR'));
    }

    // Hash password and create user
    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = {
      id: uuidv4(),
      name,
      email: email.toLowerCase(),
      password: hashedPassword,
      role,
      createdAt: new Date().toISOString()
    };
    users.push(newUser);

    res.status(201).json({
      user: { id: newUser.id, name: newUser.name, email: newUser.email, role: newUser.role }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json(createErrorResponse('Registration failed', 'INTERNAL_ERROR'));
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json(createErrorResponse('Email and password are required', 'VALIDATION_ERROR'));
    }

    // Find user
    const user = users.find(u => u.email === email.toLowerCase());
    if (!user) {
      return res.status(401).json(createErrorResponse('Invalid credentials', 'AUTH_ERROR'));
    }

    // Verify password
    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      return res.status(401).json(createErrorResponse('Invalid credentials', 'AUTH_ERROR'));
    }

    // Generate token
    const token = generateToken(user);

    res.json({
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json(createErrorResponse('Login failed', 'INTERNAL_ERROR'));
  }
});

// POST /api/auth/demo-login — Instant guest access (no credentials needed)
router.post('/demo-login', (req, res) => {
  try {
    const demoUser = {
      id: 'demo-user-001',
      name: 'Demo Visitor',
      email: 'demo@factoryassist.app',
      role: 'Plant Manager'
    };

    const token = generateToken(demoUser);

    res.json({
      token,
      user: { id: demoUser.id, name: demoUser.name, email: demoUser.email, role: demoUser.role }
    });
  } catch (error) {
    console.error('Demo login error:', error);
    res.status(500).json(createErrorResponse('Demo login failed', 'INTERNAL_ERROR'));
  }
});

// POST /api/auth/forgot-password
router.post('/forgot-password', (req, res) => {
  const { email } = req.body;

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json(createErrorResponse('Valid email is required', 'VALIDATION_ERROR'));
  }

  // Mock response — always return success (don't reveal if email exists)
  res.json({ message: 'If this email is registered, a password reset link has been sent.' });
});

// GET /api/auth/me — Get current user profile
router.get('/me', authMiddleware, (req, res) => {
  const user = users.find(u => u.id === req.user.userId);
  if (!user) {
    return res.status(404).json(createErrorResponse('User not found', 'NOT_FOUND'));
  }

  res.json({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt
  });
});

export default router;
