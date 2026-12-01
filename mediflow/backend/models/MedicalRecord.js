import mongoose from 'mongoose'

const medicalRecordSchema = new mongoose.Schema({
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
  appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', default: null, index: true },
  doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true, index: true },
  recordType: { type: String, enum: ['consultation', 'follow-up', 'emergency', 'general'], default: 'consultation', required: true },
  chiefComplaint: { type: String, trim: true, maxlength: 1000, default: '' },
  symptoms: { type: [String], default: [] },
  diagnosis: { type: String, trim: true, maxlength: 2000, default: '' },
  clinicalNotes: { type: String, trim: true, maxlength: 10000, default: '' },
  allergies: { type: [String], default: [] },
  existingConditions: { type: [String], default: [] },
  medicalHistory: { type: [String], default: [] },
  familyHistory: { type: [String], default: [] },
  examinationFindings: { type: String, trim: true, maxlength: 10000, default: '' },
  treatmentPlan: { type: String, trim: true, maxlength: 10000, default: '' },
  followUpDate: { type: Date, default: null },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true })

medicalRecordSchema.index({ patient: 1, createdAt: -1 })
medicalRecordSchema.index({ doctor: 1, createdAt: -1 })
medicalRecordSchema.index({ appointment: 1, createdAt: -1 })

export default mongoose.models.MedicalRecord || mongoose.model('MedicalRecord', medicalRecordSchema)
