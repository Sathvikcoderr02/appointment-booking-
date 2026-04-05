import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { authRequired } from '../middleware/auth.js';

export const authRouter = Router();

function signToken(userId) {
  return jwt.sign({ sub: userId }, process.env.JWT_SECRET, { expiresIn: '30d' });
}

function publicUser(user) {
  return {
    id: user._id.toString(),
    email: user.email,
    name: user.name,
    phone: user.phone ?? '',
    preferredCategories: Array.isArray(user.preferredCategories) ? user.preferredCategories : [],
  };
}

authRouter.post('/register', async (req, res) => {
  try {
    const { email, password, name } = req.body;
    if (!email || !password || !name) {
      return res.status(400).json({ error: 'email, password, and name are required' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ error: 'Email already registered' });
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      email: email.toLowerCase(),
      passwordHash,
      name: String(name).trim(),
    });
    const token = signToken(user._id.toString());
    return res.status(201).json({
      token,
      user: publicUser(user),
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Registration failed' });
  }
});

authRouter.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'email and password are required' });
    }
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const token = signToken(user._id.toString());
    return res.json({
      token,
      user: publicUser(user),
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Login failed' });
  }
});

authRouter.patch('/me', authRequired, async (req, res) => {
  try {
    const body = req.body ?? {};
    const $set = {};

    if (body.name != null) {
      const trimmed = String(body.name).trim();
      if (!trimmed) {
        return res.status(400).json({ error: 'name cannot be empty' });
      }
      $set.name = trimmed.slice(0, 80);
    }
    if (body.phone != null) {
      $set.phone = String(body.phone).trim().slice(0, 32);
    }
    if (body.preferredCategories != null) {
      if (!Array.isArray(body.preferredCategories)) {
        return res.status(400).json({ error: 'preferredCategories must be an array of strings' });
      }
      $set.preferredCategories = body.preferredCategories
        .map((c) => String(c).trim())
        .filter(Boolean)
        .slice(0, 20);
    }

    if (Object.keys($set).length === 0) {
      return res.status(400).json({ error: 'Provide name, phone, and/or preferredCategories' });
    }

    const user = await User.findByIdAndUpdate(req.userId, { $set }, { new: true }).lean();
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    return res.json({ user: publicUser(user) });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Update failed' });
  }
});
