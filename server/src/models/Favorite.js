import mongoose from 'mongoose';

const favoriteSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Provider', required: true },
  },
  { timestamps: true }
);

favoriteSchema.index({ userId: 1, providerId: 1 }, { unique: true });

export const Favorite = mongoose.model('Favorite', favoriteSchema);
