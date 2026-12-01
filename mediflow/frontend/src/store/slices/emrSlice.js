import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { getApiError } from '../../services/apiError.js'
import * as emrService from '../../services/emrService.js'
import { clearAuth, login, logout, register } from './authSlice.js'

function thunk(name, action) {
  return createAsyncThunk(name, async (arg, { rejectWithValue }) => {
    try { return await action(arg) } catch (error) { return rejectWithValue(getApiError(error).message) }
  })
}

export const fetchMedicalRecords = thunk('emr/fetchRecords', emrService.getMedicalRecords)
export const fetchMedicalRecordById = thunk('emr/fetchRecord', emrService.getMedicalRecord)
export const createMedicalRecord = thunk('emr/createRecord', emrService.createMedicalRecord)
export const updateMedicalRecord = createAsyncThunk('emr/updateRecord', async ({ id, data }, { rejectWithValue }) => {
  try { return await emrService.updateMedicalRecord(id, data) } catch (error) { return rejectWithValue(getApiError(error).message) }
})
export const fetchPatientHistory = thunk('emr/fetchHistory', emrService.getPatientHistory)
export const fetchPatientVitals = thunk('emr/fetchVitals', ({ patientId, params }) => emrService.getPatientVitals(patientId, params))
export const addPatientVitals = thunk('emr/addVitals', emrService.addPatientVitals)
export const fetchPrescriptions = thunk('emr/fetchPrescriptions', emrService.getPrescriptions)
export const fetchPrescriptionById = thunk('emr/fetchPrescription', emrService.getPrescription)
export const createPrescription = thunk('emr/createPrescription', emrService.createPrescription)
export const updatePrescription = createAsyncThunk('emr/updatePrescription', async ({ id, data }, { rejectWithValue }) => {
  try { return await emrService.updatePrescription(id, data) } catch (error) { return rejectWithValue(getApiError(error).message) }
})
export const issuePrescription = thunk('emr/issuePrescription', emrService.issuePrescription)
export const cancelPrescription = createAsyncThunk('emr/cancelPrescription', async ({ id, cancellationReason }, { rejectWithValue }) => {
  try { return await emrService.cancelPrescription(id, cancellationReason) } catch (error) { return rejectWithValue(getApiError(error).message) }
})

const initialState = {
  records: [], selectedRecord: null, history: null, vitals: [], prescriptions: [], selectedPrescription: null,
  isLoading: false, isSaving: false, error: null,
  recordPagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
  vitalsPagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
  prescriptionPagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
}

const emrSlice = createSlice({
  name: 'emr',
  initialState,
  reducers: {
    clearSelectedPrescription(state) { state.selectedPrescription = null },
  },
  extraReducers(builder) {
    builder
      .addCase(login.fulfilled, () => initialState)
      .addCase(register.fulfilled, () => initialState)
      .addCase(logout.fulfilled, () => initialState)
      .addCase(clearAuth, () => initialState)
      .addCase(fetchMedicalRecords.pending, (state) => { state.isLoading = true; state.error = null })
      .addCase(fetchMedicalRecords.fulfilled, (state, action) => { state.isLoading = false; state.records = action.payload.records; if (action.payload.pagination) state.recordPagination = action.payload.pagination })
      .addCase(fetchMedicalRecords.rejected, (state, action) => { state.isLoading = false; state.error = action.payload || action.error.message })
      .addCase(fetchMedicalRecordById.fulfilled, (state, action) => { state.selectedRecord = action.payload })
      .addCase(fetchPatientHistory.fulfilled, (state, action) => { state.history = action.payload })
      .addCase(fetchPatientVitals.fulfilled, (state, action) => { state.vitals = action.payload.vitals; if (action.payload.pagination) state.vitalsPagination = action.payload.pagination })
      .addCase(fetchPrescriptions.pending, (state) => { state.isLoading = true; state.error = null })
      .addCase(fetchPrescriptions.fulfilled, (state, action) => { state.isLoading = false; state.prescriptions = action.payload.prescriptions; if (action.payload.pagination) state.prescriptionPagination = action.payload.pagination })
      .addCase(fetchPrescriptions.rejected, (state, action) => { state.isLoading = false; state.error = action.payload || action.error.message })
      .addCase(fetchPrescriptionById.fulfilled, (state, action) => { state.selectedPrescription = action.payload })
      .addMatcher(
        (action) => [createMedicalRecord.pending, updateMedicalRecord.pending, addPatientVitals.pending, createPrescription.pending, updatePrescription.pending, issuePrescription.pending, cancelPrescription.pending].includes(action.type),
        (state) => { state.isSaving = true; state.error = null },
      )
      .addMatcher(
        (action) => [createMedicalRecord.fulfilled, updateMedicalRecord.fulfilled, addPatientVitals.fulfilled, createPrescription.fulfilled, updatePrescription.fulfilled, issuePrescription.fulfilled, cancelPrescription.fulfilled].includes(action.type),
        (state, action) => {
          state.isSaving = false
          if (createPrescription.fulfilled.match(action) || updatePrescription.fulfilled.match(action) || issuePrescription.fulfilled.match(action) || cancelPrescription.fulfilled.match(action)) {
            state.selectedPrescription = action.payload
            state.prescriptions = state.prescriptions.map((item) => item._id === action.payload._id ? action.payload : item)
          }
        },
      )
      .addMatcher(
        (action) => [createMedicalRecord.rejected, updateMedicalRecord.rejected, addPatientVitals.rejected, createPrescription.rejected, updatePrescription.rejected, issuePrescription.rejected, cancelPrescription.rejected].includes(action.type),
        (state, action) => { state.isSaving = false; state.error = action.payload || action.error.message },
      )
  },
})

export const { clearSelectedPrescription } = emrSlice.actions
export default emrSlice.reducer
