import mongoose from 'mongoose';

const appointmentSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Provider', required: true },
    startTime: { type: Date, required: true },
    endTime: { type: Date, required: true },
    status: { type: String, enum: ['confirmed', 'cancelled', 'completed'], default: 'confirmed' },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

appointmentSchema.index({ providerId: 1, startTime: 1 });
appointmentSchema.index({ userId: 1, startTime: -1 });

export const Appointment = mongoose.model('Appointment', appointmentSchema);
