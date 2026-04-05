import { Router } from 'express';
import mongoose from 'mongoose';
import { Appointment } from '../models/Appointment.js';
import { Provider } from '../models/Provider.js';
import { Waitlist } from '../models/Waitlist.js';
import { authRequired } from '../middleware/auth.js';
import { createNotification } from '../lib/notify.js';

export const appointmentsRouter = Router();

appointmentsRouter.use(authRequired);

async function notifyWaitlistForFreedSlot(providerId, startTime) {
  const first = await Waitlist.findOne({
    providerId,
    startTime,
    status: 'active',
  }).sort({ createdAt: 1 });

  if (!first) return;

  first.status = 'notified';
  await first.save();

  const provider = await Provider.findById(providerId).select('name').lean();
  const name = provider?.name ?? 'Provider';

  await createNotification(first.userId, {
    type: 'waitlist_open',
    title: 'A spot opened',
    body: `${name}: the time you wanted is free. Book it from Discover before someone else does.`,
    meta: {
      providerId: providerId.toString(),
      startTime: startTime.toISOString(),
    },
  });
}

function serializeAppointment(a) {
  return {
    id: a._id.toString(),
    startTime: a.startTime.toISOString(),
    endTime: a.endTime.toISOString(),
    status: a.status,
    notes: a.notes,
    provider: a.providerId
      ? {
          id: a.providerId._id.toString(),
          name: a.providerId.name,
          imageUrl: a.providerId.imageUrl,
          category: a.providerId.category,
          accentColor: a.providerId.accentColor,
        }
      : null,
  };
}

appointmentsRouter.get('/', async (req, res) => {
  try {
    const userId = req.userId;
    const list = await Appointment.find({ userId })
      .populate('providerId', 'name imageUrl category accentColor')
      .sort({ startTime: 1 })
      .lean();

    return res.json(list.map(serializeAppointment));
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Failed to load appointments' });
  }
});

appointmentsRouter.get('/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'Not found' });
    }
    const a = await Appointment.findOne({ _id: req.params.id, userId: req.userId })
      .populate('providerId', 'name imageUrl category accentColor workStartHour workEndHour slotMinutes')
      .lean();
    if (!a) {
      return res.status(404).json({ error: 'Not found' });
    }
    return res.json(serializeAppointment(a));
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Failed to load appointment' });
  }
});

appointmentsRouter.post('/', async (req, res) => {
  try {
    const { providerId, startTime, notes } = req.body;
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
    const slotMs = provider.slotMinutes * 60 * 1000;
    const end = new Date(start.getTime() + slotMs);

    if (start.getTime() < Date.now() - 60 * 1000) {
      return res.status(400).json({ error: 'Cannot book a slot in the past' });
    }

    const clash = await Appointment.findOne({
      providerId: provider._id,
      status: 'confirmed',
      startTime: start,
    });
    if (clash) {
      return res.status(409).json({ error: 'This slot was just booked. Pick another time.' });
    }

    const doc = await Appointment.create({
      userId: req.userId,
      providerId: provider._id,
      startTime: start,
      endTime: end,
      notes: notes ? String(notes).slice(0, 500) : '',
      status: 'confirmed',
    });

    await Waitlist.deleteMany({
      providerId: provider._id,
      startTime: start,
    });

    await createNotification(req.userId, {
      type: 'booking_confirmed',
      title: 'Booking confirmed',
      body: `You are booked with ${provider.name}.`,
      meta: { appointmentId: doc._id.toString(), providerId: provider._id.toString() },
    });

    const populated = await Appointment.findById(doc._id)
      .populate('providerId', 'name imageUrl category accentColor')
      .lean();

    return res.status(201).json(serializeAppointment(populated));
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Booking failed' });
  }
});

appointmentsRouter.patch('/:id/cancel', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'Not found' });
    }
    const appt = await Appointment.findOne({
      _id: req.params.id,
      userId: req.userId,
    });
    if (!appt) {
      return res.status(404).json({ error: 'Not found' });
    }
    if (appt.status !== 'confirmed') {
      return res.status(400).json({ error: 'Appointment cannot be cancelled' });
    }

    const freedStart = appt.startTime;
    const freedProvider = appt.providerId;

    appt.status = 'cancelled';
    await appt.save();

    await notifyWaitlistForFreedSlot(freedProvider, freedStart);

    await createNotification(req.userId, {
      type: 'booking_cancelled',
      title: 'Booking cancelled',
      body: 'Your session was released.',
      meta: { appointmentId: appt._id.toString() },
    });

    return res.json({ ok: true, id: appt._id.toString(), status: appt.status });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Cancel failed' });
  }
});

appointmentsRouter.patch('/:id/reschedule', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'Not found' });
    }
    const { startTime } = req.body;
    if (!startTime) {
      return res.status(400).json({ error: 'startTime is required' });
    }

    const appt = await Appointment.findOne({
      _id: req.params.id,
      userId: req.userId,
    }).populate('providerId');

    if (!appt) {
      return res.status(404).json({ error: 'Not found' });
    }
    if (appt.status !== 'confirmed') {
      return res.status(400).json({ error: 'Only confirmed appointments can be rescheduled' });
    }

    const provider = appt.providerId;
    if (!provider || typeof provider !== 'object' || !provider.slotMinutes) {
      return res.status(500).json({ error: 'Provider data missing' });
    }

    const start = new Date(startTime);
    if (Number.isNaN(start.getTime())) {
      return res.status(400).json({ error: 'Invalid startTime' });
    }
    const slotMs = provider.slotMinutes * 60 * 1000;
    const end = new Date(start.getTime() + slotMs);

    if (start.getTime() < Date.now() - 60 * 1000) {
      return res.status(400).json({ error: 'Cannot move to a slot in the past' });
    }

    const oldStart = appt.startTime;
    const providerId = provider._id;

    const clash = await Appointment.findOne({
      providerId,
      status: 'confirmed',
      startTime: start,
      _id: { $ne: appt._id },
    });
    if (clash) {
      return res.status(409).json({ error: 'That slot is no longer available.' });
    }

    appt.startTime = start;
    appt.endTime = end;
    await appt.save();

    await notifyWaitlistForFreedSlot(providerId, oldStart);

    await createNotification(req.userId, {
      type: 'booking_rescheduled',
      title: 'Session rescheduled',
      body: `Your time with ${provider.name} was updated.`,
      meta: { appointmentId: appt._id.toString(), providerId: providerId.toString() },
    });

    const populated = await Appointment.findById(appt._id)
      .populate('providerId', 'name imageUrl category accentColor')
      .lean();

    return res.json(serializeAppointment(populated));
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Reschedule failed' });
  }
});
