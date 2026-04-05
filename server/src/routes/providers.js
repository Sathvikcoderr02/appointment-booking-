import { Router } from 'express';
import mongoose from 'mongoose';
import { Provider } from '../models/Provider.js';
import { Appointment } from '../models/Appointment.js';
import { Review } from '../models/Review.js';
import { generateSlotStarts } from '../lib/slots.js';
import { authRequired } from '../middleware/auth.js';
import { optionalAuth } from '../middleware/optionalAuth.js';
import { syncProviderRatingFromReviews } from '../lib/providerRating.js';

export const providersRouter = Router();

function serializeReview(doc, viewerUserId) {
  const u = doc.userId;
  let authorName = 'Member';
  let authorId = null;
  if (u && typeof u === 'object') {
    if ('name' in u && u.name) authorName = String(u.name);
    if (u._id) authorId = u._id.toString();
  }
  const createdAt = doc.createdAt instanceof Date ? doc.createdAt : new Date(doc.createdAt);
  return {
    id: doc._id.toString(),
    rating: doc.rating,
    comment: doc.comment,
    createdAt: createdAt.toISOString(),
    authorName,
    isYours: Boolean(viewerUserId && authorId && authorId === String(viewerUserId)),
  };
}

providersRouter.get('/', async (_req, res) => {
  try {
    const list = await Provider.find().sort({ name: 1 }).lean();
    return res.json(
      list.map((p) => ({
        id: p._id.toString(),
        name: p.name,
        imageUrl: p.imageUrl,
        category: p.category,
        tagline: p.tagline,
        rating: p.rating,
        reviewCount: p.reviewCount,
        accentColor: p.accentColor,
      }))
    );
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Failed to load providers' });
  }
});

/** Current user's review for this provider (auth) */
providersRouter.get('/:id/reviews/me', authRequired, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'Not found' });
    }
    const provider = await Provider.findById(req.params.id).lean();
    if (!provider) return res.status(404).json({ error: 'Not found' });

    const r = await Review.findOne({ providerId: provider._id, userId: req.userId }).lean();
    if (!r) return res.json({ review: null });
    return res.json({
      review: {
        id: r._id.toString(),
        rating: r.rating,
        comment: r.comment,
        createdAt: r.createdAt.toISOString(),
      },
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Failed to load your review' });
  }
});

/** List reviews + aggregate (public; optional Bearer marks isYours) */
providersRouter.get('/:id/reviews', optionalAuth, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'Not found' });
    }
    const provider = await Provider.findById(req.params.id).lean();
    if (!provider) return res.status(404).json({ error: 'Not found' });

    const list = await Review.find({ providerId: provider._id })
      .populate('userId', 'name')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    const agg = await Review.aggregate([
      { $match: { providerId: provider._id } },
      { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]);
    const averageRating = agg.length ? Math.round(agg[0].avg * 10) / 10 : provider.rating;
    const reviewCount = agg.length ? agg[0].count : provider.reviewCount;

    return res.json({
      averageRating,
      reviewCount,
      reviews: list.map((doc) => serializeReview(doc, req.userId)),
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Failed to load reviews' });
  }
});

/** Create or update review (auth) */
providersRouter.post('/:id/reviews', authRequired, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'Not found' });
    }
    const provider = await Provider.findById(req.params.id).lean();
    if (!provider) return res.status(404).json({ error: 'Not found' });

    const rating = Number(req.body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'rating must be an integer from 1 to 5' });
    }
    const comment = req.body.comment != null ? String(req.body.comment).slice(0, 500) : '';

    let created = false;
    let doc = await Review.findOne({ userId: req.userId, providerId: provider._id });
    if (doc) {
      doc.rating = rating;
      doc.comment = comment;
      await doc.save();
    } else {
      doc = await Review.create({
        userId: req.userId,
        providerId: provider._id,
        rating,
        comment,
      });
      created = true;
    }

    await syncProviderRatingFromReviews(provider._id);

    const populated = await Review.findById(doc._id).populate('userId', 'name').lean();
    return res.status(created ? 201 : 200).json({
      review: serializeReview(populated, req.userId),
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Failed to save review' });
  }
});

/** Available time slots for the next 14 days (before /:id so routing is unambiguous) */
providersRouter.get('/:id/slots', optionalAuth, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'Not found' });
    }
    const p = await Provider.findById(req.params.id).lean();
    if (!p) return res.status(404).json({ error: 'Not found' });

    const now = new Date();
    const bookedFilter = {
      providerId: p._id,
      status: 'confirmed',
      startTime: { $gte: now },
    };
    let excludeId = null;
    const ra = req.query.rescheduleForAppointment;
    if (req.userId && typeof ra === 'string' && mongoose.isValidObjectId(ra)) {
      const mine = await Appointment.findOne({
        _id: ra,
        userId: req.userId,
        providerId: p._id,
        status: 'confirmed',
      })
        .select('_id')
        .lean();
      if (mine) excludeId = mine._id;
    }

    const booked = await Appointment.find({
      ...bookedFilter,
      ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    })
      .select('startTime endTime')
      .lean();

    const bookedStarts = new Set(booked.map((a) => new Date(a.startTime).getTime()));

    const slotStarts = generateSlotStarts({
      fromDate: now,
      numDays: 14,
      workStartHour: p.workStartHour,
      workEndHour: p.workEndHour,
      slotMinutes: p.slotMinutes,
      activeDays: p.activeDays?.length ? p.activeDays : [1, 2, 3, 4, 5],
    });

    const slotMs = p.slotMinutes * 60 * 1000;
    const slots = slotStarts
      .filter((s) => s.getTime() >= now.getTime())
      .map((startTime) => ({
        startTime: startTime.toISOString(),
        endTime: new Date(startTime.getTime() + slotMs).toISOString(),
        available: !bookedStarts.has(startTime.getTime()),
      }));

    return res.json({ slots });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Failed to load slots' });
  }
});

providersRouter.get('/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'Not found' });
    }
    const p = await Provider.findById(req.params.id).lean();
    if (!p) return res.status(404).json({ error: 'Not found' });
    return res.json({
      id: p._id.toString(),
      name: p.name,
      imageUrl: p.imageUrl,
      category: p.category,
      tagline: p.tagline,
      bio: p.bio,
      rating: p.rating,
      reviewCount: p.reviewCount,
      workStartHour: p.workStartHour,
      workEndHour: p.workEndHour,
      slotMinutes: p.slotMinutes,
      accentColor: p.accentColor,
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Failed to load provider' });
  }
});
