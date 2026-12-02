import type { Appointment, Patient, ExamItem } from './database'

const ITERATIONS = 310000
const VERSION = 3

export type BackupData = {
  appointments: Appointment[]
  patients: Patient[]
  exams: ExamItem[]
}

function encode(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

function decode(value: string): Uint8Array {
  const binary = atob(value)
  return Uint8Array.from(binary, char => char.charCodeAt(0))
}

async function makeKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  )

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: ITERATIONS,
      hash: 'SHA-256',
    },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  )
}

function validAppointments(value: unknown): value is Appointment[] {
  return Array.isArray(value) && value.every(item =>
    item &&
    typeof item.id === 'number' &&
    typeof item.name === 'string' &&
    typeof item.phone === 'string' &&
    typeof item.reason === 'string' &&
    typeof item.date === 'string' &&
    typeof item.time === 'string' &&
    typeof item.duration === 'number' &&
    typeof item.status === 'string' &&
    (item.patientId === undefined || typeof item.patientId === 'number')
  )
}

function validPatients(value: unknown): value is Patient[] {
  return Array.isArray(value) && value.every(item =>
    item &&
    typeof item.id === 'number' &&
    typeof item.name === 'string' &&
    typeof item.phone === 'string' &&
    typeof item.birthDate === 'string' &&
    typeof item.gender === 'string' &&
    typeof item.address === 'string'
  )
}

function validExams(value: unknown): value is ExamItem[] {
  return Array.isArray(value) && value.every(item =>
    item && typeof item.id === "number" && typeof item.name === "string"
  )
}
export async function createEncryptedBackup(
  data: BackupData,
  password: string
): Promise<Blob> {
  if (password.length < 12) {
    throw new Error('Le mot de passe doit contenir au moins 12 caractères.')
  }

  if (!validAppointments(data.appointments) || !validPatients(data.patients) || !validExams(data.exams)) {
    throw new Error('Les données à sauvegarder sont invalides.')
  }

  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await makeKey(password, salt)

  const plain = new TextEncoder().encode(JSON.stringify(data))
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    plain
  )

  const backup = {
    app: 'MediAgenda',
    version: VERSION,
    algorithm: 'AES-GCM',
    kdf: 'PBKDF2-SHA-256',
    iterations: ITERATIONS,
    salt: encode(salt),
    iv: encode(iv),
    data: encode(new Uint8Array(encrypted)),
  }

  return new Blob([JSON.stringify(backup, null, 2)], {
    type: 'application/vnd.mediagenda.backup+json',
  })
}

export async function restoreEncryptedBackup(
  file: File,
  password: string
): Promise<BackupData> {
  let backup: any

  try {
    backup = JSON.parse(await file.text())
  } catch {
    throw new Error('Le fichier de sauvegarde est illisible.')
  }

  if (
    backup?.app !== 'MediAgenda' ||
    ![1, 2, 3].includes(backup?.version) ||
    backup?.algorithm !== 'AES-GCM' ||
    backup?.kdf !== 'PBKDF2-SHA-256' ||
    backup?.iterations !== ITERATIONS ||
    typeof backup?.salt !== 'string' ||
    typeof backup?.iv !== 'string' ||
    typeof backup?.data !== 'string'
  ) {
    throw new Error('Fichier de sauvegarde MediAgenda invalide ou incompatible.')
  }

  let decrypted: ArrayBuffer

  try {
    const key = await makeKey(password, decode(backup.salt))
    decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: decode(backup.iv) as BufferSource },
      key,
      decode(backup.data) as BufferSource
    )
  } catch {
    throw new Error('Mot de passe incorrect ou fichier endommagé.')
  }

  let content: unknown

  try {
    content = JSON.parse(new TextDecoder().decode(decrypted))
  } catch {
    throw new Error('Les données de la sauvegarde sont illisibles.')
  }

  // Ancienne sauvegarde version 1 : tableau de rendez-vous uniquement.
  if (backup.version === 1) {
    if (!validAppointments(content)) {
      throw new Error('Les rendez-vous de la sauvegarde sont invalides.')
    }

    return {
      appointments: content,
      patients: [],
      exams: [],
    }
  }

  // Nouvelle sauvegarde version 2.
  if (
    !content ||
    typeof content !== 'object' ||
    !validAppointments((content as BackupData).appointments) ||
    !validPatients((content as BackupData).patients) ||
    (backup.version === 3 && !validExams((content as BackupData).exams))
  ) {
    throw new Error('Les données de la sauvegarde sont invalides.')
  }

  return { ...content as BackupData, exams: backup.version === 3 ? (content as BackupData).exams : [] }
}
