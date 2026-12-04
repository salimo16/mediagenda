import { useEffect, useRef, useState } from 'react'
import {
  loadAppointments,
  saveAppointments,
  loadPatients,
  savePatients,
  loadExams,
  saveExams,
  loadReasons,
  saveReasons,
  type Appointment,
  type Patient,
  type ExamItem,
  type ReasonItem,
} from './services/database'
import { createEncryptedBackup, restoreEncryptedBackup } from './services/backup'

const initialAppointments: Appointment[] = [
  { id: 1, name: 'Ahmed Benali', phone: '0550000001', reason: 'Consultation', date: '2026-11-25', time: '09:00', duration: 30, status: 'Confirmé' },
  { id: 2, name: 'Samira Haddad', phone: '0550000002', reason: 'Suivi médical', date: '2026-11-25', time: '09:30', duration: 30, status: 'En attente' },
  { id: 3, name: 'Mohamed Kaci', phone: '0550000003', reason: 'Contrôle', date: '2026-11-25', time: '10:30', duration: 30, status: 'Confirmé' },
  { id: 4, name: 'Nadia Amrani', phone: '0550000004', reason: 'Consultation', date: '2026-11-26', time: '11:00', duration: 45, status: 'Confirmé' },
]

const initialReasons: ReasonItem[] = [
  { id: 1, name: 'Consultation générale' },
  { id: 2, name: 'Première consultation' },
  { id: 3, name: 'Suivi médical' },
  { id: 4, name: 'Contrôle' },
  { id: 5, name: 'Renouvellement d’ordonnance' },
  { id: 6, name: 'Consultation de prévention' },
  { id: 7, name: 'Résultats d’analyses' },
  { id: 8, name: 'Certificat médical' },
  { id: 9, name: 'Autre motif' },
]

const menu = [
  'Tableau de bord',
  'Agenda',
  'Patients',
  'Examens',
  'Paramètres',
  'Messages SMS',
  'Assistant vocal',
  'Sauvegarde',
]

const statusStyles: Record<string, string> = {
  'Confirmé': 'bg-emerald-100 text-emerald-700',
  'En attente': 'bg-amber-100 text-amber-700',
  'Annulé': 'bg-red-100 text-red-700',
  'Absent': 'bg-slate-200 text-slate-700',
}

const pad = (n: number) => String(n).padStart(2, '0')

function dateKey(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
}

