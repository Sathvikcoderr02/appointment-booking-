import { Router } from 'express';
import mongoose from 'mongoose';
import { Notification } from '../models/Notification.js';
import { authRequired } from '../middleware/auth.js';

export const notificationsRouter = Router();
notificationsRouter.use(authRequired);

notificationsRouter.get('/', async (req, res) => {
  try {
    const list = await Notification.find({ userId: req.userId }).sort({ createdAt: -1 }).limit(100).lean();
    return res.json(
      list.map((n) => ({
        id: n._id.toString(),
        type: n.type,
        title: n.title,
        body: n.body,
        read: n.read,
        meta: n.meta ?? null,
        createdAt: n.createdAt.toISOString(),
      }))
    );
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Failed to load notifications' });
  }
});

notificationsRouter.patch('/read-all', async (req, res) => {
  try {
    await Notification.updateMany({ userId: req.userId, read: false }, { $set: { read: true } });
    return res.json({ ok: true });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Update failed' });
  }
});

notificationsRouter.patch('/:id/read', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'Not found' });
    }
    const n = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { $set: { read: true } },
      { new: true }
    ).lean();
    if (!n) {
      return res.status(404).json({ error: 'Not found' });
    }
    return res.json({
      id: n._id.toString(),
      read: n.read,
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Update failed' });
  }
});
