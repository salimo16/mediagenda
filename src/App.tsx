import { useEffect, useRef, useState } from 'react'
import {
  loadAppointments,
  saveAppointments,
  loadPatients,
  savePatients,
  loadExams,
  saveExams,
  type Appointment,
  type Patient,
  type ExamItem,
} from './services/database'
import { createEncryptedBackup, restoreEncryptedBackup } from './services/backup'

const initialAppointments: Appointment[] = [
  { id: 1, name: 'Ahmed Benali', phone: '0550000001', reason: 'Consultation', date: '2026-11-25', time: '09:00', duration: 30, status: 'Confirmé' },
  { id: 2, name: 'Samira Haddad', phone: '0550000002', reason: 'Suivi médical', date: '2026-11-25', time: '09:30', duration: 30, status: 'En attente' },
  { id: 3, name: 'Mohamed Kaci', phone: '0550000003', reason: 'Contrôle', date: '2026-11-25', time: '10:30', duration: 30, status: 'Confirmé' },
  { id: 4, name: 'Nadia Amrani', phone: '0550000004', reason: 'Consultation', date: '2026-11-26', time: '11:00', duration: 45, status: 'Confirmé' },
]

const menu = [
  'Tableau de bord',
  'Agenda',
  'Patients',
  'Examens',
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

function App() {
  const [active, setActive] = useState('Agenda')
  const [view, setView] = useState('Semaine')
  const [currentDate, setCurrentDate] = useState(new Date())
   const [appointments, setAppointments] = useState<Appointment[]>([])
  const [patients, setPatients] = useState<Patient[]>([])
  const [exams, setExams] = useState<ExamItem[]>([])
  const [newExamName, setNewExamName] = useState('')
  const [patientForm, setPatientForm] = useState<Patient>({ id: 0, name: '', phone: '', birthDate: '', gender: '', address: '' })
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
      setVoiceMessage('Enregistrement en cours. Ne prononcez pas le nom ni le prénom du patient.')
    } catch (error) {
      setVoiceMessage(error instanceof Error && error.name === 'NotAllowedError' ? 'Accès au microphone refusé. Autorisez le microphone dans le navigateur.' : 'Impossible de démarrer le microphone. Vérifiez son branchement et les autorisations.')
    }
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

  useEffect(() => {
    loadAppointments()
      .then(async (saved) => {
        const savedPatients = await loadPatients()
        setPatients(savedPatients)
        const savedExams = await loadExams()
        setExams(savedExams)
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


  const openNewPatientForm = () => {
    setEditingPatientId(null)
    setPatientForm({ id: 0, name: '', phone: '', birthDate: '', gender: '', address: '' })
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
      setPatients(old => [...old, { ...patientForm, id: Date.now() }])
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

  const changeDate = (amount: number) => {
    const next = new Date(currentDate)
    if (view === 'Mois') next.setMonth(next.getMonth() + amount)
    else if (view === 'Semaine') next.setDate(next.getDate() + amount * 7)
    else next.setDate(next.getDate() + amount)
    setCurrentDate(next)
  }

  const openNewForm = (date = dateKey(currentDate)) => {
    setEditingId(null)
    setForm({ ...emptyForm, date })
    setShowForm(true)
  }

  const openEditForm = (appointment: Appointment) => {
    setEditingId(appointment.id)
    setForm({ ...appointment })
    setShowForm(true)
  }

  const saveAppointment = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name.trim() || !form.date || !form.time) return

    if (editingId !== null) {
      setAppointments(old => old.map(a =>
        a.id === editingId ? { ...form, id: editingId } : a
      ))
    } else {
      setAppointments(old => [...old, { ...form, id: Date.now() }])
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

        {active === 'Agenda' ? (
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
                  <label className='text-sm font-medium text-slate-700'>Date de naissance
                    <input type='date' value={patientForm.birthDate} onChange={e => setPatientForm(old => ({...old,birthDate:e.target.value}))} className='mt-1 w-full rounded-lg border border-slate-300 p-2.5' />
                  </label>
                  <label className='text-sm font-medium text-slate-700'>Sexe
                    <select value={patientForm.gender} onChange={e => setPatientForm(old => ({...old,gender:e.target.value}))} className='mt-1 w-full rounded-lg border border-slate-300 p-2.5'>
                      <option value=''>Non renseigné</option>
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
                    <p className='mt-1 text-sm text-slate-500'>{[patient.gender,patient.address].filter(Boolean).join(' · ')}</p>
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
                      {appointment.phone ? <a href={'tel:' + appointment.phone} className='rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white'>☎ Appeler</a> : null}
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
  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
    Confidentialité : ne prononcez jamais le nom, le prénom ou le numéro de téléphone du patient. L’audio est transmis au service de transcription pour être converti en texte. Évitez également toute information que vous ne souhaitez pas transmettre.
  </div>
  <div>
    <label className="mb-2 block text-sm font-medium text-slate-700">Code d’accès</label>
    <input type="password" autoComplete="off" value={voiceAccessCode} onChange={e => setVoiceAccessCode(e.target.value)} placeholder="Saisissez votre code d’accès" className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" />
  </div>
  <div className="flex flex-wrap gap-3">
    <button type="button" onClick={startVoiceRecording} disabled={voiceRecording || voiceTranscribing} className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-40">Démarrer l’enregistrement</button>
    <button type="button" onClick={stopVoiceRecording} disabled={!voiceRecording} className="rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-40">Arrêter et transcrire</button>
  </div>
  {voiceRecording ? <p className="text-sm font-medium text-red-600">● Enregistrement en cours…</p> : null}
  {voiceTranscribing ? <p className="text-sm text-blue-700">Envoi et transcription en cours…</p> : null}
  {voiceMessage ? <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">{voiceMessage}</p> : null}
  <div>
    <label className="mb-2 block text-sm font-medium text-slate-700">Texte transcrit (modifiable)</label>
    <textarea value={voiceTranscript} onChange={e => setVoiceTranscript(e.target.value)} rows={7} placeholder="La transcription apparaîtra ici. Relisez-la et corrigez-la avant de l’utiliser." className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" />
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
              <label className="text-sm font-medium">Motif
                <input value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} className="mt-1 w-full rounded-lg border p-3 font-normal outline-none focus:border-blue-500" />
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
