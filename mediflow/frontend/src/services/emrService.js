import api from './api.js'

export async function getMedicalRecords(params = {}) {
  const response = await api.get('/medical-records', { params })
  return { records: response.data.data || [], pagination: response.data.pagination || null }
}
export async function getMedicalRecord(id) {
  const response = await api.get(`/medical-records/${encodeURIComponent(id)}`)
  return response.data.data.record
}
export async function createMedicalRecord(data) {
  const response = await api.post('/medical-records', data)
  return response.data.data.record
}
export async function updateMedicalRecord(id, data) {
  const response = await api.patch(`/medical-records/${encodeURIComponent(id)}`, data)
  return response.data.data.record
}
export async function getPatientHistory(patientId) {
  const response = await api.get(`/medical-records/patient/${encodeURIComponent(patientId)}`)
  return response.data.data
}
export async function getPatientVitals(patientId, params = {}) {
  const response = await api.get(`/patient-vitals/${encodeURIComponent(patientId)}`, { params })
  return { vitals: response.data.data || [], pagination: response.data.pagination || null }
}
export async function addPatientVitals(data) {
  const response = await api.post('/patient-vitals', data)
  return response.data.data.vitals
}
export async function getPrescriptions(params = {}) {
  const response = await api.get('/prescriptions', { params })
  return { prescriptions: response.data.data || [], pagination: response.data.pagination || null }
}
export async function getPrescription(id) {
  const response = await api.get(`/prescriptions/${encodeURIComponent(id)}`)
  return response.data.data.prescription
}
export async function createPrescription(data) {
  const response = await api.post('/prescriptions', data)
  return response.data.data.prescription
}
export async function updatePrescription(id, data) {
  const response = await api.patch(`/prescriptions/${encodeURIComponent(id)}`, data)
  return response.data.data.prescription
}
export async function issuePrescription(id) {
  const response = await api.post(`/prescriptions/${encodeURIComponent(id)}/issue`)
  return response.data.data.prescription
}
export async function cancelPrescription(id, cancellationReason) {
  const response = await api.post(`/prescriptions/${encodeURIComponent(id)}/cancel`, { cancellationReason })
  return response.data.data.prescription
}
export function getPrescriptionPdfUrl(id) {
  return `${api.defaults.baseURL}/prescriptions/${encodeURIComponent(id)}/pdf`
}
export async function downloadPrescriptionPdf(id) {
  const response = await api.get(`/prescriptions/${encodeURIComponent(id)}/pdf`, { responseType: 'blob' })
  return response.data
}
