import * as service from '../services/emrService.js'

export async function createMedicalRecord(req, res) {
  const record = await service.createMedicalRecord(req.user, req.body)
  res.status(201).json({ success: true, message: 'Medical record created successfully', data: { record } })
}
export async function getMedicalRecords(req, res) {
  const result = await service.listMedicalRecords(req.user, req.query)
  res.json({ success: true, message: 'Medical records loaded successfully', data: result.items, pagination: result.pagination })
}
export async function getMedicalRecord(req, res) {
  const record = await service.getMedicalRecord(req.user, req.params.id)
  res.json({ success: true, message: 'Medical record loaded successfully', data: { record } })
}
export async function updateMedicalRecord(req, res) {
  const record = await service.updateMedicalRecord(req.user, req.params.id, req.body)
  res.json({ success: true, message: 'Medical record updated successfully', data: { record } })
}
export async function getPatientHistory(req, res) {
  const history = await service.getPatientHistory(req.user, req.params.patientId)
  res.json({ success: true, message: 'Patient history loaded successfully', data: history })
}
export async function addPatientVitals(req, res) {
  const vitals = await service.addPatientVitals(req.user, req.body)
  res.status(201).json({ success: true, message: 'Patient vitals recorded successfully', data: { vitals } })
}
export async function getPatientVitals(req, res) {
  const result = await service.listPatientVitals(req.user, req.params.patientId, req.query)
  res.json({ success: true, message: 'Patient vitals loaded successfully', data: result.items, pagination: result.pagination })
}
export async function createPrescription(req, res) {
  const prescription = await service.createPrescription(req.user, req.body)
  res.status(201).json({ success: true, message: 'Prescription draft created successfully', data: { prescription } })
}
export async function getPrescriptions(req, res) {
  const result = await service.listPrescriptions(req.user, req.query)
  res.json({ success: true, message: 'Prescriptions loaded successfully', data: result.items, pagination: result.pagination })
}
export async function getPrescription(req, res) {
  const prescription = await service.getPrescription(req.user, req.params.id)
  res.json({ success: true, message: 'Prescription loaded successfully', data: { prescription } })
}
export async function updatePrescription(req, res) {
  const prescription = await service.updatePrescription(req.user, req.params.id, req.body)
  res.json({ success: true, message: 'Prescription updated successfully', data: { prescription } })
}
export async function issuePrescription(req, res) {
  const prescription = await service.issuePrescription(req.user, req.params.id)
  res.json({ success: true, message: 'Prescription issued successfully', data: { prescription } })
}
export async function cancelPrescription(req, res) {
  const prescription = await service.cancelPrescription(req.user, req.params.id, req.body.cancellationReason)
  res.json({ success: true, message: 'Prescription cancelled successfully', data: { prescription } })
}
export async function downloadPrescription(req, res) {
  const document = await service.generatePrescriptionPdf(req.user, req.params.id)
  res.setHeader('Content-Type', 'application/pdf')
  res.setHeader('Content-Disposition', `inline; filename="prescription-${req.params.id}.pdf"`)
  document.pipe(res)
}
