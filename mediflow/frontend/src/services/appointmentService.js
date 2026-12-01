import api from './api.js'

export async function getAppointments(params = {}) {
  const response = await api.get('/appointments', { params })
  return { appointments: response.data.data || [], pagination: response.data.pagination || null }
}

export async function getAppointment(id) {
  const response = await api.get(`/appointments/${encodeURIComponent(id)}`)
  return response.data.data.appointment
}

export async function createAppointment(data) {
  const response = await api.post('/appointments', data)
  return response.data.data.appointment
}

export async function updateAppointment(id, data) {
  const response = await api.patch(`/appointments/${encodeURIComponent(id)}`, data)
  return response.data.data.appointment
}

export async function cancelAppointment(id, cancellationReason) {
  const response = await api.post(`/appointments/${encodeURIComponent(id)}/cancel`, { cancellationReason })
  return response.data.data.appointment
}

export async function confirmAppointment(id) {
  const response = await api.post(`/appointments/${encodeURIComponent(id)}/confirm`)
  return response.data.data.appointment
}

export async function completeAppointment(id) {
  const response = await api.post(`/appointments/${encodeURIComponent(id)}/complete`)
  return response.data.data.appointment
}

export async function markNoShow(id) {
  const response = await api.post(`/appointments/${encodeURIComponent(id)}/no-show`)
  return response.data.data.appointment
}

export async function rescheduleAppointment(id, data) {
  const response = await api.post(`/appointments/${encodeURIComponent(id)}/reschedule`, data)
  return response.data.data.appointment
}

export async function getDoctorAvailability(doctor, date, duration) {
  const response = await api.get('/appointments/availability', { params: { doctor, date, duration } })
  return response.data.data
}

export async function getAppointmentStats() {
  const response = await api.get('/appointments/stats')
  return response.data.data
}
