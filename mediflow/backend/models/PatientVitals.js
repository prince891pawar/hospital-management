import mongoose from 'mongoose'

const patientVitalsSchema = new mongoose.Schema({
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
  appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', default: null, index: true },
  bloodPressureSystolic: { type: Number, min: 60, max: 260, default: null },
  bloodPressureDiastolic: { type: Number, min: 30, max: 170, default: null },
  heartRate: { type: Number, min: 20, max: 300, default: null },
  bodyTemperature: { type: Number, min: 30, max: 45, default: null },
  height: { type: Number, min: 30, max: 300, default: null },
  weight: { type: Number, min: 0.5, max: 500, default: null },
  oxygenSaturation: { type: Number, min: 50, max: 100, default: null },
  respiratoryRate: { type: Number, min: 5, max: 100, default: null },
  recordedAt: { type: Date, default: Date.now, required: true, index: true },
  recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true })

patientVitalsSchema.index({ patient: 1, recordedAt: -1 })

export default mongoose.models.PatientVitals || mongoose.model('PatientVitals', patientVitalsSchema)
