import mongoose from 'mongoose'
import PDFDocument from 'pdfkit'
import Appointment from '../models/Appointment.js'
import Doctor from '../models/Doctor.js'
import Patient from '../models/Patient.js'
import MedicalRecord from '../models/MedicalRecord.js'
import PatientVitals from '../models/PatientVitals.js'
import Prescription from '../models/Prescription.js'
import { createRecordId, escapeRegex, parsePagination } from '../utils/resourceHelpers.js'

function error(statusCode, message) {
  const result = new Error(message)
  result.statusCode = statusCode
  return result
}

function objectId(value) {
  return mongoose.isValidObjectId(value)
}

async function ownPatient(user) {
  return Patient.findOne({ user: user._id })
}

async function ownDoctor(user) {
  return Doctor.findOne({ user: user._id })
}

async function doctorAndAppointment(user, appointmentId) {
  if (!objectId(appointmentId)) throw error(400, 'Invalid appointment ID')
  const [doctor, appointment] = await Promise.all([ownDoctor(user), Appointment.findById(appointmentId)])
  if (!doctor) throw error(404, 'Doctor profile not found')
  if (!appointment) throw error(404, 'Appointment not found')
  if (appointment.doctor.toString() !== doctor._id.toString()) throw error(403, 'You can only access your assigned appointments')
  return { doctor, appointment }
}

async function assertRecordAccess(user, record) {
  if (user.role === 'admin' || user.role === 'receptionist') return
  if (user.role === 'patient') {
    const patient = await ownPatient(user)
    if (!patient || record.patient.toString() !== patient._id.toString()) throw error(403, 'You do not have permission to access this medical record')
  }
  if (user.role === 'doctor') {
    const doctor = await ownDoctor(user)
    if (!doctor || record.doctor.toString() !== doctor._id.toString()) throw error(403, 'You do not have permission to access this medical record')
  }
}

async function assertPrescriptionAccess(user, prescription) {
  if (user.role === 'admin' || user.role === 'receptionist') return
  if (user.role === 'patient') {
    const patient = await ownPatient(user)
    if (!patient || prescription.patient.toString() !== patient._id.toString()) throw error(403, 'You do not have permission to access this prescription')
    if (prescription.status === 'draft') throw error(404, 'Prescription not found')
  }
  if (user.role === 'doctor') {
    const doctor = await ownDoctor(user)
    if (!doctor || prescription.doctor.toString() !== doctor._id.toString()) throw error(403, 'You do not have permission to access this prescription')
  }
}

function paginated(items, pagination) {
  return { items, pagination }
}

export async function createMedicalRecord(user, body) {
  if (!['admin', 'doctor'].includes(user.role)) throw error(403, 'Only administrators and doctors can create medical records')
  if (!body.patient || !body.appointment || !body.doctor) throw error(400, 'Patient, appointment, and doctor are required')
  if (!objectId(body.patient) || !objectId(body.appointment) || !objectId(body.doctor)) throw error(400, 'Invalid medical record identifier')
  const [patient, appointment] = await Promise.all([Patient.findById(body.patient), Appointment.findById(body.appointment)])
  if (!patient) throw error(404, 'Patient not found')
  if (!appointment) throw error(404, 'Appointment not found')
  if (appointment.patient.toString() !== body.patient || appointment.doctor.toString() !== body.doctor) throw error(400, 'The patient and doctor must match the appointment')
  if (user.role === 'doctor') {
    const doctor = await ownDoctor(user)
    if (!doctor || doctor._id.toString() !== body.doctor) throw error(403, 'You can only create records for your assigned appointments')
  }
  const record = await MedicalRecord.create({
    ...body,
    appointment: appointment._id,
    createdBy: user._id,
    updatedBy: user._id,
  })
  return record.populate([{ path: 'patient' }, { path: 'doctor' }, { path: 'appointment' }])
}

