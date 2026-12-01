import { configureStore } from '@reduxjs/toolkit'
import authReducer, { clearAuth } from './slices/authSlice.js'
import patientReducer from './slices/patientSlice.js'
import doctorReducer from './slices/doctorSlice.js'
import appointmentReducer from './slices/appointmentSlice.js'
import emrReducer from './slices/emrSlice.js'

export const store = configureStore({
  reducer: { auth: authReducer, patients: patientReducer, doctors: doctorReducer, appointments: appointmentReducer, emr: emrReducer },
})

if (typeof window !== 'undefined') {
  window.addEventListener('mediflow:unauthorized', () => store.dispatch(clearAuth()))
}