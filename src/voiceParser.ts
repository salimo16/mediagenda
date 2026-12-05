type VoiceField = "name" | "phone" | "phone2" | "birth" | "address" | "email" | "stop"
type VoiceMarker = { start: number; end: number; field: VoiceField; word: string }

const VOICE_KEYWORDS: Array<[string, VoiceField]> = [
  ["rendez vous pour", "name"],
  ["rendez-vous pour", "name"],
  ["rendez vous", "stop"],
  ["rendez-vous", "stop"],
  ["patient", "name"],
  ["deuxieme telephone", "phone2"],
  ["deuxieme numero", "phone2"],
  ["deuxieme portable", "phone2"],
  ["second telephone", "phone2"],
  ["telephone secondaire", "phone2"],
  ["autre telephone", "phone2"],
  ["autre numero", "phone2"],
  ["telephone", "phone"],
  ["portable", "phone"],
  ["numero", "phone"],
  ["tel", "phone"],
  ["date de naissance", "birth"],
  ["naissance", "birth"],
  ["nee le", "birth"],
  ["ne le", "birth"],
  ["adresse email", "email"],
  ["adresse mail", "email"],
  ["adresse e mail", "email"],
  ["adresse electronique", "email"],
  ["e mail", "email"],
  ["email", "email"],
  ["courriel", "email"],
  ["mail", "email"],
  ["adresse", "address"],
  ["sexe", "stop"],
  ["demain", "stop"],
  ["motif", "stop"],
  ["raison", "stop"],
]

function normalizeForParsing(value: string) {
  let result = ""
  for (const char of value.toLowerCase().normalize("NFD")) {
    const code = char.charCodeAt(0)
    if (code < 768 || code > 879) result += char
  }
  return result
}

function isVoiceLetter(char: string) {
  const code = char.charCodeAt(0)
  return (char >= "a" && char <= "z") || (char >= "0" && char <= "9") || (code >= 1536 && code <= 1791)
}

function isBoundary(text: string, index: number) {
  if (index < 0 || index >= text.length) return true
  return !isVoiceLetter(text[index])
}

function trimEdges(value: string) {
  const bad = " ,:;.-"
  let a = 0
  let b = value.length
  while (a < b && bad.includes(value[a])) a++
  while (b > a && bad.includes(value[b - 1])) b--
  return value.slice(a, b)
}

function findVoiceMarkers(text: string) {
  const found: VoiceMarker[] = []
  for (const [word, field] of VOICE_KEYWORDS) {
    let from = 0
    while (true) {
      const i = text.indexOf(word, from)
      if (i < 0) break
      from = i + word.length
      if (!isBoundary(text, i - 1) || !isBoundary(text, i + word.length)) continue
      found.push({ start: i, end: i + word.length, field, word })
    }
  }
  found.sort((a, b) => (a.start - b.start) || ((b.end - b.start) - (a.end - a.start)))
  const result: VoiceMarker[] = []
  let lastEnd = -1
  for (const marker of found) {
    if (marker.start >= lastEnd) { result.push(marker); lastEnd = marker.end }
  }
  return result
}

function toPhone(segment: string) {
  let digits = ""
  for (const char of segment) {
    if (char >= "0" && char <= "9") digits += char
    else if ((char === " " || char === "." || char === "-") && digits.length > 0) continue
    else if (digits.length > 0) break
  }
  if (digits.startsWith("213") && digits.length === 12) digits = "0" + digits.slice(3)
  if (digits.length === 9 && !digits.startsWith("0")) digits = "0" + digits
  return digits.length === 10 && digits.startsWith("0") ? digits : ""
}

function isDigitsOnly(value: string) {
  if (value.length === 0) return false
  for (const char of value) if (char < "0" || char > "9") return false
  return true
}

