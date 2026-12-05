const fs = require("fs")
const file = "src/App.tsx"
const lines = fs.readFileSync(file, "utf8").split("\n")

function findBlock(titleEnd, exampleStart) {
  const t = lines.findIndex(x => x.includes(titleEnd))
  if (t < 1 || !lines[t - 1].includes("rounded-xl border")) return null
  let e = -1
  for (let i = t; i < lines.length; i++) {
    if (lines[i].includes(exampleStart)) { e = i; break }
  }
  if (e < 0 || lines[e + 1].trim() !== "</div>") return null
  return [t - 1, e + 1]
}

const patientBlock = findBlock("Nouveau patient</h4>", "Exemple : ")
const rdvBlock = findBlock("Nouveau rendez-vous</h4>", "Exemple : ")
if (!patientBlock || !rdvBlock) {
  console.log("ABANDON : repères introuvables, rien n'a été modifié", patientBlock, rdvBlock)
  process.exit(0)
}

const newPatient = [
  `  <div className="rounded-xl border border-cyan-200 bg-cyan-50 p-4">`,
  `    <h4 className="font-semibold text-cyan-900">Guide vocal – Nouvelle fiche patient</h4>`,
  `    <p className="mt-1 text-sm text-cyan-800">Appuyez sur « Démarrer l’enregistrement », parlez distinctement, puis dites le mot-clé avant chaque information, avec une courte pause entre chacune :</p>`,
  `    <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-slate-700">`,
  `      <li>« Nouveau patient » puis le nom et le prénom</li>`,
  `      <li>« Téléphone » puis le numéro, sans pause au milieu</li>`,
  `      <li>« Deuxième téléphone » puis le numéro (facultatif)</li>`,
  `      <li>« Né le » puis la date de naissance, par exemple « 12 mars 1985 »</li>`,
  `      <li>« Sexe » puis « masculin » ou « féminin »</li>`,
  `      <li>« Adresse » puis l’adresse du patient</li>`,
  `      <li>« Adresse email » puis l’e-mail (facultatif) : dites « arobase » pour @ et « point » pour le point</li>`,
  `    </ol>`,
  `    <p className="mt-2 text-xs text-cyan-800">Exemple : « Nouveau patient Karim Test, téléphone 0550123456, né le 12 mars 1985, sexe masculin, adresse 12 rue des Lilas Alger, adresse email karim arobase exemple point com. »</p>`,
  `    <p className="mt-2 text-xs text-cyan-800">Avant de cliquer sur « Préremplir une fiche patient », relisez le texte transcrit ci-dessous et corrigez-le si un mot est mal compris. Vérifiez ensuite la fiche avant de l’enregistrer.</p>`,
  `  </div>`,
]

const newRdv = [
  `  <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">`,
  `    <h4 className="font-semibold text-blue-900">Guide vocal – Nouveau rendez-vous</h4>`,
  `    <p className="mt-1 text-sm text-blue-800">Dictez seulement le patient et son téléphone, avec une courte pause entre les deux :</p>`,
  `    <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-slate-700">`,
  `      <li>« Rendez-vous pour » puis le nom et le prénom du patient</li>`,
  `      <li>« Téléphone » puis le numéro (inutile si le patient est déjà enregistré)</li>`,
  `    </ol>`,
  `    <p className="mt-2 text-xs text-blue-800">Exemple : « Rendez-vous pour Karim Test, téléphone 0550123456. »</p>`,
  `    <p className="mt-2 text-xs text-blue-800">Le formulaire s’ouvre avec le nom et le téléphone. Choisissez ensuite à la main le motif, la date, l’heure et la durée, puis enregistrez.</p>`,
  `  </div>`,
]

const blocks = [
  { range: rdvBlock, text: newRdv },
  { range: patientBlock, text: newPatient },
].sort((a, b) => b.range[0] - a.range[0])

for (const b of blocks) lines.splice(b.range[0], b.range[1] - b.range[0] + 1, ...b.text)
fs.writeFileSync(file, lines.join("\n"))
console.log("OK : les deux guides ont été remplacés")