function normalizeVoiceText(value: string) {
  let result = ""
  for (const char of value.toLowerCase().normalize("NFD")) {
    const code = char.charCodeAt(0)
    if (code < 768 || code > 879) result += char
  }
  return result.trim()
}
function parseVoiceDetails(value: string) {
  const text = normalizeVoiceText(value)
  const patientIndex = text.indexOf("patient")
  const appointmentIndex = text.indexOf("rendez vous pour ")
  let name = ""
  if (patientIndex >= 0) {
    let rest = text.slice(patientIndex + 7).trim()
    rest = rest.replace(/^(nouveau|nouvelle|un|une)s+/, "")
    const markers = [" telephone", " portable", " numero", " ne le", " nee le", " sexe", " adresse"]
    let end = rest.length
    for (const marker of markers) { const i = rest.indexOf(marker); if (i >= 0 && i < end) end = i }
    name = rest.slice(0, end).replace(/^[ ,:]+|[ ,:]+$/g, "").trim()
  } else if (appointmentIndex >= 0) {
    let rest = text.slice(appointmentIndex + 17).trim()
    const markers = [" telephone", " portable", " numero", " le ", " demain", " aujourd", " motif", " raison"]
    let end = rest.length
    for (const marker of markers) { const i = rest.indexOf(marker); if (i >= 0 && i < end) end = i }
    name = rest.slice(0, end).trim()
  }
  let phone = ""
  for (const marker of ["telephone", "portable", "numero", "tel"]) {
    const i = text.indexOf(marker)
    if (i >= 0) {
      let digits = ""
      for (const char of text.slice(i + marker.length).trimStart()) {
        if (char >= "0" && char <= "9") digits += char
        else if ((char === " " || char === "." || char === "-") && digits.length > 0) continue
        else if (digits.length > 0) break
      }
      if (digits.startsWith("213") && digits.length === 12) digits = "0" + digits.slice(3)
      if (digits.length === 9 && !digits.startsWith("0")) digits = "0" + digits
      if (digits.length === 10 && digits.startsWith("0")) { phone = digits; break }
    }
  }
  let secondaryPhone = ""
  for (const marker of ["deuxieme telephone", "second telephone", "telephone secondaire", "autre numero", "deuxieme numero"]) {
    const i = text.indexOf(marker);
    if (i < 0) continue;
    let digits = "";
    for (const char of text.slice(i + marker.length).trimStart()) {
      if (char >= "0" && char <= "9") digits += char;
      else if ((char === " " || char === "." || char === "-") && digits.length > 0) continue;
      else if (digits.length > 0) break;
    }
    if (digits.startsWith("213") && digits.length === 12) digits = "0" + digits.slice(3);
    if (digits.length === 9 && !digits.startsWith("0")) digits = "0" + digits;
    if (digits.length === 10 && digits.startsWith("0")) { secondaryPhone = digits; break; }
  }
  let birthDate = "";
  const months: Record<string, string> = { janvier:"01", fevrier:"02", mars:"03", avril:"04", mai:"05", juin:"06", juillet:"07", aout:"08", septembre:"09", octobre:"10", novembre:"11", decembre:"12" };
  const words = text.split(" ");
  for (let k = 0; k < words.length; k++) {
    const token = words[k].replace(",", "").replace(";", "").replace(":", "");
    const parts = [];
    let part = "";
    for (const ch of token) {
      if (ch === "/" || ch === "." || ch === "-") { parts.push(part); part = ""; }
      else part += ch;
    }
    parts.push(part);
    if (parts.length === 3 && parts[0].length >= 1 && parts[0].length <= 2 && parts[1].length >= 1 && parts[1].length <= 2 && parts[2].length === 4) {
      const day = Number(parts[0]); const month = Number(parts[1]); const year = Number(parts[2]);
      if (day >= 1 && day <= 31 && month >= 1 && month <= 12) birthDate = year + "-" + String(month).padStart(2, "0") + "-" + String(day).padStart(2, "0");
    }
    const monthName = (words[k + 1] || "").replace(",", "").replace(";", "").replace(":", "").replace(".", "");
    const yearWord = (words[k + 2] || "").replace(",", "").replace(";", "").replace(".", "");
    const dayWord = token;
    if (months[monthName] && dayWord.length <= 2 && dayWord.length >= 1 && yearWord.length === 4 && !isNaN(Number(dayWord)) && !isNaN(Number(yearWord))) {
      const day = Number(dayWord);
      if (day >= 1 && day <= 31) birthDate = yearWord + "-" + months[monthName] + "-" + String(day).padStart(2, "0");
    }
  }
  const gender = text.includes("masculin") || text.includes("homme") ? "Homme" : text.includes("feminin") || text.includes("femme") ? "Femme" : ""
  let address = ""
  const addressIndex = text.indexOf("adresse")
  if (addressIndex >= 0) address = text.slice(addressIndex + 7).replace(/^[ ,:]+/, "").trim()
  const emailMatch = text.match(/[a-z0-9._%+-]+@[a-z0-9.-]+.[a-z]{2,}/i)
  const email = emailMatch ? emailMatch[0] : ""
  return { name, phone, secondaryPhone, birthDate, gender, address, email }
}
function App() {
  const [active, setActive] = useState('Agenda')
  const [dashboardPeriod, setDashboardPeriod] = useState('month')
  const [view, setView] = useState('Semaine')
  const [currentDate, setCurrentDate] = useState(new Date())
   const [appointments, setAppointments] = useState<Appointment[]>([])
  const [patients, setPatients] = useState<Patient[]>([])
  const [exams, setExams] = useState<ExamItem[]>([])
  const [reasons, setReasons] = useState<ReasonItem[]>([])
  const [newReasonName, setNewReasonName] = useState('')
  const [editingReasonId, setEditingReasonId] = useState<number | null>(null)
  const [editingReasonName, setEditingReasonName] = useState('')
  const [newExamName, setNewExamName] = useState('')
  const [patientForm, setPatientForm] = useState<Patient>({ id: 0, name: '', phone: '', secondaryPhone: '', email: '', birthDate: '', gender: '', address: '' })
  const [editingPatientId, setEditingPatientId] = useState<number | null>(null)
  const [showPatientForm, setShowPatientForm] = useState(false)
  const [dbReady, setDbReady] = useState(false)
  const [backupPassword, setBackupPassword] = useState('')
  const [backupFile, setBackupFile] = useState<File | null>(null)
  const [backupMessage, setBackupMessage] = useState('')
  const [search, setSearch] = useState('')
  const [selectedSmsAppointmentId, setSelectedSmsAppointmentId] = useState<number | null>(null)
  const [smsSaveNotice, setSmsSaveNotice] = useState<number | null>(null)
  const [smsMessage, setSmsMessage] = useState('')
  const [selectedEmailAppointmentId, setSelectedEmailAppointmentId] = useState<number | null>(null)
  const [emailSaveNotice, setEmailSaveNotice] = useState<number | null>(null)
  const [emailMessage, setEmailMessage] = useState('')
  const [smsSearch, setSmsSearch] = useState('')
  const [voiceAccessCode, setVoiceAccessCode] = useState('')
  const [voiceRecording, setVoiceRecording] = useState(false)
  const [voiceTranscribing, setVoiceTranscribing] = useState(false)
  const [voiceTranscript, setVoiceTranscript] = useState('')
  const [voiceMessage, setVoiceMessage] = useState('')
  const recorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)

  async function startVoiceRecording() {
    setVoiceMessage('')
    if (!voiceAccessCode.trim()) {
      setVoiceMessage('Saisissez le code d’accès avant de commencer.')
      return
    }
    if (!navigator.onLine) {
      setVoiceMessage('Connexion Internet indisponible. Vous pouvez saisir le rendez-vous manuellement.')
      return
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setVoiceMessage('Cet appareil ne prend pas en charge l’enregistrement audio.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const options = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? { mimeType: 'audio/webm;codecs=opus' } : undefined
      const recorder = new MediaRecorder(stream, options)
      audioChunksRef.current = []
      recorder.ondataavailable = event => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data)
      }
      recorder.onstop = async () => {
        stream.getTracks().forEach(track => track.stop())
        setVoiceRecording(false)
        const audio = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        audioChunksRef.current = []
        if (!audio.size) {
          setVoiceMessage('Aucun son n’a été enregistré. Réessayez.')
          return
        }
        if (audio.size > 4000000) {
          setVoiceMessage('Enregistrement trop volumineux. Faites une dictée plus courte.')
          return
        }
        setVoiceTranscribing(true)
        setVoiceMessage('Envoi et transcription en cours…')
        try {
          const data = new FormData()
          data.append('audio', audio, 'mediagenda-recording.webm')
          const response = await fetch('/.netlify/functions/transcribe', {
            method: 'POST',
            headers: { 'x-mediagenda-access-code': voiceAccessCode },
            body: data,
          })
          const result = await response.json().catch(() => ({}))
          if (!response.ok) throw new Error(result.error || 'La transcription a échoué.')
          setVoiceTranscript(typeof result.text === 'string' ? result.text : '')
          setVoiceMessage(result.text ? 'Transcription terminée. Vérifiez le texte.' : 'Aucun texte reconnu. Réessayez ou saisissez les informations manuellement.')
        } catch (error) {
          setVoiceMessage(error instanceof Error ? error.message : 'Erreur de transcription. Réessayez.')
        } finally {
          setVoiceTranscribing(false)
        }
      }
      recorder.onerror = () => {
        stream.getTracks().forEach(track => track.stop())
        setVoiceRecording(false)
        setVoiceMessage('Erreur pendant l’enregistrement. Vérifiez le microphone.')
      }
      recorderRef.current = recorder
      recorder.start()
      setVoiceRecording(true)
      setVoiceMessage('Enregistrement en cours. Dictez les informations nécessaires, puis vérifiez la transcription.')
    } catch (error) {
      setVoiceMessage(error instanceof Error && error.name === 'NotAllowedError' ? 'Accès au microphone refusé. Autorisez le microphone dans le navigateur.' : 'Impossible de démarrer le microphone. Vérifiez son branchement et les autorisations.')
    }
  }

  function fillAppointmentFromVoice() {
    if (!voiceTranscript.trim()) { setVoiceMessage("Dictez ou saisissez d’abord une transcription."); return }
    const details = parseVoiceDetails(voiceTranscript)
    if (!details.name && !details.phone) { setVoiceMessage("Nom ou téléphone non reconnu. Corrigez la transcription ou dictez « rendez-vous pour… téléphone… »."); return }
    const patient = patients.find(item => details.name && normalizeVoiceText(item.name) === normalizeVoiceText(details.name))
    const defaultReason = reasons.find(reason => reason.name === "Consultation générale")?.name || reasons[0]?.name || "Consultation"
    setEditingId(null)
    setReasonChoice(defaultReason)
    setCustomReason("")
    setForm({ ...emptyForm, name: patient?.name || details.name, phone: details.phone || patient?.phone || "", patientId: patient?.id, reason: defaultReason })
    setActive("Agenda")
    setShowForm(true)
    setVoiceMessage(patient ? "Patient existant reconnu. Vérifiez les informations du rendez-vous." : "Formulaire de rendez-vous prérempli. Vérifiez les informations avant enregistrement.")
  }
  function fillPatientFromVoice() {
    if (!voiceTranscript.trim()) { setVoiceMessage("Dictez ou saisissez d’abord une transcription."); return }
    const details = parseVoiceDetails(voiceTranscript)
    if (!details.name && !details.phone) { setVoiceMessage("Nom ou téléphone non reconnu. Vérifiez la transcription."); return }
    setEditingPatientId(null)
    setPatientForm({ id: 0, name: details.name, phone: details.phone, secondaryPhone: details.secondaryPhone, email: details.email, birthDate: details.birthDate, gender: details.gender, address: details.address })
    setActive("Patients")
    setShowPatientForm(true)
    setVoiceMessage("Fiche patient préremplie. Complétez les informations manquantes puis enregistrez.")
  }
  function stopVoiceRecording() {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
  }

  const emptyForm: Omit<Appointment, 'id'> = {
    name: '',
    phone: '',
    reason: 'Consultation',
    date: dateKey(currentDate),
    time: '09:00',
    duration: 30,
    status: 'En attente',
    exams: [],
    smsReminderMode: 'manual',
    smsReminderValue: 24,
    smsReminderUnit: 'hours',
  }

  const [form, setForm] = useState<Omit<Appointment, 'id'>>({ ...emptyForm })
  const [reasonChoice, setReasonChoice] = useState('')
  const [customReason, setCustomReason] = useState('')

  useEffect(() => {
    loadAppointments()
      .then(async (saved) => {
        const savedPatients = await loadPatients()
        setPatients(savedPatients)
        const savedExams = await loadExams()
        setExams(savedExams)
        const savedReasons = await loadReasons()
        if (savedReasons.length > 0) {
          setReasons(savedReasons)
        } else {
          await saveReasons(initialReasons)
          setReasons(initialReasons)
        }
        if (saved.length > 0) {
          setAppointments(saved)
        } else {
          await saveAppointments(initialAppointments)
          setAppointments(initialAppointments)
        }
      })
      .catch((error) => {
        console.error('Erreur de chargement IndexedDB :', error)
        setAppointments(initialAppointments)
      })
      .finally(() => setDbReady(true))
  }, [])

  useEffect(() => {
    if (!dbReady) return
    saveAppointments(appointments).catch((error) => {
      console.error('Erreur de sauvegarde IndexedDB :', error)
    })
  }, [appointments, dbReady])

  useEffect(() => {
    if (!dbReady) return
    savePatients(patients).catch(error => console.error('Erreur de sauvegarde des patients :', error))
  }, [patients, dbReady])

  useEffect(() => {
    if (!dbReady) return
    saveExams(exams).catch(error => console.error('Erreur de sauvegarde des examens :', error))
  }, [exams, dbReady])

  useEffect(() => {
    if (!dbReady) return
    saveReasons(reasons).catch(error => console.error('Erreur de sauvegarde des motifs :', error))
  }, [reasons, dbReady])


  const periodNow = new Date()
  const periodToday = dateKey(periodNow)
  let periodStart = ""
  let periodEnd = ""
  if (dashboardPeriod === "today") { periodStart = periodToday; periodEnd = periodToday }
  if (dashboardPeriod === "week") { periodStart = dateKey(new Date(periodNow.getFullYear(), periodNow.getMonth(), periodNow.getDate() - 6)); periodEnd = periodToday }
  if (dashboardPeriod === "month") { periodStart = periodToday.slice(0, 7) + "-01"; periodEnd = dateKey(new Date(periodNow.getFullYear(), periodNow.getMonth() + 1, 0)) }
  if (dashboardPeriod === "year") { periodStart = periodNow.getFullYear() + "-01-01"; periodEnd = periodNow.getFullYear() + "-12-31" }
  const inDashboardPeriod = (value: string) => (!periodStart || value >= periodStart) && (!periodEnd || value <= periodEnd)
  const dashboardAppointments = appointments.filter(item => inDashboardPeriod(item.date))
  const dashboardNewPatients = patients.filter(patient => patient.createdAt && inDashboardPeriod(patient.createdAt.slice(0, 10))).length
  const dashboardStatusCounts = ["Confirmé", "En attente", "Annulé", "Absent"].map(status => ({ status, count: dashboardAppointments.filter(item => item.status === status).length }))
  const dashboardReasonCounts = Array.from(new Set(dashboardAppointments.map(item => item.reason.trim()).filter(Boolean))).map(reason => ({ reason, count: dashboardAppointments.filter(item => item.reason.trim() === reason).length })).sort((a, b) => b.count - a.count)
  const dashboardGenderCounts = ["Homme", "Femme"].map(gender => ({ gender, count: patients.filter(patient => patient.gender === gender).length }))
  const patientAge = (birthDate: string) => { if (!birthDate) return null; const birth = new Date(birthDate + "T00:00:00"); if (Number.isNaN(birth.getTime())) return null; let age = periodNow.getFullYear() - birth.getFullYear(); if (periodNow.getMonth() < birth.getMonth() || (periodNow.getMonth() === birth.getMonth() && periodNow.getDate() < birth.getDate())) age--; return age >= 0 ? age : null }
  const ageBands = [{ label: "0–14 ans", min: 0, max: 14 }, { label: "15–24 ans", min: 15, max: 24 }, { label: "25–44 ans", min: 25, max: 44 }, { label: "45–64 ans", min: 45, max: 64 }, { label: "65 ans et plus", min: 65, max: 200 }]
  const dashboardAgeCounts = ageBands.map(band => ({ label: band.label, count: patients.filter(patient => { const age = patientAge(patient.birthDate); return age !== null && age >= band.min && age <= band.max }).length }))
  const dashboardAddressCounts = Array.from(new Set(patients.map(patient => patient.address.trim()).filter(Boolean))).map(address => ({ address, count: patients.filter(patient => patient.address.trim() === address).length })).sort((a, b) => b.count - a.count)

  const openNewPatientForm = () => {
    setEditingPatientId(null)
    setPatientForm({ id: 0, name: '', phone: '', secondaryPhone: '', email: '', birthDate: '', gender: '', address: '' })
    setShowPatientForm(true)
  }

  const openEditPatientForm = (patient: Patient) => {
    setEditingPatientId(patient.id)
    setPatientForm({ ...patient })
    setShowPatientForm(true)
  }

  const savePatient = (e: React.FormEvent) => {
    e.preventDefault()
    if (!patientForm.name.trim()) return
    if (editingPatientId !== null) {
      setPatients(old => old.map(patient => patient.id === editingPatientId ? { ...patientForm, id: editingPatientId } : patient))
    } else {
      setPatients(old => [...old, { ...patientForm, id: Date.now(), createdAt: new Date().toISOString() }])
    }
    setShowPatientForm(false)
  }

  const deletePatient = (id: number) => {
    if (window.confirm('Supprimer ce dossier patient ?')) {
      setPatients(old => old.filter(patient => patient.id !== id))
    }
  }

  const addExam = () => {
    const name = newExamName.trim()
    if (!name) return
    if (exams.some(exam => exam.name.toLowerCase() === name.toLowerCase())) {
      window.alert('Cet examen existe déjà dans le catalogue.')
      return
    }
    setExams(old => [...old, { id: Date.now(), name }])
    setNewExamName('')
  }

  const deleteExam = (id: number) => {
    if (window.confirm('Supprimer cet examen du catalogue ? Les rendez-vous déjà enregistrés seront conservés.')) {
      setExams(old => old.filter(exam => exam.id !== id))
    }
  }

  const addReason = () => {
    const name = newReasonName.trim()
    if (!name) return
    if (reasons.some(reason => reason.name.trim().toLocaleLowerCase('fr') === name.toLocaleLowerCase('fr'))) {
      window.alert('Ce motif existe déjà dans le catalogue.')
      return
    }
    setReasons(old => [...old, { id: Date.now(), name }])
    setNewReasonName('')
  }

  const startEditReason = (reason: ReasonItem) => {
    setEditingReasonId(reason.id)
    setEditingReasonName(reason.name)
  }

  const cancelEditReason = () => {
    setEditingReasonId(null)
    setEditingReasonName('')
  }

  const saveReason = (id: number) => {
    const name = editingReasonName.trim()
    if (!name) { window.alert('Le nom du motif est obligatoire.'); return }
    if (reasons.some(reason => reason.id !== id && reason.name.trim().toLocaleLowerCase('fr') === name.toLocaleLowerCase('fr'))) {
      window.alert('Ce motif existe déjà dans le catalogue.')
      return
    }
    setReasons(old => old.map(reason => reason.id === id ? { ...reason, name } : reason))
    cancelEditReason()
  }

  const deleteReason = (id: number) => {
    const reason = reasons.find(item => item.id === id)
    if (!reason) return
    if (!window.confirm('Supprimer « ' + reason.name + ' » du catalogue ? Les rendez-vous déjà enregistrés conserveront leur motif.')) return
    setReasons(old => old.filter(item => item.id !== id))
    if (editingReasonId === id) cancelEditReason()
  }

  const changeDate = (amount: number) => {
    const next = new Date(currentDate)
    if (view === 'Mois') next.setMonth(next.getMonth() + amount)
    else if (view === 'Semaine') next.setDate(next.getDate() + amount * 7)
    else next.setDate(next.getDate() + amount)
    setCurrentDate(next)
  }

  const openNewForm = (date = dateKey(currentDate)) => {
    setEditingId(null)
    const defaultReason = reasons.find(reason => reason.name === 'Consultation générale')?.name || reasons[0]?.name || 'Consultation'
    setReasonChoice(defaultReason)
    setCustomReason('')
    setForm({ ...emptyForm, reason: defaultReason, date })
    setShowForm(true)
  }

  const openEditForm = (appointment: Appointment) => {
    setEditingId(appointment.id)
    const isListed = reasons.some(reason => reason.name === appointment.reason)
    setReasonChoice(isListed ? appointment.reason : '__custom__')
    setCustomReason(isListed ? '' : appointment.reason)
    setForm({ ...appointment })
    setShowForm(true)
  }

  const saveAppointment = (e: React.FormEvent) => {
    e.preventDefault()
    const finalReason = form.reason.trim()
    if (!form.name.trim() || !finalReason || !form.date || !form.time) {
      window.alert('Veuillez renseigner le nom, le motif, la date et l’heure.')
      return
    }

    if (editingId !== null) {
      setAppointments(old => old.map(a =>
        a.id === editingId ? { ...form, reason: finalReason, id: editingId } : a
      ))
    } else {
      setAppointments(old => [...old, { ...form, reason: finalReason, id: Date.now() }])
    }

    setShowForm(false)
  }

  const deleteAppointment = (id: number) => {
    if (window.confirm('Supprimer ce rendez-vous ?')) {
      setAppointments(old => old.filter(a => a.id !== id))
      setShowForm(false)
    }
  }

  const filtered = appointments
    .filter(a =>
      `${a.name} ${a.phone} ${a.reason}`.toLowerCase().includes(search.toLowerCase())
    )
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))

  const startOfWeek = new Date(currentDate)
  startOfWeek.setDate(currentDate.getDate() - ((currentDate.getDay() + 6) % 7))
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(startOfWeek)
    d.setDate(startOfWeek.getDate() + i)
    return d
  })

  const monthStart = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1)
  const monthDays = Array.from(
    { length: Math.ceil((monthStart.getDay() + new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate()) / 7) * 7 },
    (_, i) => {
      const d = new Date(monthStart)
      d.setDate(1 - ((monthStart.getDay() + 6) % 7) + i)
      return d
    }
  )

  const title = view === 'Mois'
    ? new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(currentDate)
    : view === 'Semaine'
      ? `${pad(weekDays[0].getDate())}/${pad(weekDays[0].getMonth() + 1)} – ${pad(weekDays[6].getDate())}/${pad(weekDays[6].getMonth() + 1)}`
      : formatDate(currentDate)

  const visibleAppointments = (date: Date) =>
    filtered.filter(a => a.date === dateKey(date))

  const exportBackup = async () => {
    try {
      if (backupPassword.length < 12) {
        setBackupMessage('Le mot de passe doit contenir au moins 12 caractères.')
        return
      }
      const blob = await createEncryptedBackup({ appointments, patients, exams }, backupPassword)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `mediagenda-backup-${dateKey(new Date())}.json`
      link.click()
      URL.revokeObjectURL(url)
      setBackupMessage('Sauvegarde chiffrée téléchargée.')
    } catch (error) {
      setBackupMessage(error instanceof Error ? error.message : 'Échec de la sauvegarde.')
    }
  }

  const restoreBackup = async () => {
    try {
      if (!backupFile) {
        setBackupMessage('Sélectionnez d’abord un fichier de sauvegarde.')
        return
      }
      if (backupPassword.length < 12) {
        setBackupMessage('Le mot de passe doit contenir au moins 12 caractères.')
        return
      }
      if (!window.confirm('La restauration remplacera les rendez-vous, les patients et le catalogue des examens présents sur cet appareil. Continuer ?')) return
      const restored = await restoreEncryptedBackup(backupFile, backupPassword)
      await saveAppointments(restored.appointments)
      await savePatients(restored.patients)
      await saveExams(restored.exams)
      setAppointments(restored.appointments)
      setPatients(restored.patients)
      setExams(restored.exams)
      setBackupFile(null)
      setBackupPassword('')
      setBackupMessage('Restauration terminée avec succès.')
    } catch (error) {
      setBackupMessage(error instanceof Error ? error.message : 'Échec de la restauration.')
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 md:flex">
      <aside className="w-full border-b border-slate-200 bg-white p-5 md:min-h-screen md:w-64 md:border-b-0 md:border-r">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-2xl font-bold text-white">M</div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">MediAgenda</h1>
            <p className="text-xs text-slate-500">Gestion de cabinet médical</p>
          </div>
        </div>
        <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">Menu principal</p>
        <nav className="flex flex-wrap gap-2 md:flex-col">
          {menu.map(item => (
            <button key={item} onClick={() => setActive(item)}
              className={`shrink-0 rounded-xl px-4 py-3 text-left text-sm font-medium ${active === item ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}>
              {item}
            </button>
          ))}
        </nav>
        <div className="mt-10 hidden rounded-2xl bg-cyan-50 p-4 md:block">
          <p className="font-semibold text-cyan-900">MediAgenda</p>
          <p className="mt-1 text-xs leading-5 text-cyan-800">Votre organisation médicale, simplement.</p>
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-5 md:p-8">
        <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm text-slate-500">Espace professionnel</p>
            <h2 className="mt-1 text-2xl font-bold text-slate-900">{active}</h2>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-sm font-semibold">Docteur</p>
              <p className="text-xs text-slate-500">Médecin</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-cyan-100 font-bold text-cyan-800">D</div>
          </div>
        </header>

        {active === 'Tableau de bord' ? (
          <>
            <style>{ "@media print { body * { visibility: hidden !important; } .dashboard-print-area, .dashboard-print-area * { visibility: visible !important; } .dashboard-print-area { position: absolute; left: 0; top: 0; width: 100%; padding: 20px; } .dashboard-print-controls, .dashboard-print-button { display: none !important; } }" }</style>
            <div className="mb-4 flex justify-end dashboard-print-button">
              <button onClick={() => window.print()} className="rounded-xl bg-cyan-700 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-cyan-800">
                Imprimer les statistiques
              </button>
            </div>
            <div className="space-y-6 dashboard-print-area">
              <div className="mb-6">
                <h1 className="text-2xl font-bold text-slate-900">Rapport statistique – MediAgenda</h1>
                <p className="mt-2 text-sm text-slate-600">Période : {({today: "Aujourd’hui", week: "7 derniers jours", month: "Ce mois", year: "Cette année", all: "Toute la période"})[dashboardPeriod]}</p>
                <p className="text-sm text-slate-500">Date d’impression : {new Date().toLocaleDateString("fr-FR")}</p>
              </div>
            <section className='flex flex-wrap gap-2 dashboard-print-controls'>
              {[{id:'today',label:'Aujourd’hui'},{id:'week',label:'7 derniers jours'},{id:'month',label:'Ce mois'},{id:'year',label:'Cette année'},{id:'all',label:'Toute la période'}].map(period => <button key={period.id} onClick={() => setDashboardPeriod(period.id)} className={'rounded-xl px-4 py-2 text-sm font-medium ' + (dashboardPeriod === period.id ? 'bg-blue-600 text-white' : 'border bg-white text-slate-600')}>{period.label}</button>)}
            </section>
            <section className='grid grid-cols-1 gap-4 sm:grid-cols-3'>
              {[{label:'Rendez-vous',value:dashboardAppointments.length},{label:'Patients enregistrés',value:patients.length},{label:'Nouveaux patients',value:dashboardNewPatients}].map(item => <div key={item.label} className='rounded-2xl border bg-white p-5 shadow-sm'><p className='text-sm text-slate-500'>{item.label}</p><p className='mt-2 text-3xl font-bold text-slate-900'>{item.value}</p></div>)}
            </section>
            <section className='grid grid-cols-1 gap-5 lg:grid-cols-2'>
              <div className='rounded-2xl border bg-white p-5 shadow-sm'><h3 className='mb-5 font-bold'>Statut des rendez-vous</h3><div className='space-y-5'>{dashboardStatusCounts.map(item => {const colors = {'Confirmé':'bg-emerald-500','En attente':'bg-amber-500','Annulé':'bg-rose-500','Absent':'bg-slate-500'};const total = Math.max(...dashboardStatusCounts.map(x => x.count),1);return <div key={item.status}><div className='mb-2 flex items-center justify-between text-sm'><span className='font-medium text-slate-700'>{item.status}</span><strong className='text-slate-900'>{item.count}</strong></div><div className='h-3 overflow-hidden rounded-full bg-slate-100'><div className={'h-full rounded-full transition-all '+(colors[item.status as keyof typeof colors] || 'bg-slate-500')} style={{width:(item.count/total*100)+'%'}} /></div></div>})}</div></div>
              <div className='rounded-2xl border bg-white p-5 shadow-sm'><h3 className='mb-5 font-bold'>Motifs de consultation</h3>{dashboardReasonCounts.length ? <div className='space-y-5'>{dashboardReasonCounts.map(item => {const maxCount=Math.max(...dashboardReasonCounts.map(x=>x.count),1);return <div key={item.reason}><div className='mb-2 flex items-center justify-between gap-3 text-sm'><span className='font-medium text-slate-700'>{item.reason}</span><strong className='shrink-0 text-slate-900'>{item.count}</strong></div><div className='h-3 overflow-hidden rounded-full bg-slate-100'><div className='h-full rounded-full bg-blue-500 transition-all' style={{width:(item.count/maxCount*100)+'%'}} /></div></div>})}</div> : <p className='text-sm text-slate-500'>Aucune consultation sur cette période.</p>}</div>
              <div className='rounded-2xl border bg-white p-5 shadow-sm'><h3 className='mb-5 font-bold'>Répartition par sexe</h3><div className='space-y-5'>{dashboardGenderCounts.map(item => {const total=Math.max(dashboardGenderCounts.reduce((sum,x)=>sum+x.count,0),1);const color=item.gender==='Homme'?'bg-blue-500':'bg-pink-500';return <div key={item.gender}><div className='mb-2 flex items-center justify-between text-sm'><span className='font-medium text-slate-700'>{item.gender}</span><strong>{item.count} ({Math.round(item.count/total*100)}%)</strong></div><div className='h-3 overflow-hidden rounded-full bg-slate-100'><div className={'h-full rounded-full transition-all '+color} style={{width:(item.count/total*100)+'%'}} /></div></div>})}</div></div>
              <div className='rounded-2xl border bg-white p-5 shadow-sm'><h3 className='mb-5 font-bold'>Répartition par âge</h3><div className='space-y-5'>{dashboardAgeCounts.map(item => {const total=Math.max(dashboardAgeCounts.reduce((sum,x)=>sum+x.count,0),1);const percentage=Math.round(item.count/total*100);return <div key={item.label}><div className='mb-2 flex items-center justify-between gap-3 text-sm'><span className='font-medium text-slate-700'>{item.label}</span><strong className='shrink-0'>{item.count} ({percentage}%)</strong></div><div className='h-3 overflow-hidden rounded-full bg-slate-100'><div className='h-full rounded-full bg-cyan-500 transition-all' style={{width:percentage+'%'}} /></div></div>})}</div></div>
              <div className='rounded-2xl border bg-white p-5 shadow-sm lg:col-span-2'><h3 className='mb-5 font-bold'>Répartition par adresse / foyer</h3>{dashboardAddressCounts.length ? <div className='space-y-5'>{dashboardAddressCounts.map(item => {const maxCount=Math.max(...dashboardAddressCounts.map(x=>x.count),1);const percentage=Math.round(item.count/maxCount*100);return <div key={item.address}><div className='mb-2 flex items-center justify-between gap-3 text-sm'><span className='font-medium text-slate-700'>{item.address}</span><strong className='shrink-0'>{item.count} patient(s)</strong></div><div className='h-3 overflow-hidden rounded-full bg-slate-100'><div className='h-full rounded-full bg-indigo-500 transition-all' style={{width:percentage+'%'}} /></div></div>})}</div> : <p className='text-sm text-slate-500'>Aucune adresse renseignée.</p>}</div>
            </section>
            </div>
          </>
        ) : active === 'Agenda' ? (
          <>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Planning des rendez-vous</h3>
                <p className="mt-1 text-sm capitalize text-slate-500">{title}</p>
              </div>
              <button onClick={() => openNewForm()}
                className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700">
                + Nouveau rendez-vous
              </button>
            </div>

            <section className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
              <div className="flex items-center gap-2">
                <button onClick={() => changeDate(-1)} className="rounded-lg border px-3 py-2 hover:bg-slate-50">←</button>
                <button onClick={() => setCurrentDate(new Date())} className="rounded-lg border px-3 py-2 text-sm hover:bg-slate-50">Aujourd'hui</button>
                <button onClick={() => changeDate(1)} className="rounded-lg border px-3 py-2 hover:bg-slate-50">→</button>
              </div>
              <div className="flex rounded-xl bg-slate-100 p-1">
                {['Jour', 'Semaine', 'Mois'].map(v => (
                  <button key={v} onClick={() => setView(v)}
                    className={`rounded-lg px-4 py-2 text-sm font-medium ${view === v ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500'}`}>
                    {v}
                  </button>
                ))}
              </div>
            </section>

            <div className="mb-5">
              <input value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Rechercher un patient, téléphone ou motif..."
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" />
            </div>

            <section className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
              {view === 'Mois' ? (
                <div className="p-3 sm:p-5">
                  <div className="grid grid-cols-7 border-b pb-3 text-center text-xs font-semibold text-slate-500 sm:text-sm">
                    {['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map(d => <div key={d}>{d}</div>)}
                  </div>
                  <div className="grid grid-cols-7">
                    {monthDays.map((date, i) => {
                      const dayAppointments = visibleAppointments(date)
                      const inMonth = date.getMonth() === currentDate.getMonth()
                      return (
                        <button key={i} onClick={() => { setCurrentDate(date); setView('Jour') }}
                          className={`min-h-24 border-b border-r p-1 text-left hover:bg-blue-50 sm:min-h-28 sm:p-2 ${!inMonth ? 'bg-slate-50 text-slate-300' : ''}`}>
                          <span className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs ${dateKey(date) === dateKey(new Date()) ? 'bg-blue-600 text-white' : ''}`}>
                            {date.getDate()}
                          </span>
                          {dayAppointments.slice(0, 2).map(a => (
                            <div key={a.id} className="mt-1 truncate rounded bg-blue-100 px-1 py-1 text-[10px] text-blue-800 sm:text-xs">
                              {a.time} {a.name}
                            </div>
                          ))}
                          {dayAppointments.length > 2 && <p className="text-[10px] text-slate-500">+{dayAppointments.length - 2}</p>}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ) : (
                <div>
                  {(view === 'Jour' ? [currentDate] : weekDays).map(date => (
                    <div key={dateKey(date)} className="border-b border-slate-100 last:border-0">
                      <div className="flex items-center justify-between bg-slate-50 px-5 py-3">
                        <p className="text-sm font-semibold capitalize text-slate-700">{formatDate(date)}</p>
                        <button onClick={() => openNewForm(dateKey(date))} className="text-sm font-medium text-blue-600 hover:text-blue-800">+ Ajouter</button>
                      </div>
                      {visibleAppointments(date).length === 0 ? (
                        <p className="px-5 py-5 text-sm text-slate-400">Aucun rendez-vous prévu.</p>
                      ) : (
                        visibleAppointments(date).map(a => (
                          <button key={a.id} onClick={() => openEditForm(a)}
                            className="flex w-full flex-wrap items-center gap-3 border-t border-slate-100 px-5 py-4 text-left hover:bg-blue-50">
                            <span className="w-14 font-semibold text-blue-700">{a.time}</span>
                            <span className="min-w-0 flex-1">
                              <span className="block font-semibold text-slate-800">{a.name}</span>
                              <span className="text-sm text-slate-500">{a.reason} · {a.duration} min</span>
                            </span>
                            <span className={`rounded-full px-3 py-1 text-xs font-medium ${statusStyles[a.status] || 'bg-slate-100 text-slate-600'}`}>{a.status}</span>
                          </button>
                        ))
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            <p className="mt-4 text-xs text-slate-400">{filtered.length} rendez-vous dans la liste · Cliquez sur un rendez-vous pour le modifier.</p>
          </>
        ) : active === 'Patients' ? (
          <section className='space-y-6'>
            <div className='flex items-center justify-between'>
              <div>
                <h2 className='text-2xl font-bold text-slate-900'>Patients</h2>
                <p className='mt-1 text-sm text-slate-500'>{patients.length} patient(s) enregistré(s)</p>
              </div>
              <button onClick={openNewPatientForm} className='rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700'>+ Nouveau patient</button>
            </div>
            {showPatientForm && (
              <form onSubmit={savePatient} className='space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm'>
                <h3 className='text-lg font-bold text-slate-900'>{editingPatientId !== null ? 'Modifier le patient' : 'Nouveau patient'}</h3>
                <div className='grid gap-4 sm:grid-cols-2'>
                  <label className='text-sm font-medium text-slate-700'>Nom complet *
                    <input required value={patientForm.name} onChange={e => setPatientForm(old => ({...old,name:e.target.value}))} className='mt-1 w-full rounded-lg border border-slate-300 p-2.5' />
                  </label>
                  <label className='text-sm font-medium text-slate-700'>Téléphone
                    <input value={patientForm.phone} onChange={e => setPatientForm(old => ({...old,phone:e.target.value}))} className='mt-1 w-full rounded-lg border border-slate-300 p-2.5' />
                  </label>
                  <label className='text-sm font-medium text-slate-700'>Deuxième téléphone (facultatif)
                    <input value={patientForm.secondaryPhone || ''} onChange={e => setPatientForm(old => ({...old,secondaryPhone:e.target.value}))} className='mt-1 w-full rounded-lg border border-slate-300 p-2.5' placeholder='Deuxième numéro' />
                  </label>
                  <label className='text-sm font-medium text-slate-700'>E-mail (facultatif)
                    <input type='email' value={patientForm.email || ''} onChange={e => setPatientForm(old => ({...old,email:e.target.value}))} className='mt-1 w-full rounded-lg border border-slate-300 p-2.5' placeholder='exemple@domaine.com' />
                  </label>
                  <label className='text-sm font-medium text-slate-700'>Date de naissance
                    <input type='date' value={patientForm.birthDate} onChange={e => setPatientForm(old => ({...old,birthDate:e.target.value}))} className='mt-1 w-full rounded-lg border border-slate-300 p-2.5' />
                  </label>
                  <label className='text-sm font-medium text-slate-700'>Sexe
                    <select required value={patientForm.gender} onChange={e => setPatientForm(old => ({...old,gender:e.target.value}))} className='mt-1 w-full rounded-lg border border-slate-300 p-2.5'>
                      <option value=''>Sélectionner le sexe</option>
                      <option value='Homme'>Homme</option>
                      <option value='Femme'>Femme</option>
                    </select>
                  </label>
                  <label className='text-sm font-medium text-slate-700 sm:col-span-2'>Adresse
                    <input value={patientForm.address} onChange={e => setPatientForm(old => ({...old,address:e.target.value}))} className='mt-1 w-full rounded-lg border border-slate-300 p-2.5' />
                  </label>
                </div>
                <div className='flex gap-3'>
                  <button type='submit' className='rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white'>Enregistrer</button>
                  <button type='button' onClick={() => setShowPatientForm(false)} className='rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700'>Annuler</button>
                </div>
              </form>
            )}
            <div className='space-y-3'>
              {patients.length === 0 ? (
                <div className='rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500'>Aucun patient enregistré.</div>
              ) : patients.map(patient => (
                <article key={patient.id} className='flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4'>
                  <div>
                    <h3 className='font-semibold text-slate-900'>{patient.name}</h3>
                    <p className='mt-1 text-sm text-slate-500'>{patient.phone || 'Téléphone non renseigné'}{patient.birthDate ? ' · Né(e) le ' + patient.birthDate : ''}</p>
                    <p className='mt-1 text-sm text-slate-500'>{[patient.gender,patient.address,patient.email].filter(Boolean).join(' · ')}</p>
                  </div>
                  <div className='flex gap-2'>
                    <button onClick={() => openEditPatientForm(patient)} className='rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700'>Modifier</button>
                    <button onClick={() => deletePatient(patient.id)} className='rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600'>Supprimer</button>
                  </div>
                  <div className='mt-3 w-full border-t border-slate-100 pt-3'>
                    <h4 className='mb-2 text-sm font-semibold text-slate-700'>Historique des rendez-vous ({appointments.filter(a => a.patientId === patient.id).length})</h4>
                    {appointments.filter(a => a.patientId === patient.id).length === 0 ? (
                      <p className='text-sm text-slate-400'>Aucun rendez-vous associé à ce patient.</p>
                    ) : (
                      <div className='space-y-2'>
                        {appointments.filter(a => a.patientId === patient.id).sort((a,b) => (b.date + ' ' + b.time).localeCompare(a.date + ' ' + a.time)).map(appointment => (
                          <button type='button' key={appointment.id} onClick={() => openEditForm(appointment)} className='flex w-full flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-left text-sm hover:bg-blue-50'>
                            <span className='font-medium text-slate-700'>{appointment.date} à {appointment.time} · {appointment.reason}</span>
                            <span className='text-slate-500'>{appointment.status}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>
        ) : active === 'Examens' ? (
          <section className="max-w-2xl space-y-5">
            <div>
              <h3 className="text-xl font-semibold text-slate-800">Catalogue des examens</h3>
              <p className="mt-1 text-sm text-slate-500">Ajoutez les examens à proposer lors de la création des rendez-vous.</p>
            </div>
            <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row">
              <input value={newExamName} onChange={event => setNewExamName(event.target.value)} placeholder="Nom du nouvel examen" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2" />
              <button type="button" onClick={addExam} className="rounded-lg bg-blue-600 px-4 py-2 font-medium text-white">Ajouter</button>
            </div>
            <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
              {exams.length === 0 ? <p className="text-sm text-slate-500">Aucun examen dans le catalogue.</p> : exams.map(exam => (
                <div key={exam.id} className="flex items-center justify-between gap-3 border-b border-slate-100 py-2 last:border-0">
                  <span className="text-sm text-slate-700">{exam.name}</span>
                  <button type="button" onClick={() => deleteExam(exam.id)} className="text-sm font-medium text-red-600">Supprimer</button>
                </div>
              ))}
            </div>
          </section>
        ) : active === 'Paramètres' ? (
          <section className='max-w-2xl space-y-5'>
            <div>
              <h3 className='text-xl font-semibold text-slate-800'>Paramètres</h3>
              <p className='mt-1 text-sm text-slate-500'>Gérez les motifs proposés lors de la création des rendez-vous.</p>
            </div>
            <div className='space-y-3 rounded-xl border border-slate-200 bg-white p-4'>
              <h4 className='font-semibold text-slate-800'>Motifs de consultation</h4>
              <div className='flex flex-col gap-3 sm:flex-row'>
                <input value={newReasonName} onChange={event => setNewReasonName(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); addReason() } }} placeholder='Nom du nouveau motif' className='min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2' />
                <button type='button' onClick={addReason} className='rounded-lg bg-blue-600 px-4 py-2 font-medium text-white'>Ajouter</button>
              </div>
              <div className='space-y-2'>
                {reasons.length === 0 ? <p className='py-3 text-sm text-slate-500'>Aucun motif dans le catalogue.</p> : reasons.map(reason => (
                  <div key={reason.id} className='flex flex-col gap-2 border-b border-slate-100 py-3 last:border-0 sm:flex-row sm:items-center'>
                    {editingReasonId === reason.id ? (
                      <>
                        <input value={editingReasonName} onChange={event => setEditingReasonName(event.target.value)} className='min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm' />
                        <div className='flex gap-2'>
                          <button type='button' onClick={() => saveReason(reason.id)} className='rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white'>Enregistrer</button>
                          <button type='button' onClick={cancelEditReason} className='rounded-lg border border-slate-300 px-3 py-2 text-sm'>Annuler</button>
                        </div>
                      </>
                    ) : (
                      <>
                        <span className='min-w-0 flex-1 text-sm text-slate-700'>{reason.name}</span>
                        <div className='flex gap-3'>
                          <button type='button' onClick={() => startEditReason(reason)} className='text-sm font-medium text-blue-600'>Modifier</button>
                          <button type='button' onClick={() => deleteReason(reason.id)} className='text-sm font-medium text-red-600'>Supprimer</button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
        ) : active === 'Messages SMS' ? (
          <section className='space-y-5'>
            <div>
              <h3 className='text-xl font-semibold text-slate-800'>Centre des messages SMS</h3>
              <p className='mt-1 text-sm text-slate-500'>Consultez les rappels associés aux rendez-vous de vos patients.</p>
            </div>
            <div className='rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800'>
              La passerelle SMS n'est pas encore connectée. Aucun message ne sera envoyé depuis cette page pour le moment.
            </div>
            <input value={smsSearch} onChange={event => setSmsSearch(event.target.value)} placeholder="Rechercher un patient ou un numéro..." className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
            {appointments.length === 0 ? <p className='rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-500'>Aucun rendez-vous enregistré.</p> : (
              <div className='space-y-3'>
                {appointments.filter(appointment => (appointment.name + " " + appointment.phone).toLowerCase().includes(smsSearch.trim().toLowerCase())).map(appointment => (
                  <div key={appointment.id} className='rounded-xl border border-slate-200 bg-white p-4 space-y-3'>
                    <div className='flex flex-wrap items-center justify-between gap-2'>
                      <div>
                        <p className='font-semibold text-slate-800'>{appointment.name}</p>
                        <p className='text-sm text-slate-500'>{appointment.phone || 'Aucun numéro renseigné'}</p>
                      </div>
                      <span className='rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700'>{appointment.smsReminderMode === 'automatic' ? 'Rappel automatique' : 'Envoi manuel'}</span>
                    </div>
                    <div className='flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600'>
                      <span>Rendez-vous : {appointment.date} à {appointment.time}</span>
                      <span>Statut : {appointment.status}</span>
                    </div>
                    {appointment.smsReminderMode === 'automatic' ? <p className='text-sm text-slate-600'>Délai choisi : {appointment.smsReminderValue ?? 24} {appointment.smsReminderUnit ?? 'hours'} avant le rendez-vous</p> : <p className='text-sm text-slate-500'>Rappel à envoyer manuellement après connexion de la passerelle.</p>}
                    {appointment.exams && appointment.exams.length > 0 ? <p className='text-sm text-slate-600'>Examens à apporter : {appointment.exams.join(', ')}</p> : null}
                    {appointment.smsDraft ? <p className='text-sm font-medium text-green-700'>SMS : brouillon enregistré</p> : null}
                    <div className='flex flex-wrap gap-2'>
                      {appointment.phone ? <a href={'sms:' + appointment.phone + '?body=' + encodeURIComponent(selectedSmsAppointmentId === appointment.id ? smsMessage : (appointment.smsDraft || ('Bonjour ' + appointment.name + ', nous vous rappelons votre rendez-vous du ' + appointment.date + ' à ' + appointment.time + '.' + (appointment.exams && appointment.exams.length > 0 ? ' Pensez à apporter : ' + appointment.exams.join(', ') + '.' : ''))))} className='rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white'>SMS</a> : null}
                      {patients.find(patient => patient.id === appointment.patientId)?.email ? <a href={'mailto:' + patients.find(patient => patient.id === appointment.patientId)?.email + '?subject=' + encodeURIComponent('Rappel de rendez-vous') + '&body=' + encodeURIComponent(selectedEmailAppointmentId === appointment.id ? emailMessage : (appointment.emailDraft || ('Bonjour ' + appointment.name + ', nous vous rappelons votre rendez-vous prévu le ' + appointment.date + ' à ' + appointment.time + '. Nous vous remercions de votre ponctualité. Cordialement.')))} className='rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white'>E-mail</a> : null}
                      {appointment.phone ? <a href={'tel:' + appointment.phone} className='rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white'>☎ Appeler</a> : null}
                      {patients.find(patient => patient.id === appointment.patientId)?.secondaryPhone ? <><p className='w-full text-sm text-slate-500'>Deuxième numéro : {patients.find(patient => patient.id === appointment.patientId)?.secondaryPhone}</p><a href={'sms:' + patients.find(patient => patient.id === appointment.patientId)?.secondaryPhone + '?body=' + encodeURIComponent(selectedSmsAppointmentId === appointment.id ? smsMessage : (appointment.smsDraft || ('Bonjour ' + appointment.name + ', nous vous rappelons votre rendez-vous du ' + appointment.date + ' à ' + appointment.time + '.')))} className='rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white'>SMS – 2e numéro</a><a href={'tel:' + patients.find(patient => patient.id === appointment.patientId)?.secondaryPhone} className='rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white'>☎ Appeler – 2e numéro</a></> : null}
                    </div>
                    <button type='button' onClick={() => { setSelectedSmsAppointmentId(appointment.id); setSmsMessage(appointment.smsDraft || ('Bonjour ' + appointment.name + ', nous vous rappelons votre rendez-vous du ' + appointment.date + ' à ' + appointment.time + '.' + (appointment.exams && appointment.exams.length > 0 ? ' Pensez à apporter : ' + appointment.exams.join(', ') + '.' : ''))); }} className='rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white'>{appointment.smsDraft ? 'Modifier le brouillon' : 'Préparer le SMS'}</button>
                    {selectedSmsAppointmentId === appointment.id ? (
                      <div className='space-y-3 rounded-lg border border-blue-200 bg-blue-50 p-4'>
                        <label className='block text-sm font-medium text-slate-700'>Modifier le contenu du SMS</label>
                        <textarea value={smsMessage} onChange={event => setSmsMessage(event.target.value)} rows={4} className='w-full rounded-lg border border-slate-300 bg-white p-3 text-sm' />
                        <p className='text-xs text-slate-600'>Tu peux modifier ce message. L'envoi sera disponible après connexion de la passerelle SMS.</p>
                        <button type='button' onClick={async event => { event.preventDefault(); event.stopPropagation(); const updated = appointments.map(a => a.id === appointment.id ? { ...a, smsDraft: smsMessage } : a); try { await saveAppointments(updated); setAppointments(updated); setSelectedSmsAppointmentId(null); setSmsSaveNotice(appointment.id); setTimeout(() => setSmsSaveNotice(null), 3000); } catch (error) { console.error(error); alert('Erreur lors de l’enregistrement du brouillon.'); } }} className='rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white'>Enregistrer le brouillon</button>
                      </div>
                    ) : null}
                    {smsSaveNotice === appointment.id ? <p className='text-sm font-medium text-green-700'>Brouillon enregistré avec succès !</p> : null}
                    {patients.find(patient => patient.id === appointment.patientId)?.email ? <button type='button' onClick={() => { setSelectedEmailAppointmentId(appointment.id); setEmailMessage(appointment.emailDraft || ('Bonjour ' + appointment.name + ', nous vous rappelons votre rendez-vous prévu le ' + appointment.date + ' à ' + appointment.time + '. Merci de votre ponctualité. Cordialement.')); }} className='rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white'>{appointment.emailDraft ? 'Modifier le brouillon e-mail' : 'Préparer le rappel e-mail'}</button> : null}
                    {selectedEmailAppointmentId === appointment.id ? <div className='space-y-3 rounded-lg border border-indigo-200 bg-indigo-50 p-4'><label className='block text-sm font-medium text-slate-700'>Modifier le contenu de l’e-mail</label><textarea value={emailMessage} onChange={event => setEmailMessage(event.target.value)} rows={4} className='w-full rounded-lg border border-slate-300 bg-white p-3 text-sm' /><button type='button' onClick={async event => { event.preventDefault(); event.stopPropagation(); const updated = appointments.map(a => a.id === appointment.id ? { ...a, emailDraft: emailMessage } : a); try { await saveAppointments(updated); setAppointments(updated); setSelectedEmailAppointmentId(null); setEmailSaveNotice(appointment.id); setTimeout(() => setEmailSaveNotice(null), 3000); } catch (error) { console.error(error); alert('Erreur lors de l’enregistrement du brouillon e-mail.'); } }} className='rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white'>Enregistrer le brouillon e-mail</button></div> : null}
                    {emailSaveNotice === appointment.id ? <p className='text-sm font-medium text-green-700'>Brouillon e-mail enregistré avec succès !</p> : null}
                  </div>
                ))}
              </div>
            )}
          </section>
) : active === 'Assistant vocal' ? (<section className="max-w-2xl space-y-5 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
  <div>
    <h3 className="text-xl font-semibold text-slate-900">Assistant vocal</h3>
    <p className="mt-1 text-sm text-slate-500">Dictez les informations du rendez-vous. Vous pourrez relire et corriger la transcription.</p>
  </div>

  <div>
    <label className="mb-2 block text-sm font-medium text-slate-700">Code d’accès</label>
    <input type="password" autoComplete="off" value={voiceAccessCode} onChange={e => setVoiceAccessCode(e.target.value)} placeholder="Saisissez votre code d’accès" className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" />
  </div>
  <div className="rounded-xl border border-cyan-200 bg-cyan-50 p-4">
    <h4 className="font-semibold text-cyan-900">Guide vocal – Nouveau patient</h4>
    <p className="mt-1 text-sm text-cyan-800">Dictez les informations dans cet ordre, en marquant une courte pause entre chaque élément :</p>
    <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-slate-700">
      <li>Nom et prénom du patient</li>
      <li>Numéro de téléphone principal</li>
      <li>Deuxième numéro de téléphone (facultatif)</li>
      <li>Date de naissance (jour, mois et année)</li>
      <li>Sexe : homme ou femme</li>
      <li>Adresse du patient</li>
    </ol>
    <p className="mt-2 text-xs text-cyan-800">Exemple : « Nouveau patient, nom..., prénom..., téléphone..., date de naissance..., sexe..., adresse... »</p>
  </div>
  <div className="flex flex-wrap gap-3">
    <button type="button" onClick={startVoiceRecording} disabled={voiceRecording || voiceTranscribing} className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-40">Démarrer l’enregistrement</button>
    <button type="button" onClick={stopVoiceRecording} disabled={!voiceRecording} className="rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-40">Arrêter et transcrire</button>
  </div>
  {voiceRecording ? <p className="text-sm font-medium text-red-600">● Enregistrement en cours…</p> : null}
  {voiceTranscribing ? <p className="text-sm text-blue-700">Envoi et transcription en cours…</p> : null}
  {voiceMessage ? <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">{voiceMessage}</p> : null}
  <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
    <h4 className="font-semibold text-blue-900">Guide vocal – Nouveau rendez-vous</h4>
    <p className="mt-1 text-sm text-blue-800">Pour faciliter le préremplissage, dictez les informations dans cet ordre :</p>
    <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-slate-700">
      <li>Nom et prénom du patient</li>
      <li>Numéro de téléphone, si le patient n’est pas déjà enregistré</li>
      <li>Motif du rendez-vous (consultation, contrôle, suivi, etc.)</li>
      <li>Date du rendez-vous (jour, mois et année)</li>
      <li>Heure du rendez-vous</li>
      <li>Durée prévue en minutes</li>
    </ol>
    <p className="mt-2 text-xs text-blue-800">Exemple : « Rendez-vous pour [nom et prénom], téléphone [numéro], motif [motif], le [date] à [heure], durée [30 minutes]. »</p>
  </div>
  <div>
    <label className="mb-2 block text-sm font-medium text-slate-700">Texte transcrit (modifiable)</label>
    <textarea value={voiceTranscript} onChange={e => setVoiceTranscript(e.target.value)} rows={7} placeholder="La transcription apparaîtra ici. Relisez-la et corrigez-la avant de l’utiliser." className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" />
  <div className="flex flex-wrap gap-3">
    <button type="button" onClick={fillAppointmentFromVoice} disabled={!voiceTranscript.trim() || voiceTranscribing} className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">Préremplir un rendez-vous</button>
    <button type="button" onClick={fillPatientFromVoice} disabled={!voiceTranscript.trim() || voiceTranscribing} className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Préremplir une fiche patient</button>
  </div>
  </div>
</section>
) : active === 'Sauvegarde' ? (

            <section className="max-w-2xl rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
              <h3 className="text-lg font-bold text-slate-900">Sauvegarde et restauration</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">Vos rendez-vous et dossiers patients restent stockés sur cet appareil. Créez régulièrement une sauvegarde chiffrée pour pouvoir les récupérer sur un autre appareil.</p>
              <div className="mt-6">
                <label className="mb-2 block text-sm font-medium text-slate-700">Mot de passe de sauvegarde</label>
                <input type="password" autoComplete="new-password" value={backupPassword} onChange={e => setBackupPassword(e.target.value)} placeholder="12 caractères minimum" className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" />
                <p className="mt-1 text-xs text-slate-500">Utilisez un mot de passe fort et conservez-le précieusement. Sans lui, la sauvegarde ne pourra pas être restaurée.</p>
              </div>
              <div className="mt-6 rounded-xl bg-blue-50 p-4">
                <h4 className="font-semibold text-blue-900">Créer une sauvegarde</h4>
                <p className="mt-1 text-sm text-blue-800">Télécharge un fichier contenant vos rendez-vous et dossiers patients, chiffré avec votre mot de passe.</p>
                <button onClick={exportBackup} className="mt-3 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700">Exporter la sauvegarde</button>
              </div>
              <div className="mt-4 rounded-xl bg-slate-50 p-4">
                <h4 className="font-semibold text-slate-900">Restaurer une sauvegarde</h4>
                <p className="mt-1 text-sm text-slate-600">Choisissez un fichier MediAgenda précédemment exporté. La restauration remplacera les rendez-vous et les dossiers patients de cet appareil.</p>
                <input type="file" accept=".json,application/json" onChange={e => setBackupFile(e.target.files?.[0] ?? null)} className="mt-3 block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-white file:px-3 file:py-2 file:font-medium file:text-slate-700" />
                <button onClick={restoreBackup} disabled={!backupFile} className="mt-3 rounded-xl bg-slate-800 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-40">Restaurer les données</button>
              </div>
              {backupMessage && <p role="status" className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{backupMessage}</p>}
              <p className="mt-5 text-xs leading-5 text-slate-500">Important : gardez une copie du fichier sur un support sûr. Le mot de passe n’est pas récupérable par MediAgenda.</p>
            </section>
          ) : (
            <section className="rounded-2xl border border-slate-100 bg-white p-8 shadow-sm">
              <h3 className="text-lg font-semibold">{active}</h3>
              <p className="mt-2 text-sm text-slate-500">Cette rubrique sera développée dans une prochaine étape.</p>
              <button onClick={() => setActive('Agenda')} className="mt-5 rounded-lg bg-blue-600 px-4 py-2 text-sm text-white">Retour à l'agenda</button>
            </section>
        )}
      </main>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-slate-900/40 p-2 sm:p-4">
          <form onSubmit={saveAppointment} className="my-2 sm:my-6 w-full max-w-lg max-h-[calc(100dvh-1rem)] overflow-y-auto rounded-2xl bg-white p-4 sm:p-6 shadow-xl">
            <div className="mb-5 flex items-center justify-between">
              <h3 className="text-xl font-bold text-slate-900">{editingId ? 'Modifier le rendez-vous' : 'Nouveau rendez-vous'}</h3>
              <button type="button" onClick={() => setShowForm(false)} className="text-2xl text-slate-400">×</button>
            </div>
                          <label className="text-sm font-medium sm:col-span-2">Patient enregistré
                <select value={form.patientId ?? ''} onChange={e => { const patient = patients.find(p => p.id === Number(e.target.value)); setForm({ ...form, patientId: patient?.id, name: patient?.name ?? form.name, phone: patient?.phone ?? form.phone }) }} className="mt-1 w-full rounded-lg border bg-white p-3 font-normal">
                  <option value="">Saisie manuelle / Aucun patient</option>
                  {patients.map(patient => <option key={patient.id} value={patient.id}>{patient.name} — {patient.phone || 'Sans téléphone'}</option>)}
                </select>
              </label>
<div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium sm:col-span-2">Nom du patient
                <input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="mt-1 w-full rounded-lg border p-3 font-normal outline-none focus:border-blue-500" placeholder="Nom et prénom" />
              </label>
              <label className="text-sm font-medium">Téléphone
                <input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} className="mt-1 w-full rounded-lg border p-3 font-normal outline-none focus:border-blue-500" placeholder="05..." />
              </label>
              <label className='text-sm font-medium'>Motif
                <select required value={reasonChoice} onChange={e => { const value = e.target.value; setReasonChoice(value); if (value === '__custom__') { setCustomReason(''); setForm(old => ({ ...old, reason: '' })) } else { setCustomReason(''); setForm(old => ({ ...old, reason: value })) } }} className='mt-1 w-full rounded-lg border p-3 font-normal outline-none focus:border-blue-500'>
                  {reasons.map(reason => <option key={reason.id} value={reason.name}>{reason.name}</option>) }
                  <option value='__custom__'>Saisir un autre motif...</option>
                </select>
                {reasonChoice === '__custom__' && <input required value={customReason} onChange={e => { setCustomReason(e.target.value); setForm(old => ({ ...old, reason: e.target.value })) }} placeholder='Précisez le motif du rendez-vous' className='mt-2 w-full rounded-lg border p-3 font-normal outline-none focus:border-blue-500' />}
              </label>
              <label className="text-sm font-medium">Date
                <input required type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} className="mt-1 w-full rounded-lg border p-3 font-normal outline-none focus:border-blue-500" />
              </label>
              <label className="text-sm font-medium">Heure
                <input required type="time" value={form.time} onChange={e => setForm({ ...form, time: e.target.value })} className="mt-1 w-full rounded-lg border p-3 font-normal outline-none focus:border-blue-500" />
              </label>
              <label className="text-sm font-medium">Durée
                <select value={form.duration} onChange={e => setForm({ ...form, duration: Number(e.target.value) })} className="mt-1 w-full rounded-lg border bg-white p-3 font-normal">
                  {[15, 20, 30, 45, 60, 90].map(n => <option key={n} value={n}>{n} minutes</option>)}
                </select>
              </label>
              <label className="text-sm font-medium">Statut
                <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })} className="mt-1 w-full rounded-lg border bg-white p-3 font-normal">
                  {['En attente', 'Confirmé', 'Annulé', 'Absent'].map(s => <option key={s}>{s}</option>)}
                </select>
              </label>
              <div className="sm:col-span-2 rounded-xl border border-slate-200 p-4">
                <p className="mb-3 text-sm font-semibold text-slate-700">Examens à prévoir</p>
                {exams.length === 0 ? <p className="text-sm text-slate-500">Ajoutez d’abord des examens dans le menu Examens.</p> : <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {exams.map(exam => (
                    <label key={exam.id} className="flex items-center gap-2 text-sm font-normal text-slate-700">
                      <input type="checkbox" checked={(form.exams ?? []).includes(exam.name)} onChange={e => setForm(old => ({ ...old, exams: e.target.checked ? [...(old.exams ?? []), exam.name] : (old.exams ?? []).filter(name => name !== exam.name) }))} className="h-4 w-4 rounded border-slate-300 text-blue-600" />
                      {exam.name}
                    </label>
                  ))}
                </div>}
              </div>
              <div className="sm:col-span-2 rounded-xl border border-slate-200 p-4">
                <p className="mb-3 text-sm font-semibold text-slate-700">Rappel SMS</p>
                <label className="mb-3 flex items-center gap-2 text-sm">Mode d’envoi
                  <select value={form.smsReminderMode ?? 'manual'} onChange={e => setForm(old => ({ ...old, smsReminderMode: e.target.value as 'manual' | 'automatic' }))} className="rounded-lg border border-slate-300 p-2">
                    <option value="manual">Manuel</option>
                    <option value="automatic">Automatique</option>
                  </select>
                </label>
                {(form.smsReminderMode ?? 'manual') === 'automatic' && <div className="flex flex-wrap items-center gap-3">
                  <label className="text-sm">Délai avant le rendez-vous</label>
                  <input type="number" min="1" value={form.smsReminderValue ?? 24} onChange={e => setForm(old => ({ ...old, smsReminderValue: Math.max(1, Number(e.target.value)) }))} className="w-24 rounded-lg border border-slate-300 p-2" />
                  <select value={form.smsReminderUnit ?? 'hours'} onChange={e => setForm(old => ({ ...old, smsReminderUnit: e.target.value as 'minutes' | 'hours' | 'days' | 'weeks' | 'months' }))} className="rounded-lg border border-slate-300 p-2">
                    <option value="minutes">Minutes</option>
                    <option value="hours">Heures</option>
                    <option value="days">Jours</option>
                    <option value="weeks">Semaines</option>
                    <option value="months">Mois</option>
                  </select>
                </div>}
              </div>
            </div>
            <div className="mt-6 flex flex-wrap justify-between gap-3">

              {editingId !== null && <button type="button" onClick={() => deleteAppointment(editingId)} className="rounded-lg border border-red-200 px-4 py-3 text-sm font-medium text-red-600 hover:bg-red-50">Supprimer</button>}
              <div className="ml-auto flex gap-2">
                <button type="button" onClick={() => setShowForm(false)} className="rounded-lg border px-4 py-3 text-sm">Annuler</button>
                <button type="submit" className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700">Enregistrer</button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export default App
