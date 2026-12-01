import mongoose from 'mongoose'

export const appointmentStatuses = ['scheduled', 'confirmed', 'completed', 'cancelled', 'no-show']
export const appointmentTypes = ['consultation', 'follow-up', 'emergency', 'check-up']
export const appointmentPriorities = ['normal', 'high', 'urgent']

export function validObjectId(value) {
  return mongoose.isValidObjectId(value)
}

export function isTime(value) {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
}

export function parseDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const date = new Date(`${value}T00:00:00.000Z`)
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date
}

export function timeToMinutes(value) {
  const [hours, minutes] = value.split(':').map(Number)
  return hours * 60 + minutes
}
