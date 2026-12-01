import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { CalendarDays, ClipboardPlus, Download } from 'lucide-react'
import Button from '../../components/common/Button.jsx'
import Card from '../../components/common/Card.jsx'
import EmptyState from '../../components/common/EmptyState.jsx'
import PageHeader from '../../components/common/PageHeader.jsx'
import LoadingState from '../../components/common/LoadingState.jsx'
import Pagination from '../../components/common/Pagination.jsx'
import DataTable from '../../components/ui/DataTable.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import { fetchAppointments } from '../../store/slices/appointmentSlice.js'
import { fetchPrescriptions } from '../../store/slices/emrSlice.js'
import { downloadPrescriptionPdf } from '../../services/emrService.js'

export default function PatientPortalPage({ section }) {
  const isAppointments = section === 'appointments'
  const dispatch = useDispatch()
  const appointmentState = useSelector((state) => state.appointments)
  const emrState = useSelector((state) => state.emr)
  useEffect(() => {
    if (isAppointments) dispatch(fetchAppointments({ page: appointmentState.pagination.page, limit: 10 }))
    else dispatch(fetchPrescriptions({ page: emrState.prescriptionPagination.page, limit: 10 }))
  }, [dispatch, isAppointments, appointmentState.pagination.page, emrState.prescriptionPagination.page])
  const title = isAppointments ? 'My appointments' : 'My prescriptions'
  const Icon = isAppointments ? CalendarDays : ClipboardPlus

  return (
    <div className="page-content">
      <PageHeader title={title} description={isAppointments ? 'Review your upcoming visits and care schedule.' : 'Review treatment plans shared with you by your care team.'} />
      {isAppointments ? (
        <Card>
          {appointmentState.isLoading ? <LoadingState rows={4} /> : appointmentState.appointments.length ? (
            <DataTable
              columns={[
                { key: 'appointmentDate', label: 'Date', render: (row) => new Date(row.appointmentDate).toLocaleDateString() },
                { key: 'time', label: 'Time', render: (row) => `${row.startTime} - ${row.endTime}` },
                { key: 'doctor', label: 'Doctor', render: (row) => row.doctor ? `Dr. ${row.doctor.firstName} ${row.doctor.lastName}` : 'Unknown' },
                { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
              ]}
              rows={appointmentState.appointments}
              rowKey="_id"
              emptyTitle="No appointments"
              emptyDescription="Your appointments will appear here."
            />
          ) : <EmptyState icon={Icon} title="No appointments to show" description="Your personal appointment records will appear here." />}
        </Card>
      ) : (
        <Card>
          {emrState.isLoading ? <LoadingState rows={4} /> : emrState.prescriptions.length ? (
            <DataTable
              columns={[
                { key: 'prescriptionNumber', label: 'Prescription' },
                { key: 'diagnosis', label: 'Diagnosis' },
                { key: 'createdAt', label: 'Date', render: (row) => new Date(row.createdAt).toLocaleDateString() },
                { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
                { key: 'actions', label: '', render: (row) => <Button size="small" icon={Download} onClick={async () => {
                  const blob = await downloadPrescriptionPdf(row._id)
                  const url = window.URL.createObjectURL(blob)
                  const link = document.createElement('a')
                  link.href = url
                  link.download = `prescription-${row._id}.pdf`
                  link.click()
                  window.URL.revokeObjectURL(url)
                }}>Download</Button> },
              ]}
              rows={emrState.prescriptions}
              rowKey="_id"
              emptyTitle="No prescriptions"
              emptyDescription="Issued prescriptions shared with you will appear here."
            />
          ) : <EmptyState icon={Icon} title="No prescriptions to show" description="Only issued prescriptions shared with you will appear here." />}
          <Pagination page={emrState.prescriptionPagination.page} totalPages={emrState.prescriptionPagination.totalPages} total={emrState.prescriptionPagination.total} onPageChange={(page) => dispatch(fetchPrescriptions({ page, limit: 10 }))} />
        </Card>
      )}
    </div>
  )
}