import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { ClipboardPlus, Plus } from 'lucide-react'
import Button from '../../components/common/Button.jsx'
import Card from '../../components/common/Card.jsx'
import PageHeader from '../../components/common/PageHeader.jsx'
import Pagination from '../../components/common/Pagination.jsx'
import Modal from '../../components/common/Modal.jsx'
import SearchInput from '../../components/ui/SearchInput.jsx'
import DataTable from '../../components/ui/DataTable.jsx'
import { fetchAppointments } from '../../store/slices/appointmentSlice.js'
import { addPatientVitals, createMedicalRecord, fetchMedicalRecords } from '../../store/slices/emrSlice.js'

export default function MedicalRecords() {
  const dispatch = useDispatch()
  const role = useSelector((state) => state.auth.user?.role)
  const { records, recordPagination, isLoading, isSaving, error } = useSelector((state) => state.emr)
  const { appointments } = useSelector((state) => state.appointments)
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState(false)
  const [vitalsOpen, setVitalsOpen] = useState(false)
  const [vitals, setVitals] = useState({ appointment: '', bloodPressureSystolic: '', bloodPressureDiastolic: '', heartRate: '', bodyTemperature: '', height: '', weight: '', oxygenSaturation: '', respiratoryRate: '' })
  const [form, setForm] = useState({ appointment: '', recordType: 'consultation', chiefComplaint: '', diagnosis: '', clinicalNotes: '', treatmentPlan: '', allergies: '', existingConditions: '', followUpDate: '' })

  useEffect(() => { dispatch(fetchMedicalRecords({ search, page: 1, limit: 10 })) }, [dispatch, search])
  useEffect(() => { if (role === 'admin' || role === 'doctor') dispatch(fetchAppointments({ page: 1, limit: 100 })) }, [dispatch, role])

  async function submit(event) {
    event.preventDefault()
    const appointment = appointments.find((item) => item._id === form.appointment)
    if (!appointment) return
    const result = await dispatch(createMedicalRecord({
      patient: appointment.patient._id,
      appointment: appointment._id,
      doctor: appointment.doctor._id,
      recordType: form.recordType,
      chiefComplaint: form.chiefComplaint,
      diagnosis: form.diagnosis,
      clinicalNotes: form.clinicalNotes,
      treatmentPlan: form.treatmentPlan,
      allergies: form.allergies.split(',').map((item) => item.trim()).filter(Boolean),
      existingConditions: form.existingConditions.split(',').map((item) => item.trim()).filter(Boolean),
      followUpDate: form.followUpDate || null,
    }))
    if (createMedicalRecord.fulfilled.match(result)) setOpen(false)
  }

  async function submitVitals(event) {
    event.preventDefault()
    const appointment = appointments.find((item) => item._id === vitals.appointment)
    if (!appointment) return
    const payload = { patient: appointment.patient._id, appointment: appointment._id }
    for (const field of ['bloodPressureSystolic', 'bloodPressureDiastolic', 'heartRate', 'bodyTemperature', 'height', 'weight', 'oxygenSaturation', 'respiratoryRate']) {
      if (vitals[field] !== '') payload[field] = Number(vitals[field])
    }
    const result = await dispatch(addPatientVitals(payload))
    if (addPatientVitals.fulfilled.match(result)) setVitalsOpen(false)
  }

  const columns = [
    { key: 'createdAt', label: 'Date', render: (row) => new Date(row.createdAt).toLocaleDateString() },
    { key: 'patient', label: 'Patient', render: (row) => row.patient ? `${row.patient.firstName} ${row.patient.lastName}` : 'Unknown' },
    { key: 'recordType', label: 'Type' },
    { key: 'chiefComplaint', label: 'Chief complaint', render: (row) => row.chiefComplaint || 'None' },
    { key: 'diagnosis', label: 'Diagnosis', render: (row) => row.diagnosis || 'Not recorded' },
  ]

  return (
    <div className="page-content">
      <PageHeader title="Medical records" description="Review diagnoses, clinical notes, and treatment plans." action={
        ['admin', 'doctor'].includes(role) ? <><Button variant="secondary" onClick={() => setVitalsOpen(true)}>Record vitals</Button><Button icon={Plus} onClick={() => setOpen(true)}>New record</Button></> : null
      } />
      <div className="page-toolbar"><SearchInput value={search} onChange={setSearch} label="Search medical records" placeholder="Search diagnosis or complaint..." /></div>
      <Card className="mf-table-page-card">
        <div className="list-card-heading"><div><h2>Clinical records</h2><span>{recordPagination.total} records</span></div><span className="list-heading-icon"><ClipboardPlus size={17} /></span></div>
        <DataTable columns={columns} rows={records} rowKey="_id" loading={isLoading} error={error} emptyTitle="No medical records" emptyDescription="Clinical records will appear here." onRetry={() => dispatch(fetchMedicalRecords({ search, page: 1, limit: 10 }))} />
        <Pagination page={recordPagination.page} totalPages={recordPagination.totalPages} total={recordPagination.total} onPageChange={(page) => dispatch(fetchMedicalRecords({ search, page, limit: 10 }))} />
      </Card>
      <Modal open={open} onClose={() => setOpen(false)} title="Create medical record" size="large">
        <form className="mf-form" onSubmit={submit}>
          {error && <p className="mf-form-error">{error}</p>}
          <label>Appointment<select className="mf-select" value={form.appointment} onChange={(event) => setForm((current) => ({ ...current, appointment: event.target.value }))} required><option value="">Select appointment</option>{appointments.map((appointment) => <option key={appointment._id} value={appointment._id}>{appointment.patient?.firstName} {appointment.patient?.lastName} - {new Date(appointment.appointmentDate).toLocaleDateString()}</option>)}</select></label>
          <label>Record type<select className="mf-select" value={form.recordType} onChange={(event) => setForm((current) => ({ ...current, recordType: event.target.value }))}><option value="consultation">Consultation</option><option value="follow-up">Follow-up</option><option value="emergency">Emergency</option><option value="general">General</option></select></label>
          <label>Chief complaint<textarea className="mf-textarea" value={form.chiefComplaint} onChange={(event) => setForm((current) => ({ ...current, chiefComplaint: event.target.value }))} /></label>
          <label>Diagnosis<textarea className="mf-textarea" value={form.diagnosis} onChange={(event) => setForm((current) => ({ ...current, diagnosis: event.target.value }))} /></label>
          <label>Clinical notes<textarea className="mf-textarea" value={form.clinicalNotes} onChange={(event) => setForm((current) => ({ ...current, clinicalNotes: event.target.value }))} /></label>
          <label>Allergies (comma separated)<input className="mf-input" value={form.allergies} onChange={(event) => setForm((current) => ({ ...current, allergies: event.target.value }))} /></label>
          <label>Existing conditions (comma separated)<input className="mf-input" value={form.existingConditions} onChange={(event) => setForm((current) => ({ ...current, existingConditions: event.target.value }))} /></label>
          <label>Treatment plan<textarea className="mf-textarea" value={form.treatmentPlan} onChange={(event) => setForm((current) => ({ ...current, treatmentPlan: event.target.value }))} /></label>
          <label>Follow-up date<input className="mf-date-input" type="date" value={form.followUpDate} onChange={(event) => setForm((current) => ({ ...current, followUpDate: event.target.value }))} /></label>
          <div className="modal-actions"><Button variant="secondary" type="button" onClick={() => setOpen(false)}>Close</Button><Button type="submit" disabled={isSaving}>Save record</Button></div>
        </form>
      </Modal>
      <Modal open={vitalsOpen} onClose={() => setVitalsOpen(false)} title="Record patient vitals" size="large">
        <form className="mf-form" onSubmit={submitVitals}>
          {error && <p className="mf-form-error">{error}</p>}
          <label>Appointment<select className="mf-select" value={vitals.appointment} onChange={(event) => setVitals((current) => ({ ...current, appointment: event.target.value }))} required><option value="">Select appointment</option>{appointments.map((appointment) => <option key={appointment._id} value={appointment._id}>{appointment.patient?.firstName} {appointment.patient?.lastName} - {new Date(appointment.appointmentDate).toLocaleDateString()}</option>)}</select></label>
          <div className="resource-form-grid">
            {[['bloodPressureSystolic', 'Systolic BP'], ['bloodPressureDiastolic', 'Diastolic BP'], ['heartRate', 'Heart rate'], ['bodyTemperature', 'Temperature'], ['height', 'Height (cm)'], ['weight', 'Weight (kg)'], ['oxygenSaturation', 'Oxygen saturation'], ['respiratoryRate', 'Respiratory rate']].map(([field, label]) => (
              <label key={field}>{label}<input className="mf-input" type="number" value={vitals[field]} onChange={(event) => setVitals((current) => ({ ...current, [field]: event.target.value }))} /></label>
            ))}
          </div>
          <div className="modal-actions"><Button variant="secondary" type="button" onClick={() => setVitalsOpen(false)}>Close</Button><Button type="submit" disabled={isSaving}>Save vitals</Button></div>
        </form>
      </Modal>
    </div>
  )
}
