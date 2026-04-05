import { Router } from 'express';
import mongoose from 'mongoose';
import { authRequired } from '../middleware/auth.js';
import { Favorite } from '../models/Favorite.js';
import { Provider } from '../models/Provider.js';

export const favoritesRouter = Router();

favoritesRouter.use(authRequired);

favoritesRouter.get('/', async (req, res) => {
  try {
    const list = await Favorite.find({ userId: req.userId }).select('providerId').lean();
    return res.json({ providerIds: list.map((f) => f.providerId.toString()) });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Failed to load favorites' });
  }
});

favoritesRouter.post('/:providerId', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.providerId)) {
      return res.status(400).json({ error: 'Invalid provider' });
    }
    const p = await Provider.findById(req.params.providerId).lean();
    if (!p) return res.status(404).json({ error: 'Provider not found' });

    await Favorite.updateOne(
      { userId: req.userId, providerId: p._id },
      { $setOnInsert: { userId: req.userId, providerId: p._id } },
      { upsert: true }
    );
    return res.status(204).send();
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Failed to save favorite' });
  }
});

favoritesRouter.delete('/:providerId', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.providerId)) {
      return res.status(400).json({ error: 'Invalid provider' });
    }
    await Favorite.deleteOne({ userId: req.userId, providerId: req.params.providerId });
    return res.status(204).send();
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Failed to remove favorite' });
  }
});
