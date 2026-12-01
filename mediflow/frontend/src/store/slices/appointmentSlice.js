import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { getApiError } from '../../services/apiError.js'
import * as appointmentService from '../../services/appointmentService.js'
import { clearAuth, login, logout, register } from './authSlice.js'

export const fetchAppointments = createAsyncThunk('appointments/fetchAll', async (params, { rejectWithValue }) => {
  try { return await appointmentService.getAppointments(params) } catch (error) { return rejectWithValue(getApiError(error).message) }
})

export const fetchAppointmentById = createAsyncThunk('appointments/fetchOne', async (id, { rejectWithValue }) => {
  try { return await appointmentService.getAppointment(id) } catch (error) { return rejectWithValue(getApiError(error).message) }
})

export const createAppointment = createAsyncThunk('appointments/create', async (data, { rejectWithValue }) => {
  try { return await appointmentService.createAppointment(data) } catch (error) { return rejectWithValue(getApiError(error).message) }
})

export const updateAppointment = createAsyncThunk('appointments/update', async ({ id, data }, { rejectWithValue }) => {
  try { return await appointmentService.updateAppointment(id, data) } catch (error) { return rejectWithValue(getApiError(error).message) }
})

export const cancelAppointment = createAsyncThunk('appointments/cancel', async ({ id, cancellationReason }, { rejectWithValue }) => {
  try { return await appointmentService.cancelAppointment(id, cancellationReason) } catch (error) { return rejectWithValue(getApiError(error).message) }
})

export const confirmAppointment = createAsyncThunk('appointments/confirm', async (id, { rejectWithValue }) => {
  try { return await appointmentService.confirmAppointment(id) } catch (error) { return rejectWithValue(getApiError(error).message) }
})

export const completeAppointment = createAsyncThunk('appointments/complete', async (id, { rejectWithValue }) => {
  try { return await appointmentService.completeAppointment(id) } catch (error) { return rejectWithValue(getApiError(error).message) }
})

export const markNoShow = createAsyncThunk('appointments/noShow', async (id, { rejectWithValue }) => {
  try { return await appointmentService.markNoShow(id) } catch (error) { return rejectWithValue(getApiError(error).message) }
})

export const rescheduleAppointment = createAsyncThunk('appointments/reschedule', async ({ id, data }, { rejectWithValue }) => {
  try { return await appointmentService.rescheduleAppointment(id, data) } catch (error) { return rejectWithValue(getApiError(error).message) }
})

export const fetchDoctorAvailability = createAsyncThunk('appointments/availability', async ({ doctor, date, duration }, { rejectWithValue }) => {
  try { return await appointmentService.getDoctorAvailability(doctor, date, duration) } catch (error) { return rejectWithValue(getApiError(error).message) }
})

export const fetchAppointmentStats = createAsyncThunk('appointments/stats', async (_, { rejectWithValue }) => {
  try { return await appointmentService.getAppointmentStats() } catch (error) { return rejectWithValue(getApiError(error).message) }
})

const initialState = {
  appointments: [],
  selectedAppointment: null,
  availability: null,
  stats: null,
  isLoading: false,
  isSaving: false,
  error: null,
  pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
  filters: { search: '', status: '', doctor: '', patient: '', date: '', fromDate: '', toDate: '' },
}

const appointmentSlice = createSlice({
  name: 'appointments',
  initialState,
  reducers: {
    setAppointmentFilters(state, action) {
      const { page, ...filters } = action.payload
      if (page !== undefined) state.pagination.page = page
      if (Object.keys(filters).length) {
        state.filters = { ...state.filters, ...filters }
        state.pagination.page = 1
      }
    },
    clearSelectedAppointment(state) { state.selectedAppointment = null },
  },
  extraReducers(builder) {
    builder
      .addCase(login.fulfilled, () => initialState)
      .addCase(register.fulfilled, () => initialState)
      .addCase(logout.fulfilled, () => initialState)
      .addCase(clearAuth, () => initialState)
      .addCase(fetchAppointments.pending, (state) => { state.isLoading = true; state.error = null })
      .addCase(fetchAppointments.fulfilled, (state, action) => { state.isLoading = false; state.appointments = action.payload.appointments; if (action.payload.pagination) state.pagination = action.payload.pagination })
      .addCase(fetchAppointments.rejected, (state, action) => { state.isLoading = false; state.error = action.payload || action.error.message })
      .addCase(fetchAppointmentById.pending, (state) => { state.isLoading = true; state.error = null })
      .addCase(fetchAppointmentById.fulfilled, (state, action) => { state.isLoading = false; state.selectedAppointment = action.payload })
      .addCase(fetchAppointmentById.rejected, (state, action) => { state.isLoading = false; state.error = action.payload || action.error.message })
      .addCase(fetchDoctorAvailability.pending, (state) => { state.isLoading = true; state.error = null })
      .addCase(fetchDoctorAvailability.fulfilled, (state, action) => { state.isLoading = false; state.availability = action.payload })
      .addCase(fetchDoctorAvailability.rejected, (state, action) => { state.isLoading = false; state.error = action.payload || action.error.message })
      .addCase(fetchAppointmentStats.fulfilled, (state, action) => { state.stats = action.payload })
      .addMatcher(
        (action) => [createAppointment.pending, updateAppointment.pending, cancelAppointment.pending, confirmAppointment.pending, completeAppointment.pending, markNoShow.pending, rescheduleAppointment.pending].includes(action.type),
        (state) => { state.isSaving = true; state.error = null },
      )
      .addMatcher(
        (action) => [createAppointment.fulfilled, updateAppointment.fulfilled, cancelAppointment.fulfilled, confirmAppointment.fulfilled, completeAppointment.fulfilled, markNoShow.fulfilled, rescheduleAppointment.fulfilled].includes(action.type),
        (state, action) => {
          state.isSaving = false
          state.selectedAppointment = action.payload
          state.appointments = state.appointments.map((appointment) => appointment._id === action.payload._id ? action.payload : appointment)
          if (createAppointment.fulfilled.match(action)) state.appointments.unshift(action.payload)
        },
      )
      .addMatcher(
        (action) => [createAppointment.rejected, updateAppointment.rejected, cancelAppointment.rejected, confirmAppointment.rejected, completeAppointment.rejected, markNoShow.rejected, rescheduleAppointment.rejected].includes(action.type),
        (state, action) => { state.isSaving = false; state.error = action.payload || action.error.message },
      )
  },
})

export const { setAppointmentFilters, clearSelectedAppointment } = appointmentSlice.actions
export default appointmentSlice.reducer

