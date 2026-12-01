import { Router } from 'express'
import { protect } from '../middleware/authMiddleware.js'
import { authorize } from '../middleware/roleMiddleware.js'
import * as controller from '../controllers/appointmentController.js'

const appointmentRoutes = Router()
appointmentRoutes.use(protect)

appointmentRoutes.get('/availability', controller.getAvailability)
appointmentRoutes.get('/stats', authorize('admin', 'doctor', 'receptionist', 'patient'), controller.getAppointmentStats)
appointmentRoutes.route('/')
  .post(authorize('admin', 'receptionist', 'patient'), controller.createAppointment)
  .get(authorize('admin', 'doctor', 'receptionist', 'patient'), controller.getAppointments)

appointmentRoutes.post('/:id/confirm', authorize('admin', 'doctor', 'receptionist'), controller.confirmAppointment)
appointmentRoutes.post('/:id/cancel', authorize('admin', 'doctor', 'receptionist', 'patient'), controller.cancelAppointment)
appointmentRoutes.post('/:id/complete', authorize('admin', 'doctor'), controller.completeAppointment)
appointmentRoutes.post('/:id/no-show', authorize('admin', 'doctor'), controller.noShowAppointment)
appointmentRoutes.post('/:id/reschedule', authorize('admin', 'receptionist'), controller.rescheduleAppointment)
appointmentRoutes.route('/:id')
  .get(authorize('admin', 'doctor', 'receptionist', 'patient'), controller.getAppointment)
  .patch(authorize('admin', 'doctor', 'receptionist'), controller.updateAppointment)

export default appointmentRoutes
