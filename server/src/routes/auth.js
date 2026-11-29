import express from 'express';
import User from '../models/User.js';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { protect } from '../middleware/auth.js';
import { cookieOptions, clearCookieOptions } from '../config/cookies.js';

const router = express.Router();

router.get('/me', protect, async (req, res) => {
  res.json({ user: req.user });
});

router.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body || {};
    if (!name || !email || !password) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Name, email and password are required.' } });
    }
    if (String(password).length < 8) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Password must be at least 8 characters.' } });
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await User.create({ name: String(name).trim(), email: normalizedEmail, password });
    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '1d' });
    res.cookie('token', token, cookieOptions());
    res.status(201).json({ user: { id: user._id, email: user.email, name: user.name } });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(409).json({ success: false, error: { code: 'EMAIL_ALREADY_EXISTS', message: 'An account with this email already exists.' } });
    }
    console.error('Registration error:', err?.message);
    res.status(400).json({ success: false, error: { code: 'REGISTRATION_FAILED', message: 'Registration failed. Please check your input.' } });
  }
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '1d' });
    res.cookie('token', token, cookieOptions());
    res.json({ message: 'Logged in' });
  } catch (err) {
    console.error('Auth route error:', err?.message);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again later.' } });
  }
});

router.post('/logout', (req, res) => {
  res.clearCookie('token', clearCookieOptions());
  res.json({ success: true, message: 'Logged out' });
});

// Forgot password
router.post('/forgot-password', async (req, res) => {
  const { email } = req.body;
  try {
    const user = await User.findOne({ email });
    if (!user) return res.json({ success: true, message: 'If account exists, reset link sent' });
    const token = crypto.randomBytes(32).toString('hex');
    user.resetPasswordToken = token;
    user.resetPasswordExpires = Date.now() + 3600000;
    await user.save();
    // Email sending would go here; return token in dev only
    res.json({ success: true, message: 'Reset token generated', resetToken: process.env.NODE_ENV !== 'production' ? token : undefined });
  } catch (err) {
    console.error('Auth route error:', err?.message);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again later.' } });
  }
});

// Reset password
router.post('/reset-password', async (req, res) => {
  const { token, password } = req.body;
  try {
    const user = await User.findOne({ resetPasswordToken: token, resetPasswordExpires: { $gt: Date.now() } });
    if (!user) return res.status(400).json({ message: 'Invalid or expired token' });
    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();
    res.json({ success: true, message: 'Password reset successful' });
  } catch (err) {
    console.error('Auth route error:', err?.message);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again later.' } });
  }
});

// Update profile
router.put('/me', protect, async (req, res) => {
  try {
    const { name, email } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (name) user.name = name;
    if (email) user.email = email;
    await user.save();
    res.json({ user: { id: user._id, email: user.email, name: user.name } });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(409).json({ success: false, error: { code: 'EMAIL_ALREADY_EXISTS', message: 'An account with this email already exists.' } });
    }
    console.error('Profile update error:', err?.message);
    res.status(400).json({ success: false, error: { code: 'UPDATE_FAILED', message: 'Update failed. Please check your input.' } });
  }
});

// Delete account
router.delete('/me', protect, async (req, res) => {
  try {
    await User.deleteOne({ _id: req.user._id });
    res.clearCookie('token', clearCookieOptions());
    res.json({ success: true, message: 'Account deleted' });
  } catch (err) {
    console.error('Auth route error:', err?.message);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again later.' } });
  }
});

export default router;