function parseBirthDate(text: string) {
  const months: Record<string, string> = { janvier: "01", fevrier: "02", mars: "03", avril: "04", mai: "05", juin: "06", juillet: "07", aout: "08", septembre: "09", octobre: "10", novembre: "11", decembre: "12" }
  let birthDate = ""
  const words = text.split(" ")
  for (let k = 0; k < words.length; k++) {
    const token = trimEdges(words[k])
    const parts: string[] = []
    let part = ""
    for (const ch of token) {
      if (ch === "/" || ch === "." || ch === "-") { parts.push(part); part = "" }
      else part += ch
    }
    parts.push(part)
    if (parts.length === 3 && parts[0].length >= 1 && parts[0].length <= 2 && parts[1].length >= 1 && parts[1].length <= 2 && parts[2].length === 4) {
      const day = Number(parts[0])
      const month = Number(parts[1])
      const year = Number(parts[2])
      if (day >= 1 && day <= 31 && month >= 1 && month <= 12) birthDate = year + "-" + String(month).padStart(2, "0") + "-" + String(day).padStart(2, "0")
    }
    const nextWord = trimEdges(words[k + 1] || "")
    const lastWord = trimEdges(words[k + 2] || "")
    if (isDigitsOnly(token) && token.length <= 2 && isDigitsOnly(nextWord) && nextWord.length <= 2 && isDigitsOnly(lastWord) && lastWord.length === 4) {
      const day = Number(token)
      const month = Number(nextWord)
      if (day >= 1 && day <= 31 && month >= 1 && month <= 12) birthDate = lastWord + "-" + String(month).padStart(2, "0") + "-" + String(day).padStart(2, "0")
    }
    if (months[nextWord] && isDigitsOnly(token) && token.length >= 1 && token.length <= 2 && isDigitsOnly(lastWord) && lastWord.length === 4) {
      const day = Number(token)
      if (day >= 1 && day <= 31) birthDate = lastWord + "-" + months[nextWord] + "-" + String(day).padStart(2, "0")
    }
  }
  return birthDate
}

function emailFromAt(text: string) {
  const at = text.indexOf("@")
  if (at <= 0) return ""
  const ok = (c: string) => (c >= "a" && c <= "z") || (c >= "0" && c <= "9") || c === "." || c === "_" || c === "%" || c === "+" || c === "-"
  let s = at
  while (s > 0 && ok(text[s - 1])) s--
  let e = at + 1
  while (e < text.length && ok(text[e])) e++
  let result = text.slice(s, e)
  while (result.endsWith(".")) result = result.slice(0, -1)
  const domain = result.slice(result.indexOf("@"))
  return s < at && domain.includes(".") ? result : ""
}

function emailFromWords(segment: string) {
  let result = ""
  for (const word of segment.split(" ")) {
    const w = trimEdges(word)
    if (!w || w === "est" || w === "c" || w === "de") continue
    if (w === "arobase") result += "@"
    else if (w === "point") result += "."
    else if (w === "tiret") result += "-"
    else if (w === "underscore") result += "_"
    else result += w.split(".").filter(piece => piece !== "" && piece !== "point").join(".")
  }
  const at = result.indexOf("@")
  return at > 0 && result.slice(at).includes(".") ? result : ""
}

export function parseVoiceDetails(value: string) {
  const source = value.normalize("NFC")
  const text = normalizeForParsing(source)
  const shown = text.length === source.length ? source : text
  let markers = findVoiceMarkers(text)
  const hasPatient = markers.some(m => m.word === "patient")
  markers = markers.filter(m => !(hasPatient && m.field === "name" && m.word.startsWith("rendez")))
  const endOf = (list: VoiceMarker[], k: number) => (k + 1 < list.length ? list[k + 1].start : text.length)
  markers = markers.filter((m, k) => {
    if (m.field !== "phone" && m.field !== "phone2") return true
    return toPhone(text.slice(m.end, endOf(markers, k))) !== ""
  })

  let name = ""
  const nameK = markers.findIndex(m => m.field === "name")
  if (nameK >= 0) {
    const start = markers[nameK].end
    let end = endOf(markers, nameK)
    if (markers[nameK].word.startsWith("rendez")) {
      const cut = text.slice(start, end).indexOf(" le ")
      if (cut >= 0) end = start + cut
    }
    const skip = ["nouveau", "nouvelle", "un", "une", "est", "nom"]
    const words = shown.slice(start, end).split(" ")
    while (words.length > 0 && (words[0] === "" || skip.includes(words[0].toLowerCase()))) words.shift()
    name = trimEdges(words.join(" "))
  }

  let phone = ""
  let secondaryPhone = ""
  markers.forEach((m, k) => {
    const number = toPhone(text.slice(m.end, endOf(markers, k)))
    if (m.field === "phone" && !phone) phone = number
    if (m.field === "phone2" && !secondaryPhone) secondaryPhone = number
  })

  const birthK = markers.findIndex(m => m.field === "birth")
  const birthDate = parseBirthDate(birthK >= 0 ? text.slice(markers[birthK].end, endOf(markers, birthK)) : text)

  const gender = text.includes("masculin") || text.includes("homme") ? "Homme" : text.includes("feminin") || text.includes("femme") ? "Femme" : ""

  let address = ""
  const addressK = markers.findIndex(m => m.field === "address")
  if (addressK >= 0) address = trimEdges(shown.slice(markers[addressK].end, endOf(markers, addressK)))

  let email = emailFromAt(text)
  if (!email) {
    const emailK = markers.findIndex(m => m.field === "email")
    if (emailK >= 0) email = emailFromWords(text.slice(markers[emailK].end, endOf(markers, emailK)))
  }

  return { name, phone, secondaryPhone, birthDate, gender, address, email }
}
