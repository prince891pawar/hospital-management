import mongoose from 'mongoose'
import Appointment from '../models/Appointment.js'
import Doctor from '../models/Doctor.js'
import Patient from '../models/Patient.js'
import { escapeRegex, parsePagination, sendPaginated } from '../utils/resourceHelpers.js'
import { appointmentPriorities, appointmentStatuses, appointmentTypes, isTime, parseDate, timeToMinutes, validObjectId } from '../validators/appointmentValidators.js'

const SLOT_DURATION = Number.parseInt(process.env.APPOINTMENT_SLOT_DURATION || '30', 10)

function httpError(statusCode, message) {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

function startOfDate(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
}

function ownsPatient(patient, userId) {
  return patient.user && patient.user.toString() === userId.toString()
}

function ownsDoctor(doctor, userId) {
  return doctor.user && doctor.user.toString() === userId.toString()
}

async function patientForUser(user) {
  return Patient.findOne({ user: user._id })
}

async function doctorForUser(user) {
  return Doctor.findOne({ user: user._id })
}

async function assertSchedulingAccess(user, patientId, doctorId) {
  if (user.role === 'patient') {
    const ownPatient = await patientForUser(user)
    if (!ownPatient || ownPatient._id.toString() !== patientId) throw httpError(403, 'Patients can only book appointments for themselves')
  }
  if (!validObjectId(patientId) || !validObjectId(doctorId)) throw httpError(400, 'Invalid patient or doctor ID')
  const [patient, doctor] = await Promise.all([Patient.findById(patientId), Doctor.findById(doctorId)])
  if (!patient) throw httpError(404, 'Patient not found')
  if (!doctor) throw httpError(404, 'Doctor not found')
  if (doctor.status !== 'active') throw httpError(400, 'The selected doctor is inactive')
  return { patient, doctor }
}

function validateTimeRange(startTime, endTime) {
  if (!isTime(startTime) || !isTime(endTime)) throw httpError(400, 'Start time and end time must use HH:mm format')
  if (timeToMinutes(startTime) >= timeToMinutes(endTime)) throw httpError(400, 'Start time must be earlier than end time')
}

function validateFutureDate(date, startTime) {
  const start = new Date(`${date.toISOString().slice(0, 10)}T${startTime}:00.000Z`)
  if (start.getTime() <= Date.now()) throw httpError(400, 'Past appointments cannot be booked')
}

function validateAvailability(doctor, date, startTime, endTime) {
  const dayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][date.getUTCDay()]
  const day = doctor.availability.find((entry) => entry.day === dayName)
  if (!day || !day.slots.length) throw httpError(400, `The doctor is unavailable on ${dayName}`)
  const start = timeToMinutes(startTime)
  const end = timeToMinutes(endTime)
  const withinWorkingHours = day.slots.some((slot) => timeToMinutes(slot.start) <= start && timeToMinutes(slot.end) >= end)
  if (!withinWorkingHours) throw httpError(400, 'The selected time is outside the doctor\'s working hours')
}

async function assertNoConflict({ doctorId, date, startTime, endTime, excludeId = null, session }) {
  const query = {
    doctor: doctorId,
    appointmentDate: date,
    status: { $ne: 'cancelled' },
    startTime: { $lt: endTime },
    endTime: { $gt: startTime },
  }
  if (excludeId) query._id = { $ne: excludeId }
  const conflict = await Appointment.findOne(query).session(session || null)
  if (conflict) throw httpError(409, 'The selected appointment time conflicts with an existing appointment')
}

async function withBookingTransaction(operation) {
  if (mongoose.connection.readyState !== 1) throw httpError(503, 'Appointments are temporarily unavailable')
  if (!mongoose.connection.client.topology?.description?.hasSetName) {
    throw httpError(503, 'Concurrent appointment booking requires MongoDB replica-set transactions')
  }
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const session = await mongoose.startSession()
    try {
      let result
      await session.withTransaction(async () => {
        result = await operation(session)
      })
      return result
    } catch (error) {
      if (error?.code !== 112 && error?.codeName !== 'TransientTransactionError') throw error
    } finally {
      await session.endSession()
    }
  }
  throw httpError(409, 'The appointment changed during booking. Please select the slot again')
}

