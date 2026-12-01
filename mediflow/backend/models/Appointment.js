import mongoose from 'mongoose'

const appointmentSchema = new mongoose.Schema({
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
  doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true, index: true },
  appointmentDate: { type: Date, required: true, index: true },
  startTime: { type: String, required: true, trim: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  endTime: { type: String, required: true, trim: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  reason: { type: String, required: true, trim: true, maxlength: 1000 },
  symptoms: { type: [String], default: [] },
  notes: { type: String, trim: true, maxlength: 4000, default: '' },
  status: { type: String, enum: ['scheduled', 'confirmed', 'completed', 'cancelled', 'no-show'], default: 'scheduled', required: true, index: true },
  appointmentType: { type: String, enum: ['consultation', 'follow-up', 'emergency', 'check-up'], default: 'consultation', required: true },
  priority: { type: String, enum: ['normal', 'high', 'urgent'], default: 'normal', required: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  cancellationReason: { type: String, trim: true, maxlength: 1000, default: null },
  cancelledAt: { type: Date, default: null },
  completedAt: { type: Date, default: null },
}, { timestamps: true })

appointmentSchema.index({ doctor: 1, appointmentDate: 1, startTime: 1, status: 1 })
appointmentSchema.index({ patient: 1, appointmentDate: 1, status: 1 })
appointmentSchema.index({ appointmentDate: 1, status: 1 })

const Appointment = mongoose.models.Appointment || mongoose.model('Appointment', appointmentSchema)

export default Appointment