export async function listMedicalRecords(user, query) {
  const pagination = parsePagination(query)
  if (pagination.error) throw error(400, pagination.error)
  const filter = {}
  if (query.patient) {
    if (!objectId(query.patient)) throw error(400, 'Invalid patient ID')
    filter.patient = query.patient
  }
  if (query.doctor) {
    if (!objectId(query.doctor)) throw error(400, 'Invalid doctor ID')
    filter.doctor = query.doctor
  }
  if (query.recordType) {
    if (!['consultation', 'follow-up', 'emergency', 'general'].includes(query.recordType)) throw error(400, 'Invalid record type')
    filter.recordType = query.recordType
  }
  if (query.search) {
    const expression = new RegExp(escapeRegex(query.search.trim()), 'i')
    filter.$or = [{ chiefComplaint: expression }, { diagnosis: expression }, { clinicalNotes: expression }, { treatmentPlan: expression }]
  }
  if (user.role === 'patient') {
    const patient = await ownPatient(user)
    if (!patient) throw error(404, 'Patient profile not found')
    filter.patient = patient._id
  } else if (user.role === 'doctor') {
    const doctor = await ownDoctor(user)
    if (!doctor) throw error(404, 'Doctor profile not found')
    filter.doctor = doctor._id
  }
  const [items, total] = await Promise.all([
    MedicalRecord.find(filter).populate([{ path: 'patient' }, { path: 'doctor' }, { path: 'appointment' }]).sort({ createdAt: -1 }).skip(pagination.skip).limit(pagination.limit),
    MedicalRecord.countDocuments(filter),
  ])
  return paginated(items, { page: pagination.page, limit: pagination.limit, total, totalPages: Math.ceil(total / pagination.limit) })
}

export async function getMedicalRecord(user, id) {
  if (!objectId(id)) throw error(400, 'Invalid medical record ID')
  const record = await MedicalRecord.findById(id).populate([{ path: 'patient' }, { path: 'doctor' }, { path: 'appointment' }])
  if (!record) throw error(404, 'Medical record not found')
  await assertRecordAccess(user, record)
  return record
}

export async function updateMedicalRecord(user, id, body) {
  if (!['admin', 'doctor'].includes(user.role)) throw error(403, 'Only administrators and doctors can update medical records')
  if (!objectId(id)) throw error(400, 'Invalid medical record ID')
  const record = await MedicalRecord.findById(id)
  if (!record) throw error(404, 'Medical record not found')
  await assertRecordAccess(user, record)
  const allowed = ['recordType', 'chiefComplaint', 'symptoms', 'diagnosis', 'clinicalNotes', 'allergies', 'existingConditions', 'medicalHistory', 'familyHistory', 'examinationFindings', 'treatmentPlan', 'followUpDate']
  const updates = Object.fromEntries(allowed.filter((field) => body[field] !== undefined).map((field) => [field, body[field]]))
  if (!Object.keys(updates).length) throw error(400, 'No permitted medical record fields were provided')
  Object.assign(record, updates, { updatedBy: user._id })
  await record.save()
  return record.populate([{ path: 'patient' }, { path: 'doctor' }, { path: 'appointment' }])
}

export async function getPatientHistory(user, patientId) {
  if (!objectId(patientId)) throw error(400, 'Invalid patient ID')
  const patient = await Patient.findById(patientId)
  if (!patient) throw error(404, 'Patient not found')
  if (user.role === 'patient') {
    const own = await ownPatient(user)
    if (!own || own._id.toString() !== patientId) throw error(403, 'You can only view your own medical history')
  }
  if (user.role === 'doctor') {
    const doctor = await ownDoctor(user)
    if (!doctor) throw error(404, 'Doctor profile not found')
    const authorized = await Appointment.exists({ patient: patientId, doctor: doctor._id })
    if (!authorized) throw error(403, 'You do not have permission to view this patient history')
  }
  if (user.role === 'receptionist') throw error(403, 'Receptionists cannot access clinical patient history')
  const [records, prescriptions, vitals] = await Promise.all([
    MedicalRecord.find({ patient: patientId }).populate([{ path: 'doctor' }, { path: 'appointment' }]).sort({ createdAt: -1 }).limit(100),
    Prescription.find({ patient: patientId, status: 'issued' }).populate([{ path: 'doctor' }]).sort({ createdAt: -1 }).limit(100),
    PatientVitals.find({ patient: patientId }).sort({ recordedAt: -1 }).limit(100),
  ])
  return { patient: patient, records, prescriptions, vitals }
}

