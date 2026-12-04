import { openDB } from 'idb'

export type Appointment = {
  id: number
  patientId?: number
  name: string
  phone: string
  reason: string
  date: string
  time: string
  duration: number
  status: string
  exams?: string[]
  smsReminderMode?: "manual" | "automatic"
  smsReminderValue?: number
  smsReminderUnit?: "minutes" | "hours" | "days" | "weeks" | "months"
  smsDraft?: string
  emailDraft?: string
}

export type Patient = {
  id: number
  name: string
  phone: string
  secondaryPhone?: string
  email?: string
  birthDate: string
  gender: string
  address: string
  createdAt?: string
}

export type ExamItem = {
  id: number
  name: string
}

export type ReasonItem = {
  id: number
  name: string
}

const DB_NAME = 'mediagenda-local'
const DB_VERSION = 4
const APPOINTMENTS_STORE = 'appointments'
const PATIENTS_STORE = 'patients'
const EXAMS_STORE = 'exam_catalog'
const REASONS_STORE = 'reason_catalog'

async function getDatabase() {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(APPOINTMENTS_STORE)) db.createObjectStore(APPOINTMENTS_STORE, { keyPath: 'id' })
      if (!db.objectStoreNames.contains(PATIENTS_STORE)) db.createObjectStore(PATIENTS_STORE, { keyPath: 'id' })
      if (!db.objectStoreNames.contains(EXAMS_STORE)) db.createObjectStore(EXAMS_STORE, { keyPath: 'id' })
      if (!db.objectStoreNames.contains(REASONS_STORE)) db.createObjectStore(REASONS_STORE, { keyPath: 'id' })
    },
  })
}

export async function loadAppointments(): Promise<Appointment[]> {
  const db = await getDatabase()
  return db.getAll(APPOINTMENTS_STORE)
}

export async function saveAppointments(appointments: Appointment[]): Promise<void> {
  const db = await getDatabase()
  const tx = db.transaction(APPOINTMENTS_STORE, 'readwrite')
  await tx.store.clear()
  for (const appointment of appointments) await tx.store.put(appointment)
  await tx.done
}

export async function loadPatients(): Promise<Patient[]> {
  const db = await getDatabase()
  return db.getAll(PATIENTS_STORE)
}

export async function savePatients(patients: Patient[]): Promise<void> {
  const db = await getDatabase()
  const tx = db.transaction(PATIENTS_STORE, 'readwrite')
  await tx.store.clear()
  for (const patient of patients) await tx.store.put(patient)
  await tx.done
}

export async function loadExams(): Promise<ExamItem[]> {
  const db = await getDatabase()
  return db.getAll(EXAMS_STORE)
}

export async function saveExams(exams: ExamItem[]): Promise<void> {
  const db = await getDatabase()
  const tx = db.transaction(EXAMS_STORE, 'readwrite')
  await tx.store.clear()
  for (const exam of exams) await tx.store.put(exam)
  await tx.done
}

export async function loadReasons(): Promise<ReasonItem[]> {
  const db = await getDatabase()
  return db.getAll(REASONS_STORE)
}

export async function saveReasons(reasons: ReasonItem[]): Promise<void> {
  const db = await getDatabase()
  const tx = db.transaction(REASONS_STORE, 'readwrite')
  await tx.store.clear()
  for (const reason of reasons) await tx.store.put(reason)
  await tx.done
}
