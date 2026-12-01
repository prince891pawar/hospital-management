import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import Button from '../../components/common/Button.jsx'
import Card from '../../components/common/Card.jsx'
import PageHeader from '../../components/common/PageHeader.jsx'
import ErrorState from '../../components/common/ErrorState.jsx'
import { createAppointment, fetchDoctorAvailability } from '../../store/slices/appointmentSlice.js'
import { fetchDoctors } from '../../store/slices/doctorSlice.js'
import { fetchPatients } from '../../store/slices/patientSlice.js'

export default function NewAppointment() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const role = useSelector((state) => state.auth.user?.role)
  const { doctors } = useSelector((state) => state.doctors)
  const { patients } = useSelector((state) => state.patients)
  const { availability, isSaving, error } = useSelector((state) => state.appointments)
  const [form, setForm] = useState({ patient: '', doctor: '', appointmentDate: '', startTime: '', endTime: '', appointmentType: 'consultation', priority: 'normal', reason: '', symptoms: '' })

  useEffect(() => {
    dispatch(fetchDoctors({ page: 1, limit: 100, status: 'active' }))
    if (role === 'admin' || role === 'receptionist') dispatch(fetchPatients({ page: 1, limit: 100, status: 'active' }))
  }, [dispatch, role])

  useEffect(() => {
    if (form.doctor && form.appointmentDate) dispatch(fetchDoctorAvailability({ doctor: form.doctor, date: form.appointmentDate, duration: 30 }))
  }, [dispatch, form.doctor, form.appointmentDate])

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value, ...(field === 'doctor' || field === 'appointmentDate' ? { startTime: '', endTime: '' } : {}) }))
  }

  async function submit(event) {
    event.preventDefault()
    if (!form.doctor || !form.appointmentDate || !form.startTime || !form.endTime || !form.reason) return
    const payload = {
      ...form,
      symptoms: form.symptoms.split(',').map((value) => value.trim()).filter(Boolean),
    }
    if (role === 'patient') delete payload.patient
    const result = await dispatch(createAppointment(payload))
    if (createAppointment.fulfilled.match(result)) navigate(`/appointments/${result.payload._id}`)
  }

  return (
    <div className="page-content">
      <PageHeader title="New appointment" description="Choose a doctor, date, and available time." />
      <Card>
        <form className="mf-form" onSubmit={submit}>
          {error && <ErrorState message={error} />}
          {(role === 'admin' || role === 'receptionist') && (
            <label>
              Patient
              <select className="mf-select" value={form.patient} onChange={(event) => update('patient', event.target.value)} required>
                <option value="">Select patient</option>
                {patients.map((patient) => <option key={patient._id} value={patient._id}>{patient.firstName} {patient.lastName} ({patient.patientId})</option>)}
              </select>
            </label>
          )}
          <label>
            Doctor
            <select className="mf-select" value={form.doctor} onChange={(event) => update('doctor', event.target.value)} required>
              <option value="">Select doctor</option>
              {doctors.map((doctor) => <option key={doctor._id} value={doctor._id}>Dr. {doctor.firstName} {doctor.lastName} - {doctor.specialty}</option>)}
            </select>
          </label>
          <label>
            Appointment date
            <input className="mf-date-input" type="date" value={form.appointmentDate} onChange={(event) => update('appointmentDate', event.target.value)} required />
          </label>
          {availability?.slots?.length > 0 && (
            <fieldset>
              <legend>Available slots</legend>
              <div className="mf-slot-grid">
                {availability.slots.map((slot) => (
                  <button
                    type="button"
                    key={`${slot.startTime}-${slot.endTime}`}
                    className={form.startTime === slot.startTime ? 'mf-slot mf-slot-selected' : 'mf-slot'}
                    onClick={() => setForm((current) => ({ ...current, startTime: slot.startTime, endTime: slot.endTime }))}
                  >
                    {slot.startTime} - {slot.endTime}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {form.doctor && form.appointmentDate && availability?.slots?.length === 0 && <p>No available slots for this date.</p>}
          <label>
            Appointment type
            <select className="mf-select" value={form.appointmentType} onChange={(event) => update('appointmentType', event.target.value)}>
              <option value="consultation">Consultation</option>
              <option value="follow-up">Follow-up</option>
              <option value="emergency">Emergency</option>
              <option value="check-up">Check-up</option>
            </select>
          </label>
          <label>
            Priority
            <select className="mf-select" value={form.priority} onChange={(event) => update('priority', event.target.value)}>
              <option value="normal">Normal</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </label>
          <label>
            Reason
            <textarea className="mf-textarea" value={form.reason} onChange={(event) => update('reason', event.target.value)} required />
          </label>
          <label>
            Symptoms (comma separated)
            <input className="mf-input" value={form.symptoms} onChange={(event) => update('symptoms', event.target.value)} />
          </label>
          <div className="modal-actions">
            <Button variant="secondary" type="button" onClick={() => navigate('/appointments')}>Cancel</Button>
            <Button type="submit" disabled={isSaving || !form.startTime}>Confirm booking</Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