export async function addPatientVitals(user, body) {
  if (!['admin', 'doctor'].includes(user.role)) throw error(403, 'Only administrators and doctors can record vitals')
  if (!body.patient || !objectId(body.patient)) throw error(400, 'Invalid patient ID')
  if (body.appointment && !objectId(body.appointment)) throw error(400, 'Invalid appointment ID')
  const patient = await Patient.findById(body.patient)
  if (!patient) throw error(404, 'Patient not found')
  if (body.appointment) {
    const appointment = await Appointment.findById(body.appointment)
    if (!appointment || appointment.patient.toString() !== body.patient) throw error(400, 'The appointment must belong to the selected patient')
  }
  if (user.role === 'doctor') {
    const doctor = await ownDoctor(user)
    if (!doctor) throw error(404, 'Doctor profile not found')
    if (body.appointment) {
      const appointment = await Appointment.findById(body.appointment)
      if (!appointment || appointment.doctor.toString() !== doctor._id.toString()) throw error(403, 'You can only record vitals for your assigned appointments')
    } else {
      const authorized = await Appointment.exists({ patient: body.patient, doctor: doctor._id })
      if (!authorized) throw error(403, 'You do not have permission to record vitals for this patient')
    }
  }
  const vitals = await PatientVitals.create({ ...body, recordedBy: user._id })
  return vitals.populate([{ path: 'patient' }, { path: 'appointment' }])
}

export async function listPatientVitals(user, patientId, query) {
  if (!objectId(patientId)) throw error(400, 'Invalid patient ID')
  const patient = await Patient.findById(patientId)
  if (!patient) throw error(404, 'Patient not found')
  if (user.role === 'patient') {
    const own = await ownPatient(user)
    if (!own || own._id.toString() !== patientId) throw error(403, 'You can only view your own vitals')
  } else if (user.role === 'doctor') {
    const doctor = await ownDoctor(user)
    if (!doctor) throw error(404, 'Doctor profile not found')
    if (!(await Appointment.exists({ patient: patientId, doctor: doctor._id }))) throw error(403, 'You do not have permission to view these vitals')
  } else if (user.role === 'receptionist') {
    throw error(403, 'Receptionists cannot access clinical vitals')
  }
  const pagination = parsePagination(query)
  if (pagination.error) throw error(400, pagination.error)
  const [items, total] = await Promise.all([
    PatientVitals.find({ patient: patientId }).populate([{ path: 'appointment' }]).sort({ recordedAt: -1 }).skip(pagination.skip).limit(pagination.limit),
    PatientVitals.countDocuments({ patient: patientId }),
  ])
  return paginated(items, { page: pagination.page, limit: pagination.limit, total, totalPages: Math.ceil(total / pagination.limit) })
}

function validateMedicines(medicines) {
  if (!Array.isArray(medicines) || medicines.length === 0) throw error(400, 'At least one medicine is required')
  for (const medicine of medicines) {
    if (!medicine.medicineName || !medicine.strength || !medicine.dosage || !medicine.route || !medicine.frequency || !medicine.duration) {
      throw error(400, 'Medicine name, strength, dosage, route, frequency, and duration are required')
    }
  }
}

export async function createPrescription(user, body) {
  if (!['admin', 'doctor'].includes(user.role)) throw error(403, 'Only administrators and doctors can create prescriptions')
  if (!body.patient || !body.appointment || !body.diagnosis) throw error(400, 'Patient, appointment, and diagnosis are required')
  if (!objectId(body.patient) || !objectId(body.appointment)) throw error(400, 'Invalid patient or appointment ID')
  validateMedicines(body.medicines)
  const appointment = await Appointment.findById(body.appointment)
  if (!appointment) throw error(404, 'Appointment not found')
  if (appointment.patient.toString() !== body.patient) throw error(400, 'The selected patient does not belong to the appointment')
  let doctor
  if (user.role === 'doctor') {
    doctor = await ownDoctor(user)
    if (!doctor || appointment.doctor.toString() !== doctor._id.toString()) throw error(403, 'You can only prescribe for your assigned appointments')
  } else {
    doctor = await Doctor.findById(appointment.doctor)
  }
  if (!doctor) throw error(404, 'Doctor not found')
  const prescription = await Prescription.create({
    patient: body.patient,
    doctor: doctor._id,
    appointment: appointment._id,
    medicalRecord: objectId(body.medicalRecord) ? body.medicalRecord : null,
    prescriptionNumber: createRecordId('RX'),
    diagnosis: body.diagnosis,
    medicines: body.medicines,
    instructions: body.instructions || '',
    advice: body.advice || '',
    followUpDate: body.followUpDate || null,
    status: 'draft',
    createdBy: user._id,
    updatedBy: user._id,
  })
  return prescription.populate([{ path: 'patient' }, { path: 'doctor' }, { path: 'appointment' }, { path: 'medicalRecord' }])
}

