import * as service from '../services/appointmentService.js'

export async function createAppointment(req, res) {
  const appointment = await service.createAppointment(req.user, req.body)
  res.status(201).json({ success: true, message: 'Appointment booked successfully', data: { appointment } })
}

export async function getAppointments(req, res) {
  const result = await service.listAppointments(req.user, req.query)
  res.json({ success: true, message: 'Appointments loaded successfully', data: result.appointments, pagination: result.pagination })
}

export async function getAppointment(req, res) {
  const appointment = await service.getAppointment(req.user, req.params.id)
  res.json({ success: true, message: 'Appointment loaded successfully', data: { appointment } })
}

export async function updateAppointment(req, res) {
  const appointment = await service.updateAppointment(req.user, req.params.id, req.body)
  res.json({ success: true, message: 'Appointment updated successfully', data: { appointment } })
}

export async function confirmAppointment(req, res) {
  const appointment = await service.confirmAppointment(req.user, req.params.id)
  res.json({ success: true, message: 'Appointment confirmed successfully', data: { appointment } })
}

export async function cancelAppointment(req, res) {
  const appointment = await service.cancelAppointment(req.user, req.params.id, req.body)
  res.json({ success: true, message: 'Appointment cancelled successfully', data: { appointment } })
}

export async function completeAppointment(req, res) {
  const appointment = await service.completeAppointment(req.user, req.params.id)
  res.json({ success: true, message: 'Appointment completed successfully', data: { appointment } })
}

export async function noShowAppointment(req, res) {
  const appointment = await service.markNoShowAppointment(req.user, req.params.id)
  res.json({ success: true, message: 'Appointment marked as no-show', data: { appointment } })
}

export async function rescheduleAppointment(req, res) {
  const appointment = await service.rescheduleAppointment(req.user, req.params.id, req.body)
  res.json({ success: true, message: 'Appointment rescheduled successfully', data: { appointment } })
}

export async function getAvailability(req, res) {
  const result = await service.getAvailability(req.query.doctor, req.query.date, req.query.duration)
  res.json({ success: true, message: 'Availability loaded successfully', data: result })
}

export async function getAppointmentStats(req, res) {
  const stats = await service.getAppointmentStats(req.user)
  res.json({ success: true, message: 'Appointment statistics loaded successfully', data: stats })
}
