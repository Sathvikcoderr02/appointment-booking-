import mongoose from 'mongoose';

const providerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    imageUrl: { type: String, required: true },
    category: { type: String, required: true },
    tagline: { type: String, default: '' },
    bio: { type: String, default: '' },
    rating: { type: Number, default: 4.8, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0 },
    workStartHour: { type: Number, default: 9 },
    workEndHour: { type: Number, default: 17 },
    slotMinutes: { type: Number, default: 30 },
    /** 0 = Sunday … 6 = Saturday (matches JS Date.getDay()) */
    activeDays: { type: [Number], default: [1, 2, 3, 4, 5] },
    accentColor: { type: String, default: '#2DD4BF' },
  },
  { timestamps: true }
);

export const Provider = mongoose.model('Provider', providerSchema);