export async function listPrescriptions(user, query) {
  const pagination = parsePagination(query)
  if (pagination.error) throw error(400, pagination.error)
  const filter = {}
  if (query.status) {
    if (!['draft', 'issued', 'cancelled'].includes(query.status)) throw error(400, 'Invalid prescription status')
    filter.status = query.status
  }
  if (query.patient) {
    if (!objectId(query.patient)) throw error(400, 'Invalid patient ID')
    filter.patient = query.patient
  }
  if (query.doctor) {
    if (!objectId(query.doctor)) throw error(400, 'Invalid doctor ID')
    filter.doctor = query.doctor
  }
  if (query.appointment) {
    if (!objectId(query.appointment)) throw error(400, 'Invalid appointment ID')
    filter.appointment = query.appointment
  }
  if (query.date) {
    const date = new Date(`${query.date}T00:00:00.000Z`)
    if (Number.isNaN(date.getTime())) throw error(400, 'Invalid prescription date')
    const next = new Date(date)
    next.setUTCDate(next.getUTCDate() + 1)
    filter.createdAt = { $gte: date, $lt: next }
  }
  if (query.search) {
    const expression = new RegExp(escapeRegex(query.search.trim()), 'i')
    filter.$or = [{ prescriptionNumber: expression }, { diagnosis: expression }, { 'medicines.medicineName': expression }]
  }
  if (user.role === 'patient') {
    const patient = await ownPatient(user)
    if (!patient) throw error(404, 'Patient profile not found')
    filter.patient = patient._id
    filter.status = 'issued'
  } else if (user.role === 'doctor') {
    const doctor = await ownDoctor(user)
    if (!doctor) throw error(404, 'Doctor profile not found')
    filter.doctor = doctor._id
  }
  const [items, total] = await Promise.all([
    Prescription.find(filter).populate([{ path: 'patient' }, { path: 'doctor' }, { path: 'appointment' }, { path: 'medicalRecord' }]).sort({ createdAt: -1 }).skip(pagination.skip).limit(pagination.limit),
    Prescription.countDocuments(filter),
  ])
  return paginated(items, { page: pagination.page, limit: pagination.limit, total, totalPages: Math.ceil(total / pagination.limit) })
}

export async function getPrescription(user, id) {
  if (!objectId(id)) throw error(400, 'Invalid prescription ID')
  const prescription = await Prescription.findById(id).populate([{ path: 'patient' }, { path: 'doctor' }, { path: 'appointment' }, { path: 'medicalRecord' }])
  if (!prescription) throw error(404, 'Prescription not found')
  await assertPrescriptionAccess(user, prescription)
  return prescription
}

export async function updatePrescription(user, id, body) {
  if (!objectId(id)) throw error(400, 'Invalid prescription ID')
  if (!['admin', 'doctor'].includes(user.role)) throw error(403, 'Only administrators and doctors can update prescriptions')
  const prescription = await Prescription.findById(id)
  if (!prescription) throw error(404, 'Prescription not found')
  await assertPrescriptionAccess(user, prescription)
  if (prescription.status === 'issued') throw error(409, 'Issued prescriptions cannot be silently modified')
  if (prescription.status === 'cancelled') throw error(409, 'Cancelled prescriptions cannot be modified')
  if (body.medicines !== undefined) validateMedicines(body.medicines)
  const allowed = ['diagnosis', 'medicines', 'instructions', 'advice', 'followUpDate']
  const updates = Object.fromEntries(allowed.filter((field) => body[field] !== undefined).map((field) => [field, body[field]]))
  if (!Object.keys(updates).length) throw error(400, 'No permitted prescription fields were provided')
  Object.assign(prescription, updates, { updatedBy: user._id })
  await prescription.save()
  return prescription.populate([{ path: 'patient' }, { path: 'doctor' }, { path: 'appointment' }, { path: 'medicalRecord' }])
}