export async function createAppointment(user, body) {
  if (user.role === 'patient') {
    const ownPatient = await patientForUser(user)
    if (!ownPatient) throw httpError(404, 'Patient profile not found')
    body.patient = ownPatient._id
  }
  if (!body.patient || !body.doctor) throw httpError(400, 'Patient and doctor are required')
  if (!body.appointmentDate || !body.startTime || !body.endTime || !body.reason) throw httpError(400, 'Date, time, and reason are required')
  if (!appointmentTypes.includes(body.appointmentType || 'consultation')) throw httpError(400, 'Invalid appointment type')
  if (!appointmentPriorities.includes(body.priority || 'normal')) throw httpError(400, 'Invalid appointment priority')
  const date = parseDate(body.appointmentDate)
  if (!date) throw httpError(400, 'Appointment date must use YYYY-MM-DD format')
  validateTimeRange(body.startTime, body.endTime)
  validateFutureDate(date, body.startTime)
  const { doctor } = await assertSchedulingAccess(user, body.patient, body.doctor)
  validateAvailability(doctor, date, body.startTime, body.endTime)

  return withBookingTransaction(async (session) => {
    await assertNoConflict({ doctorId: doctor._id, date, startTime: body.startTime, endTime: body.endTime, session })
    const [appointment] = await Appointment.create([{
      patient: body.patient,
      doctor: body.doctor,
      appointmentDate: date,
      startTime: body.startTime,
      endTime: body.endTime,
      reason: body.reason,
      symptoms: Array.isArray(body.symptoms) ? body.symptoms : [],
      notes: typeof body.notes === 'string' ? body.notes : '',
      status: 'scheduled',
      appointmentType: body.appointmentType || 'consultation',
      priority: body.priority || 'normal',
      createdBy: user._id,
    }], { session })
    return appointment.populate([{ path: 'patient' }, { path: 'doctor' }, { path: 'createdBy', select: 'firstName lastName role' }])
  })
}

export async function listAppointments(user, query) {
  const pagination = parsePagination(query)
  if (pagination.error) throw httpError(400, pagination.error)
  const filter = {}
  if (query.status) {
    if (!appointmentStatuses.includes(query.status)) throw httpError(400, 'Invalid appointment status')
    filter.status = query.status
  }
  if (query.doctor) {
    if (!validObjectId(query.doctor)) throw httpError(400, 'Invalid doctor ID')
    filter.doctor = query.doctor
  }
  if (query.patient) {
    if (!validObjectId(query.patient)) throw httpError(400, 'Invalid patient ID')
    filter.patient = query.patient
  }
  if (query.date) {
    const date = parseDate(query.date)
    if (!date) throw httpError(400, 'Date must use YYYY-MM-DD format')
    filter.appointmentDate = date
  } else if (query.fromDate || query.toDate) {
    filter.appointmentDate = {}
    if (query.fromDate) {
      const from = parseDate(query.fromDate)
      if (!from) throw httpError(400, 'fromDate must use YYYY-MM-DD format')
      filter.appointmentDate.$gte = from
    }
    if (query.toDate) {
      const to = parseDate(query.toDate)
      if (!to) throw httpError(400, 'toDate must use YYYY-MM-DD format')
      filter.appointmentDate.$lte = to
    }
  }
  if (query.search) {
    if (query.search.length > 100) throw httpError(400, 'Search must be 100 characters or fewer')
    const expression = new RegExp(escapeRegex(query.search.trim()), 'i')
    const [patients, doctors] = await Promise.all([
      Patient.find({ $or: [{ firstName: expression }, { lastName: expression }, { patientId: expression }] }).select('_id'),
      Doctor.find({ $or: [{ firstName: expression }, { lastName: expression }, { doctorId: expression }, { specialty: expression }] }).select('_id'),
    ])
    filter.$or = [
      { patient: { $in: patients.map((record) => record._id) } },
      { doctor: { $in: doctors.map((record) => record._id) } },
      { reason: expression },
    ]
  }

  if (user.role === 'patient') {
    const patient = await patientForUser(user)
    if (!patient) throw httpError(404, 'Patient profile not found')
    filter.patient = patient._id
  } else if (user.role === 'doctor') {
    const doctor = await doctorForUser(user)
    if (!doctor) throw httpError(404, 'Doctor profile not found')
    filter.doctor = doctor._id
  }

  const [appointments, total] = await Promise.all([
    Appointment.find(filter).populate([{ path: 'patient' }, { path: 'doctor' }, { path: 'createdBy', select: 'firstName lastName role' }, { path: 'cancelledBy', select: 'firstName lastName role' }])
      .sort({ appointmentDate: 1, startTime: 1 }).skip(pagination.skip).limit(pagination.limit),
    Appointment.countDocuments(filter),
  ])
  return { appointments, pagination: { page: pagination.page, limit: pagination.limit, total, totalPages: Math.ceil(total / pagination.limit) } }
}

