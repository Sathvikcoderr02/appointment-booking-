import mongoose from 'mongoose';

const waitlistSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Provider', required: true },
    startTime: { type: Date, required: true },
    status: {
      type: String,
      enum: ['active', 'notified', 'cancelled'],
      default: 'active',
    },
  },
  { timestamps: true }
);

waitlistSchema.index({ providerId: 1, startTime: 1, status: 1 });
waitlistSchema.index({ userId: 1, createdAt: -1 });

export const Waitlist = mongoose.model('Waitlist', waitlistSchema);
