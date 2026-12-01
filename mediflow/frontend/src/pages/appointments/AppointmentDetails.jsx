import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate, useParams } from 'react-router-dom'
import Button from '../../components/common/Button.jsx'
import Card from '../../components/common/Card.jsx'
import PageHeader from '../../components/common/PageHeader.jsx'
import Modal from '../../components/common/Modal.jsx'
import LoadingState from '../../components/common/LoadingState.jsx'
import ErrorState from '../../components/common/ErrorState.jsx'
import AppointmentStatusBadge from '../../components/appointments/AppointmentStatusBadge.jsx'
import {
  cancelAppointment,
  confirmAppointment,
  completeAppointment,
  fetchAppointmentById,
  markNoShow,
  rescheduleAppointment,
} from '../../store/slices/appointmentSlice.js'

function name(record) {
  return record ? `${record.firstName || ''} ${record.lastName || ''}`.trim() : 'Unknown'
}

export default function AppointmentDetails() {
  const { id } = useParams()
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const role = useSelector((state) => state.auth.user?.role)
  const { selectedAppointment: appointment, isLoading, isSaving, error } = useSelector((state) => state.appointments)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [rescheduleOpen, setRescheduleOpen] = useState(false)
  const [cancellationReason, setCancellationReason] = useState('')
  const [reschedule, setReschedule] = useState({ appointmentDate: '', startTime: '', endTime: '' })

  useEffect(() => {
    dispatch(fetchAppointmentById(id))
  }, [dispatch, id])

  async function runAction(action) {
    await dispatch(action)
  }

  if (isLoading) return <LoadingState rows={6} />
  if (error) return <ErrorState message={error} onRetry={() => dispatch(fetchAppointmentById(id))} />
  if (!appointment) return null

  const canCancel = ['scheduled', 'confirmed'].includes(appointment.status)
  const canConfirm = ['scheduled'].includes(appointment.status) && ['admin', 'receptionist', 'doctor'].includes(role)
  const canComplete = ['confirmed'].includes(appointment.status) && ['admin', 'doctor'].includes(role)
  const canNoShow = ['confirmed'].includes(appointment.status) && ['admin', 'doctor'].includes(role)

  return (
    <div className="page-content">
      <PageHeader title="Appointment details" description={`Appointment ${appointment._id}`} />
      <Card>
        <div className="details-grid">
          <div><span>Patient</span><strong>{name(appointment.patient)}</strong><small>{appointment.patient?.patientId}</small></div>
          <div><span>Doctor</span><strong>Dr. {name(appointment.doctor)}</strong><small>{appointment.doctor?.specialty}</small></div>
          <div><span>Date</span><strong>{new Date(appointment.appointmentDate).toLocaleDateString()}</strong></div>
          <div><span>Time</span><strong>{appointment.startTime} - {appointment.endTime}</strong></div>
          <div><span>Type</span><strong>{appointment.appointmentType}</strong></div>
          <div><span>Priority</span><strong>{appointment.priority}</strong></div>
          <div><span>Status</span><AppointmentStatusBadge status={appointment.status} /></div>
          <div><span>Reason</span><strong>{appointment.reason}</strong></div>
          <div><span>Symptoms</span><strong>{appointment.symptoms?.join(', ') || 'None recorded'}</strong></div>
          <div><span>Clinical notes</span><strong>{appointment.notes || 'None'}</strong></div>
          {appointment.cancelledAt && <div><span>Cancelled</span><strong>{new Date(appointment.cancelledAt).toLocaleString()}</strong><small>{appointment.cancellationReason}</small></div>}
          {appointment.completedAt && <div><span>Completed</span><strong>{new Date(appointment.completedAt).toLocaleString()}</strong></div>}
        </div>
        <div className="modal-actions">
          <Button variant="secondary" type="button" onClick={() => navigate('/appointments')}>Back</Button>
          {canConfirm && <Button type="button" disabled={isSaving} onClick={() => runAction(confirmAppointment(appointment._id))}>Confirm</Button>}
          {canComplete && <Button type="button" disabled={isSaving} onClick={() => runAction(completeAppointment(appointment._id))}>Complete</Button>}
          {canNoShow && <Button variant="secondary" type="button" disabled={isSaving} onClick={() => runAction(markNoShow(appointment._id))}>Mark no-show</Button>}
          {['admin', 'receptionist'].includes(role) && ['scheduled', 'confirmed'].includes(appointment.status) && (
            <Button variant="secondary" type="button" onClick={() => setRescheduleOpen(true)}>Reschedule</Button>
          )}
          {canCancel && <Button variant="danger" type="button" disabled={isSaving} onClick={() => setCancelOpen(true)}>Cancel</Button>}
        </div>
      </Card>

      <Modal open={cancelOpen} onClose={() => setCancelOpen(false)} title="Cancel appointment">
        <label>Cancellation reason
          <textarea className="mf-textarea" value={cancellationReason} onChange={(event) => setCancellationReason(event.target.value)} required />
        </label>
        <div className="modal-actions">
          <Button variant="secondary" type="button" onClick={() => setCancelOpen(false)}>Close</Button>
          <Button variant="danger" type="button" disabled={!cancellationReason.trim()} onClick={async () => {
            const result = await dispatch(cancelAppointment({ id: appointment._id, cancellationReason }))
            if (cancelAppointment.fulfilled.match(result)) setCancelOpen(false)
          }}>Cancel appointment</Button>
        </div>
      </Modal>

      <Modal open={rescheduleOpen} onClose={() => setRescheduleOpen(false)} title="Reschedule appointment">
        <div className="mf-form">
          <label>New date<input className="mf-date-input" type="date" value={reschedule.appointmentDate} onChange={(event) => setReschedule((current) => ({ ...current, appointmentDate: event.target.value }))} /></label>
          <label>Start time<input className="mf-input" type="time" value={reschedule.startTime} onChange={(event) => setReschedule((current) => ({ ...current, startTime: event.target.value }))} /></label>
          <label>End time<input className="mf-input" type="time" value={reschedule.endTime} onChange={(event) => setReschedule((current) => ({ ...current, endTime: event.target.value }))} /></label>
        </div>
        <div className="modal-actions">
          <Button variant="secondary" type="button" onClick={() => setRescheduleOpen(false)}>Close</Button>
          <Button type="button" disabled={!reschedule.appointmentDate || !reschedule.startTime || !reschedule.endTime} onClick={async () => {
            const result = await dispatch(rescheduleAppointment({ id: appointment._id, data: reschedule }))
            if (rescheduleAppointment.fulfilled.match(result)) setRescheduleOpen(false)
          }}>Reschedule</Button>
        </div>
      </Modal>
    </div>
  )
}