async function findAccessibleAppointment(user, id) {
  if (!validObjectId(id)) throw httpError(400, 'Invalid appointment ID')
  const appointment = await Appointment.findById(id).populate([{ path: 'patient' }, { path: 'doctor' }, { path: 'createdBy', select: 'firstName lastName role' }, { path: 'cancelledBy', select: 'firstName lastName role' }])
  if (!appointment) throw httpError(404, 'Appointment not found')
  if (user.role === 'patient') {
    const patient = await patientForUser(user)
    if (!patient || appointment.patient._id.toString() !== patient._id.toString()) throw httpError(403, 'You do not have permission to access this appointment')
  }
  if (user.role === 'doctor') {
    const doctor = await doctorForUser(user)
    if (!doctor || appointment.doctor._id.toString() !== doctor._id.toString()) throw httpError(403, 'You do not have permission to access this appointment')
  }
  return appointment
}

export async function getAppointment(user, id) {
  return findAccessibleAppointment(user, id)
}

export async function updateAppointment(user, id, body) {
  if (!['admin', 'receptionist', 'doctor'].includes(user.role)) throw httpError(403, 'You do not have permission to update appointments')
  const appointment = await findAccessibleAppointment(user, id)
  const updates = {}
  if (['admin', 'receptionist'].includes(user.role)) {
    for (const field of ['reason', 'symptoms', 'notes', 'appointmentType', 'priority']) {
      if (body[field] !== undefined) updates[field] = body[field]
    }
  } else if (body.notes !== undefined) {
    updates.notes = body.notes
  }
  if (body.appointmentType !== undefined && !appointmentTypes.includes(body.appointmentType)) throw httpError(400, 'Invalid appointment type')
  if (body.priority !== undefined && !appointmentPriorities.includes(body.priority)) throw httpError(400, 'Invalid appointment priority')
  if (!Object.keys(updates).length) throw httpError(400, 'No permitted appointment fields were provided')
  Object.assign(appointment, updates)
  await appointment.save()
  return appointment
}

async function transitionAppointment(user, id, action, body = {}) {
  const appointment = await findAccessibleAppointment(user, id)
  const status = appointment.status
  if (action === 'confirm') {
    if (!['admin', 'receptionist', 'doctor'].includes(user.role)) throw httpError(403, 'You do not have permission to confirm appointments')
    if (status !== 'scheduled') throw httpError(409, `Cannot confirm an appointment with status ${status}`)
    appointment.status = 'confirmed'
  } else if (action === 'cancel') {
    if (!['admin', 'receptionist', 'doctor', 'patient'].includes(user.role)) throw httpError(403, 'You do not have permission to cancel appointments')
    if (!['scheduled', 'confirmed'].includes(status)) throw httpError(409, `Cannot cancel an appointment with status ${status}`)
    const appointmentStart = new Date(`${appointment.appointmentDate.toISOString().slice(0, 10)}T${appointment.startTime}:00.000Z`)
    if (appointmentStart.getTime() <= Date.now()) throw httpError(400, 'Appointments can only be cancelled before their start time')
    if (!body.cancellationReason) throw httpError(400, 'Cancellation reason is required')
    appointment.cancelledBy = user._id
    appointment.cancellationReason = body.cancellationReason
    appointment.cancelledAt = new Date()
    appointment.status = 'cancelled'
  } else if (action === 'complete') {
    if (!['admin', 'doctor'].includes(user.role)) throw httpError(403, 'You do not have permission to complete appointments')
    if (status !== 'confirmed') throw httpError(409, `Cannot complete an appointment with status ${status}`)
    appointment.completedAt = new Date()
    appointment.status = 'completed'
  } else if (action === 'no-show') {
    if (!['admin', 'doctor'].includes(user.role)) throw httpError(403, 'You do not have permission to mark no-show')
    if (status !== 'confirmed') throw httpError(409, `Cannot mark no-show for an appointment with status ${status}`)
    appointment.status = 'no-show'
  }
  await appointment.save()
  return appointment
}

export const confirmAppointment = (user, id) => transitionAppointment(user, id, 'confirm')
export const cancelAppointment = (user, id, body) => transitionAppointment(user, id, 'cancel', body)
export const completeAppointment = (user, id) => transitionAppointment(user, id, 'complete')
export const markNoShowAppointment = (user, id) => transitionAppointment(user, id, 'no-show')

