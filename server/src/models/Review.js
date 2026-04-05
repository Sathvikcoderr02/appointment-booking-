import mongoose from 'mongoose';

const reviewSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Provider', required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: '', maxlength: 500 },
  },
  { timestamps: true }
);

reviewSchema.index({ providerId: 1, createdAt: -1 });
reviewSchema.index({ userId: 1, providerId: 1 }, { unique: true });

export const Review = mongoose.model('Review', reviewSchema);
