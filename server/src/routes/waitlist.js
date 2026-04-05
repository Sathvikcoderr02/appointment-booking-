import { Router } from 'express';
import mongoose from 'mongoose';
import { Waitlist } from '../models/Waitlist.js';
import { Appointment } from '../models/Appointment.js';
import { Provider } from '../models/Provider.js';
import { authRequired } from '../middleware/auth.js';

export const waitlistRouter = Router();
waitlistRouter.use(authRequired);

waitlistRouter.get('/', async (req, res) => {
  try {
    const list = await Waitlist.find({ userId: req.userId, status: { $in: ['active', 'notified'] } })
      .populate('providerId', 'name imageUrl category accentColor')
      .sort({ createdAt: -1 })
      .lean();

    return res.json(
      list.map((w) => ({
        id: w._id.toString(),
        startTime: w.startTime.toISOString(),
        status: w.status,
        createdAt: w.createdAt.toISOString(),
        provider: w.providerId
          ? {
              id: w.providerId._id.toString(),
              name: w.providerId.name,
              imageUrl: w.providerId.imageUrl,
              category: w.providerId.category,
              accentColor: w.providerId.accentColor,
            }
          : null,
      }))
    );
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Failed to load waitlist' });
  }
});

waitlistRouter.post('/', async (req, res) => {
  try {
    const { providerId, startTime } = req.body;
    if (!providerId || !startTime) {
      return res.status(400).json({ error: 'providerId and startTime are required' });
    }
    if (!mongoose.isValidObjectId(providerId)) {
      return res.status(400).json({ error: 'Invalid provider' });
    }
    const provider = await Provider.findById(providerId).lean();
    if (!provider) {
      return res.status(404).json({ error: 'Provider not found' });
    }

    const start = new Date(startTime);
    if (Number.isNaN(start.getTime())) {
      return res.status(400).json({ error: 'Invalid startTime' });
    }
    if (start.getTime() < Date.now() - 60 * 1000) {
      return res.status(400).json({ error: 'Cannot waitlist a past slot' });
    }

    const taken = await Appointment.findOne({
      providerId: provider._id,
      status: 'confirmed',
      startTime: start,
    }).lean();
    if (!taken) {
      return res.status(400).json({ error: 'This slot is open — book it instead.' });
    }

    const dup = await Waitlist.findOne({
      userId: req.userId,
      providerId: provider._id,
      startTime: start,
      status: { $in: ['active', 'notified'] },
    });
    if (dup) {
      return res.status(409).json({ error: 'You are already on the waitlist for this time.' });
    }

    const doc = await Waitlist.create({
      userId: req.userId,
      providerId: provider._id,
      startTime: start,
      status: 'active',
    });

    const populated = await Waitlist.findById(doc._id)
      .populate('providerId', 'name imageUrl category accentColor')
      .lean();

    const w = populated;
    return res.status(201).json({
      id: w._id.toString(),
      startTime: w.startTime.toISOString(),
      status: w.status,
      createdAt: w.createdAt.toISOString(),
      provider: {
        id: w.providerId._id.toString(),
        name: w.providerId.name,
        imageUrl: w.providerId.imageUrl,
        category: w.providerId.category,
        accentColor: w.providerId.accentColor,
      },
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Waitlist join failed' });
  }
});

waitlistRouter.delete('/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'Not found' });
    }
    const w = await Waitlist.findOne({ _id: req.params.id, userId: req.userId });
    if (!w) {
      return res.status(404).json({ error: 'Not found' });
    }
    if (w.status === 'cancelled') {
      return res.json({ ok: true });
    }
    w.status = 'cancelled';
    await w.save();
    return res.json({ ok: true });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Failed to leave waitlist' });
  }
});