export async function rescheduleAppointment(user, id, body) {
  if (!['admin', 'receptionist'].includes(user.role)) throw httpError(403, 'Only administrators and receptionists can reschedule appointments')
  if (!body.appointmentDate || !body.startTime || !body.endTime) throw httpError(400, 'New date and time are required')
  const date = parseDate(body.appointmentDate)
  if (!date) throw httpError(400, 'Appointment date must use YYYY-MM-DD format')
  validateTimeRange(body.startTime, body.endTime)
  validateFutureDate(date, body.startTime)
  return withBookingTransaction(async (session) => {
    const appointment = await Appointment.findById(id).session(session)
    if (!appointment) throw httpError(404, 'Appointment not found')
    if (!['scheduled', 'confirmed'].includes(appointment.status)) throw httpError(409, `Cannot reschedule an appointment with status ${appointment.status}`)
    const doctor = await Doctor.findById(appointment.doctor).session(session)
    if (!doctor || doctor.status !== 'active') throw httpError(400, 'The selected doctor is inactive')
    validateAvailability(doctor, date, body.startTime, body.endTime)
    await assertNoConflict({ doctorId: appointment.doctor, date, startTime: body.startTime, endTime: body.endTime, excludeId: appointment._id, session })
    appointment.appointmentDate = date
    appointment.startTime = body.startTime
    appointment.endTime = body.endTime
    await appointment.save({ session })
    return appointment.populate([{ path: 'patient' }, { path: 'doctor' }])
  })
}

export async function getAvailability(doctorId, dateValue, durationValue) {
  if (!validObjectId(doctorId)) throw httpError(400, 'Invalid doctor ID')
  const date = parseDate(dateValue)
  if (!date) throw httpError(400, 'Date must use YYYY-MM-DD format')
  const duration = Number.parseInt(durationValue || SLOT_DURATION, 10)
  if (!Number.isInteger(duration) || duration < 5 || duration > 240) throw httpError(400, 'Appointment duration must be between 5 and 240 minutes')
  const doctor = await Doctor.findById(doctorId)
  if (!doctor) throw httpError(404, 'Doctor not found')
  if (doctor.status !== 'active') throw httpError(400, 'The selected doctor is inactive')
  const dayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][date.getUTCDay()]
  const schedule = doctor.availability.find((entry) => entry.day === dayName)
  if (!schedule) return { doctor: doctorId, date: dateValue, duration, slots: [] }

  const bookings = await Appointment.find({ doctor: doctorId, appointmentDate: date, status: { $ne: 'cancelled' } }).select('startTime endTime')
  const slots = []
  for (const window of schedule.slots) {
    for (let start = timeToMinutes(window.start); start + duration <= timeToMinutes(window.end); start += duration) {
      const end = start + duration
      const startText = `${String(Math.floor(start / 60)).padStart(2, '0')}:${String(start % 60).padStart(2, '0')}`
      const endText = `${String(Math.floor(end / 60)).padStart(2, '0')}:${String(end % 60).padStart(2, '0')}`
      const overlaps = bookings.some((booking) => timeToMinutes(booking.startTime) < end && timeToMinutes(booking.endTime) > start)
      const startDate = new Date(`${dateValue}T${startText}:00.000Z`)
      if (!overlaps && startDate.getTime() > Date.now()) slots.push({ startTime: startText, endTime: endText })
    }
  }
  return { doctor: doctorId, date: dateValue, duration, slots }
}

export async function getAppointmentStats(user) {
  const filter = {}
  if (user.role === 'patient') {
    const patient = await patientForUser(user)
    if (!patient) throw httpError(404, 'Patient profile not found')
    filter.patient = patient._id
  } else if (user.role === 'doctor') {
    const doctor = await doctorForUser(user)
    if (!doctor) throw httpError(404, 'Doctor profile not found')
    filter.doctor = doctor._id
  }
  const today = startOfDate(new Date())
  const tomorrow = new Date(today)
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1)
  const [todayCount, scheduled, confirmed, completed, cancelled, upcoming, previous, next] = await Promise.all([
    Appointment.countDocuments({ ...filter, appointmentDate: today }),
    Appointment.countDocuments({ ...filter, status: 'scheduled' }),
    Appointment.countDocuments({ ...filter, status: 'confirmed' }),
    Appointment.countDocuments({ ...filter, status: 'completed' }),
    Appointment.countDocuments({ ...filter, status: 'cancelled' }),
    Appointment.countDocuments({ ...filter, appointmentDate: { $gte: today }, status: { $in: ['scheduled', 'confirmed'] } }),
    Appointment.countDocuments({ ...filter, $or: [{ appointmentDate: { $lt: today } }, { status: { $in: ['completed', 'cancelled', 'no-show'] } }] }),
    Appointment.findOne({ ...filter, $or: [{ appointmentDate: { $gt: today } }, { appointmentDate: today }], status: { $in: ['scheduled', 'confirmed'] } }).sort({ appointmentDate: 1, startTime: 1 }).populate([{ path: 'patient' }, { path: 'doctor' }]),
  ])
  return { today: todayCount, scheduled, confirmed, completed, cancelled, upcoming, previous, next }
}
