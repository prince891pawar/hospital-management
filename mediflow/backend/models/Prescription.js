import mongoose from 'mongoose'

const medicineSchema = new mongoose.Schema({
  medicineName: { type: String, required: true, trim: true, maxlength: 160 },
  genericName: { type: String, trim: true, maxlength: 160, default: '' },
  strength: { type: String, required: true, trim: true, maxlength: 80 },
  dosage: { type: String, required: true, trim: true, maxlength: 160 },
  route: { type: String, required: true, trim: true, maxlength: 80 },
  frequency: { type: String, required: true, trim: true, maxlength: 160 },
  duration: { type: String, required: true, trim: true, maxlength: 160 },
  quantity: { type: Number, min: 1, max: 100000, default: null },
  timingInstructions: { type: String, trim: true, maxlength: 500, default: '' },
  additionalInstructions: { type: String, trim: true, maxlength: 1000, default: '' },
}, { _id: true })

const prescriptionSchema = new mongoose.Schema({
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
  doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true, index: true },
  appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', required: true, index: true },
  medicalRecord: { type: mongoose.Schema.Types.ObjectId, ref: 'MedicalRecord', default: null, index: true },
  prescriptionNumber: { type: String, required: true, unique: true, index: true },
  diagnosis: { type: String, trim: true, maxlength: 2000, required: true },
  medicines: { type: [medicineSchema], required: true, validate: { validator: (value) => value.length > 0, message: 'At least one medicine is required' } },
  instructions: { type: String, trim: true, maxlength: 5000, default: '' },
  advice: { type: String, trim: true, maxlength: 5000, default: '' },
  followUpDate: { type: Date, default: null },
  status: { type: String, enum: ['draft', 'issued', 'cancelled'], default: 'draft', required: true, index: true },
  issuedAt: { type: Date, default: null },
  cancelledAt: { type: Date, default: null },
  cancellationReason: { type: String, trim: true, maxlength: 1000, default: null },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true })

prescriptionSchema.index({ patient: 1, status: 1, createdAt: -1 })
prescriptionSchema.index({ doctor: 1, status: 1, createdAt: -1 })
prescriptionSchema.index({ appointment: 1, createdAt: -1 })

export default mongoose.models.Prescription || mongoose.model('Prescription', prescriptionSchema)