export async function issuePrescription(user, id) {
  if (user.role !== 'doctor') throw error(403, 'Only the authorized doctor can issue prescriptions')
  const prescription = await Prescription.findById(id)
  if (!prescription) throw error(404, 'Prescription not found')
  const doctor = await ownDoctor(user)
  if (!doctor || prescription.doctor.toString() !== doctor._id.toString()) throw error(403, 'You can only issue your own prescriptions')
  if (prescription.status !== 'draft') throw error(409, `Cannot issue a prescription with status ${prescription.status}`)
  prescription.status = 'issued'
  prescription.issuedAt = new Date()
  prescription.updatedBy = user._id
  await prescription.save()
  return prescription.populate([{ path: 'patient' }, { path: 'doctor' }, { path: 'appointment' }])
}

export async function cancelPrescription(user, id, reason) {
  if (!['admin', 'doctor'].includes(user.role)) throw error(403, 'Only administrators and doctors can cancel prescriptions')
  const prescription = await Prescription.findById(id)
  if (!prescription) throw error(404, 'Prescription not found')
  await assertPrescriptionAccess(user, prescription)
  if (prescription.status === 'cancelled') throw error(409, 'Prescription is already cancelled')
  if (!reason) throw error(400, 'Cancellation reason is required')
  if (user.role === 'doctor') {
    const doctor = await ownDoctor(user)
    if (!doctor || prescription.doctor.toString() !== doctor._id.toString()) throw error(403, 'You can only cancel your own prescriptions')
  }
  prescription.status = 'cancelled'
  prescription.cancelledAt = new Date()
  prescription.cancellationReason = reason
  prescription.updatedBy = user._id
  await prescription.save()
  return prescription.populate([{ path: 'patient' }, { path: 'doctor' }, { path: 'appointment' }])
}

export async function generatePrescriptionPdf(user, id) {
  const prescription = await getPrescription(user, id)
  if (prescription.status !== 'issued') throw error(403, 'Only issued prescriptions can be downloaded')
  const patient = prescription.patient
  const doctor = prescription.doctor
  const document = new PDFDocument({ size: 'A4', margin: 50 })
  document.fontSize(20).fillColor('#1f7a67').text('MediFlow', { align: 'left' })
  document.fontSize(10).fillColor('#555555').text('Prescription', { align: 'left' })
  document.moveDown()
  document.fillColor('#111111').fontSize(11)
  document.text(`Prescription No: ${prescription.prescriptionNumber}`)
  document.text(`Date: ${prescription.createdAt.toLocaleDateString()}`)
  document.text(`Doctor: Dr. ${doctor.firstName} ${doctor.lastName}`)
  if (doctor.qualification) document.text(`Qualifications: ${doctor.qualification}`)
  if (doctor.specialty) document.text(`Specialty: ${doctor.specialty}`)
  document.moveDown()
  document.text(`Patient: ${patient.firstName} ${patient.lastName}`)
  if (patient.patientId) document.text(`Patient ID: ${patient.patientId}`)
  document.moveDown()
  document.fontSize(13).text('Diagnosis')
  document.fontSize(11).text(prescription.diagnosis)
  document.moveDown()
  document.fontSize(13).text('Medicines')
  prescription.medicines.forEach((medicine, index) => {
    document.moveDown(0.3)
    document.fontSize(11).text(`${index + 1}. ${medicine.medicineName}${medicine.strength ? ` - ${medicine.strength}` : ''}`)
    document.fontSize(9).text(`Dosage: ${medicine.dosage} | Route: ${medicine.route} | Frequency: ${medicine.frequency} | Duration: ${medicine.duration}`)
    if (medicine.quantity) document.text(`Quantity: ${medicine.quantity}`)
    if (medicine.timingInstructions) document.text(`Timing: ${medicine.timingInstructions}`)
    if (medicine.additionalInstructions) document.text(`Additional instructions: ${medicine.additionalInstructions}`)
  })
  if (prescription.instructions) { document.moveDown(); document.fontSize(13).text('Instructions'); document.fontSize(11).text(prescription.instructions) }
  if (prescription.advice) { document.moveDown(); document.fontSize(13).text('Advice'); document.fontSize(11).text(prescription.advice) }
  if (prescription.followUpDate) { document.moveDown(); document.fontSize(11).text(`Follow-up date: ${new Date(prescription.followUpDate).toLocaleDateString()}`) }
  document.moveDown(3)
  document.text('Doctor signature: ____________________')
  document.end()
  return document
}
