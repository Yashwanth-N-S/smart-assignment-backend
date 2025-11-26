const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { auth } = require('../middleware/auth');

// Simple rate limiting
const loginAttempts = new Map();
const MAX_ATTEMPTS = 5;
const LOCKOUT_TIME = 15 * 60 * 1000; // 15 minutes

const rateLimiter = (req, res, next) => {
  const ip = req.ip || req.connection.remoteAddress;
  const attempts = loginAttempts.get(ip) || { count: 0, lastAttempt: 0 };
  
  if (attempts.count >= MAX_ATTEMPTS && Date.now() - attempts.lastAttempt < LOCKOUT_TIME) {
    return res.status(429).json({ message: 'Too many attempts. Try again later.' });
  }
  
  next();
};

const router = express.Router();

// Register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role, teacherCode } = req.body;
    
    // Input validation
    if (!name || !email || !password || !role) {
      return res.status(400).json({ message: 'All fields are required' });
    }
    
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }
    
    if (!['teacher', 'student'].includes(role)) {
      return res.status(400).json({ message: 'Invalid role' });
    }
    
    console.log('Registration attempt:', { name, email, role });
    
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      console.log('User already exists:', email);
      return res.status(400).json({ message: 'User already exists' });
    }

    // Verify teacher code if registering as teacher
    if (role === 'teacher') {
      const validTeacherCode = process.env.TEACHER_CODE || 'TEACHER2024';
      if (teacherCode !== validTeacherCode) {
        console.log('Invalid teacher code provided');
        return res.status(400).json({ message: 'Invalid teacher verification code' });
      }
    }

    const user = new User({ name, email, password, role });
    await user.save();
    console.log('User registered successfully:', email);

    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET not configured');
    }
    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '24h' });
    res.status(201).json({ token, user: { id: user._id, name, email, role } });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: error.message });
  }
});

// Login
router.post('/login', rateLimiter, async (req, res) => {
  const ip = req.ip || req.connection.remoteAddress;
  try {
    console.log('Login request received:', req.body);
    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password required' });
    }
    
    console.log('Looking for user:', email);
    const user = await User.findOne({ email });
    
    if (!user) {
      console.log('User not found:', email);
      return res.status(400).json({ message: 'User not found' });
    }
    
    console.log('User found, checking password...');
    const isValidPassword = await user.comparePassword(password);
    console.log('Password valid:', isValidPassword);
    
    if (!isValidPassword) {
      // Track failed attempts
      const attempts = loginAttempts.get(ip) || { count: 0, lastAttempt: 0 };
      loginAttempts.set(ip, { count: attempts.count + 1, lastAttempt: Date.now() });
      return res.status(400).json({ message: 'Invalid password' });
    }
    
    // Clear failed attempts on successful login
    loginAttempts.delete(ip);

    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET not configured');
    }
    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '24h' });
    console.log('Login successful, sending response');
    
    res.json({ 
      token, 
      user: { 
        id: user._id, 
        name: user.name, 
        email: user.email, 
        role: user.role 
      } 
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error: ' + error.message });
  }
});

// Get current user
router.get('/me', auth, (req, res) => {
  res.json({ user: { id: req.user._id, name: req.user.name, email: req.user.email, role: req.user.role } });
});

module.exports = router;