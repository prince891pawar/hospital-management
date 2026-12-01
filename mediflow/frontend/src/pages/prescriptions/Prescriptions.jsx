import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Download, Plus } from 'lucide-react'
import Button from '../../components/common/Button.jsx'
import Card from '../../components/common/Card.jsx'
import PageHeader from '../../components/common/PageHeader.jsx'
import Pagination from '../../components/common/Pagination.jsx'
import Modal from '../../components/common/Modal.jsx'
import SearchInput from '../../components/ui/SearchInput.jsx'
import DataTable from '../../components/ui/DataTable.jsx'
import DropdownMenu from '../../components/ui/DropdownMenu.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import { downloadPrescriptionPdf } from '../../services/emrService.js'
import { fetchAppointments } from '../../store/slices/appointmentSlice.js'
import { fetchPatients } from '../../store/slices/patientSlice.js'
import {
  cancelPrescription,
  createPrescription,
  fetchPrescriptions,
  issuePrescription,
  fetchPrescriptionById,
} from '../../store/slices/emrSlice.js'

function patientName(patient) {
  return patient ? `${patient.firstName || ''} ${patient.lastName || ''}`.trim() : 'Unknown'
}

export default function Prescriptions() {
  const dispatch = useDispatch()
  const role = useSelector((state) => state.auth.user?.role)
  const { prescriptions, prescriptionPagination, isLoading, isSaving, error } = useSelector((state) => state.emr)
  const { appointments } = useSelector((state) => state.appointments)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [builderOpen, setBuilderOpen] = useState(false)
  const [form, setForm] = useState({ patient: '', appointment: '', diagnosis: '', instructions: '', advice: '', followUpDate: '' })
  const [medicine, setMedicine] = useState({ medicineName: '', genericName: '', strength: '', dosage: '', route: '', frequency: '', duration: '', quantity: '', timingInstructions: '', additionalInstructions: '' })
  const [medicines, setMedicines] = useState([])

  useEffect(() => {
    dispatch(fetchPrescriptions({ search, status, page: 1, limit: 10 }))
  }, [dispatch, search, status])
  useEffect(() => {
    if (role === 'admin' || role === 'doctor') {
      dispatch(fetchAppointments({ page: 1, limit: 100 }))
      dispatch(fetchPatients({ page: 1, limit: 100, status: 'active' }))
    }
  }, [dispatch, role])

  async function download(id) {
    const blob = await downloadPrescriptionPdf(id)
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `prescription-${id}.pdf`
    link.click()
    window.URL.revokeObjectURL(url)
  }

  function addMedicine() {
    if (!medicine.medicineName || !medicine.strength || !medicine.dosage || !medicine.route || !medicine.frequency || !medicine.duration) return
    setMedicines((current) => [...current, medicine])
    setMedicine({ medicineName: '', genericName: '', strength: '', dosage: '', route: '', frequency: '', duration: '', quantity: '', timingInstructions: '', additionalInstructions: '' })
  }

  async function submit(event) {
    event.preventDefault()
    if (!form.appointment || !form.diagnosis || !medicines.length) return
    const appointment = appointments.find((item) => item._id === form.appointment)
    const payload = {
      patient: appointment?.patient?._id || form.patient,
      appointment: form.appointment,
      diagnosis: form.diagnosis,
      medicines: medicines.map((item) => ({ ...item, quantity: item.quantity ? Number(item.quantity) : null })),
      instructions: form.instructions,
      advice: form.advice,
      followUpDate: form.followUpDate || null,
    }
    const result = await dispatch(createPrescription(payload))
    if (createPrescription.fulfilled.match(result)) {
      setBuilderOpen(false)
      setForm({ patient: '', appointment: '', diagnosis: '', instructions: '', advice: '', followUpDate: '' })
      setMedicines([])
    }
  }

  const columns = [
    { key: 'prescriptionNumber', label: 'Prescription ID', render: (row) => <strong className="table-primary-text">{row.prescriptionNumber}</strong> },
    { key: 'patient', label: 'Patient', render: (row) => patientName(row.patient) },
    { key: 'doctor', label: 'Doctor', render: (row) => row.doctor ? `Dr. ${patientName(row.doctor)}` : 'Unknown' },
    { key: 'createdAt', label: 'Date', render: (row) => new Date(row.createdAt).toLocaleDateString() },
    { key: 'diagnosis', label: 'Diagnosis' },
    { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
    { key: 'actions', label: '', render: (row) => <DropdownMenu items={[
      { label: 'View details', onClick: () => dispatch(fetchPrescriptionById(row._id)) },
      ...(row.status === 'issued' ? [{ label: 'Download PDF', icon: Download, onClick: () => download(row._id) }] : []),
      ...(role === 'doctor' && row.status === 'draft' ? [{ label: 'Issue', onClick: () => dispatch(issuePrescription(row._id)) }] : []),
      ...(['admin', 'doctor'].includes(role) && row.status !== 'cancelled' ? [{ label: 'Cancel', danger: true, onClick: () => dispatch(cancelPrescription({ id: row._id, cancellationReason: 'Cancelled from prescription list' })) }] : []),
    ]} /> },
  ]

  return (
    <div className="page-content">
      <PageHeader title="Prescriptions" description="Review and manage treatment plans created by your care team." action={
        ['admin', 'doctor'].includes(role) ? <Button icon={Plus} onClick={() => setBuilderOpen(true)}>New prescription</Button> : null
      } />
      <div className="page-toolbar">
        <SearchInput value={search} onChange={setSearch} label="Search prescriptions" placeholder="Search patient, diagnosis or ID..." />
        <div className="page-toolbar-group">
          <select className="mf-select" value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Prescription status">
            <option value="">All statuses</option><option value="draft">Draft</option><option value="issued">Issued</option><option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>
      <Card className="mf-table-page-card">
        <DataTable columns={columns} rows={prescriptions} rowKey="_id" loading={isLoading} error={error} emptyTitle="No prescriptions found" emptyDescription="Try changing your search or status filter." onRetry={() => dispatch(fetchPrescriptions({ search, status, page: 1, limit: 10 }))} />
        <Pagination page={prescriptionPagination.page} totalPages={prescriptionPagination.totalPages} total={prescriptionPagination.total} onPageChange={(page) => dispatch(fetchPrescriptions({ search, status, page, limit: 10 }))} />
      </Card>

      <Modal open={builderOpen} onClose={() => setBuilderOpen(false)} title="Create prescription" size="large">
        <form className="mf-form" onSubmit={submit}>
          {error && <p className="mf-form-error">{error}</p>}
          <label>Appointment
            <select className="mf-select" value={form.appointment} onChange={(event) => setForm((current) => ({ ...current, appointment: event.target.value }))} required>
              <option value="">Select appointment</option>
              {appointments.map((appointment) => <option key={appointment._id} value={appointment._id}>{patientName(appointment.patient)} - {new Date(appointment.appointmentDate).toLocaleDateString()} {appointment.startTime}</option>)}
            </select>
          </label>
          <label>Diagnosis<textarea className="mf-textarea" value={form.diagnosis} onChange={(event) => setForm((current) => ({ ...current, diagnosis: event.target.value }))} required /></label>
          <div className="resource-form-grid">
            {[
              ['medicineName', 'Medicine name'], ['genericName', 'Generic name'], ['strength', 'Strength'], ['dosage', 'Dosage'],
              ['route', 'Route'], ['frequency', 'Frequency'], ['duration', 'Duration'], ['quantity', 'Quantity'],
            ].map(([field, label]) => <label key={field}>{label}<input className="mf-input" value={medicine[field]} onChange={(event) => setMedicine((current) => ({ ...current, [field]: event.target.value }))} required={!['genericName', 'quantity'].includes(field)} /></label>)}
          </div>
          <label>Timing instructions<input className="mf-input" value={medicine.timingInstructions} onChange={(event) => setMedicine((current) => ({ ...current, timingInstructions: event.target.value }))} /></label>
          <label>Additional instructions<textarea className="mf-textarea" value={medicine.additionalInstructions} onChange={(event) => setMedicine((current) => ({ ...current, additionalInstructions: event.target.value }))} /></label>
          <Button variant="secondary" type="button" onClick={addMedicine}>Add medicine</Button>
          {medicines.length > 0 && <ul>{medicines.map((item, index) => <li key={`${item.medicineName}-${index}`}>{item.medicineName} - {item.dosage} - {item.frequency}</li>)}</ul>}
          <label>Instructions<textarea className="mf-textarea" value={form.instructions} onChange={(event) => setForm((current) => ({ ...current, instructions: event.target.value }))} /></label>
          <label>Advice<textarea className="mf-textarea" value={form.advice} onChange={(event) => setForm((current) => ({ ...current, advice: event.target.value }))} /></label>
          <label>Follow-up date<input className="mf-date-input" type="date" value={form.followUpDate} onChange={(event) => setForm((current) => ({ ...current, followUpDate: event.target.value }))} /></label>
          <div className="modal-actions"><Button variant="secondary" type="button" onClick={() => setBuilderOpen(false)}>Close</Button><Button type="submit" disabled={isSaving || !medicines.length}>Save draft</Button></div>
        </form>
      </Modal>
    </div>
  )
}
