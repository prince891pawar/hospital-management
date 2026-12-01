import { useEffect, useMemo, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { CalendarDays, Plus } from 'lucide-react'
import Button from '../../components/common/Button.jsx'
import Card from '../../components/common/Card.jsx'
import PageHeader from '../../components/common/PageHeader.jsx'
import Pagination from '../../components/common/Pagination.jsx'
import AppointmentStatusBadge from '../../components/appointments/AppointmentStatusBadge.jsx'
import DataTable from '../../components/ui/DataTable.jsx'
import DropdownMenu from '../../components/ui/DropdownMenu.jsx'
import SearchInput from '../../components/ui/SearchInput.jsx'
import { fetchAppointments, setAppointmentFilters } from '../../store/slices/appointmentSlice.js'

function personName(record) {
  if (!record) return 'Unknown'
  return `${record.firstName || ''} ${record.lastName || ''}`.trim()
}

export default function Appointments() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const role = useSelector((state) => state.auth.user?.role)
  const { appointments, isLoading, error, pagination, filters } = useSelector((state) => state.appointments)
  const [search, setSearch] = useState(filters.search)
  const [status, setStatus] = useState(filters.status)
  const [date, setDate] = useState(filters.date)

  useEffect(() => {
    dispatch(fetchAppointments({ ...filters, page: pagination.page, limit: 10 }))
  }, [dispatch, filters, pagination.page])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (search !== filters.search) dispatch(setAppointmentFilters({ search }))
    }, 300)
    return () => window.clearTimeout(timer)
  }, [search, filters.search, dispatch])

  const rows = useMemo(() => appointments.map((appointment) => ({
    ...appointment,
    id: appointment._id,
  })), [appointments])

  const columns = [
    { key: 'patient', label: 'Patient', render: (row) => <div className="person-cell"><span><strong>{personName(row.patient)}</strong><small>{row.patient?.patientId || row._id}</small></span></div> },
    { key: 'doctor', label: 'Doctor', render: (row) => <div className="doctor-cell"><strong>Dr. {personName(row.doctor)}</strong><small>{row.doctor?.specialty}</small></div> },
    { key: 'appointmentDate', label: 'Date', render: (row) => new Date(row.appointmentDate).toLocaleDateString() },
    { key: 'time', label: 'Time', render: (row) => `${row.startTime} - ${row.endTime}` },
    { key: 'appointmentType', label: 'Appointment type', render: (row) => row.appointmentType },
    { key: 'status', label: 'Status', render: (row) => <AppointmentStatusBadge status={row.status} /> },
    { key: 'actions', label: '', render: (row) => <DropdownMenu items={[
      { label: 'View details', onClick: () => navigate(`/appointments/${row._id}`) },
    ]} /> },
  ]

  return (
    <div className="page-content">
      <PageHeader title="Appointments" description="Coordinate visits and keep the day moving smoothly." action={
        role !== 'doctor' ? <Button icon={Plus} onClick={() => navigate('/appointments/new')}>New appointment</Button> : null
      } />
      <div className="page-toolbar">
        <SearchInput value={search} onChange={setSearch} label="Search appointments" placeholder="Search by patient, doctor or reason..." />
        <div className="page-toolbar-group">
          <label className="sr-only" htmlFor="appointment-date">Select appointment date</label>
          <input id="appointment-date" className="mf-date-input" type="date" value={date} onChange={(event) => { setDate(event.target.value); dispatch(setAppointmentFilters({ date: event.target.value })) }} />
          <label className="sr-only" htmlFor="appointment-status">Filter appointment status</label>
          <select id="appointment-status" className="mf-select" value={status} onChange={(event) => { setStatus(event.target.value); dispatch(setAppointmentFilters({ status: event.target.value })) }}>
            <option value="">All statuses</option>
            <option value="scheduled">Scheduled</option>
            <option value="confirmed">Confirmed</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
            <option value="no-show">No-show</option>
          </select>
        </div>
      </div>
      <Card className="mf-table-page-card">
        <div className="list-card-heading"><div><h2>Appointment schedule</h2><span>{pagination.total} appointments</span></div><div className="schedule-date-label"><CalendarDays size={14} />{date || 'All dates'}</div></div>
        <DataTable columns={columns} rows={rows} rowKey="_id" loading={isLoading} error={error} emptyTitle="No appointments found" emptyDescription="Try changing the date, search, or status filters." onRetry={() => dispatch(fetchAppointments({ ...filters, page: pagination.page, limit: 10 }))} />
        <Pagination page={pagination.page} totalPages={pagination.totalPages} total={pagination.total} onPageChange={(page) => dispatch(setAppointmentFilters({ page }))} />
      </Card>
    </div>
  )
}
