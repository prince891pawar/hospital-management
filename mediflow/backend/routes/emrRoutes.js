import { Router } from 'express'
import { protect } from '../middleware/authMiddleware.js'
import { authorize } from '../middleware/roleMiddleware.js'
import * as controller from '../controllers/emrController.js'

const emrRoutes = Router()
emrRoutes.use(protect)

emrRoutes.route('/medical-records')
  .post(authorize('admin', 'doctor'), controller.createMedicalRecord)
  .get(authorize('admin', 'doctor', 'receptionist', 'patient'), controller.getMedicalRecords)
emrRoutes.get('/medical-records/patient/:patientId', authorize('admin', 'doctor', 'patient'), controller.getPatientHistory)
emrRoutes.route('/medical-records/:id')
  .get(authorize('admin', 'doctor', 'receptionist', 'patient'), controller.getMedicalRecord)
  .patch(authorize('admin', 'doctor'), controller.updateMedicalRecord)

emrRoutes.post('/patient-vitals', authorize('admin', 'doctor'), controller.addPatientVitals)
emrRoutes.get('/patient-vitals/:patientId', authorize('admin', 'doctor', 'patient'), controller.getPatientVitals)

emrRoutes.post('/prescriptions', authorize('admin', 'doctor'), controller.createPrescription)
emrRoutes.get('/prescriptions', authorize('admin', 'doctor', 'receptionist', 'patient'), controller.getPrescriptions)
emrRoutes.get('/prescriptions/patient/:patientId', authorize('admin', 'doctor', 'receptionist', 'patient'), (req, res, next) => {
  req.query.patient = req.params.patientId
  controller.getPrescriptions(req, res, next)
})
emrRoutes.get('/prescriptions/appointment/:appointmentId', authorize('admin', 'doctor', 'receptionist', 'patient'), (req, res, next) => {
  req.query.appointment = req.params.appointmentId
  controller.getPrescriptions(req, res, next)
})
emrRoutes.get('/prescriptions/:id/pdf', authorize('admin', 'doctor', 'patient'), controller.downloadPrescription)
emrRoutes.route('/prescriptions/:id')
  .get(authorize('admin', 'doctor', 'receptionist', 'patient'), controller.getPrescription)
  .patch(authorize('admin', 'doctor'), controller.updatePrescription)
emrRoutes.post('/prescriptions/:id/issue', authorize('doctor'), controller.issuePrescription)
emrRoutes.post('/prescriptions/:id/cancel', authorize('admin', 'doctor'), controller.cancelPrescription)

export default emrRoutes
