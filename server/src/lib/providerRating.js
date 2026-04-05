import mongoose from 'mongoose';
import { Review } from '../models/Review.js';
import { Provider } from '../models/Provider.js';

export async function syncProviderRatingFromReviews(providerId) {
  const pid = typeof providerId === 'string' ? new mongoose.Types.ObjectId(providerId) : providerId;
  const agg = await Review.aggregate([
    { $match: { providerId: pid } },
    { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  if (!agg.length) {
    return { averageRating: 0, reviewCount: 0 };
  }
  const averageRating = Math.round(agg[0].avg * 10) / 10;
  const reviewCount = agg[0].count;
  await Provider.findByIdAndUpdate(pid, { rating: averageRating, reviewCount });
  return { averageRating, reviewCount };
}
