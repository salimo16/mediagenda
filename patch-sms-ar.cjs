const fs = require("fs")
const file = "src/App.tsx"
const content = fs.readFileSync(file, "utf8")
const lines = content.split("\n")

if (content.includes("SMS بالعربية")) {
  console.log("DÉJÀ FAIT : le bouton arabe existe déjà, rien n'a été modifié")
  process.exit(0)
}

const matches = []
lines.forEach((x, i) => {
  if (x.includes("{appointment.phone ? <a href={'sms:' + appointment.phone + '?body='") && x.includes(">SMS</a>")) matches.push(i)
})
if (matches.length !== 1) {
  console.log("ABANDON : repère introuvable ou multiple, rien n'a été modifié", matches.length)
  process.exit(0)
}

const indent = lines[matches[0]].match(/^ */)[0]
const arabicLine = indent + `{appointment.phone ? <a href={'sms:' + appointment.phone + '?body=' + encodeURIComponent(['السيد(ة) : ' + appointment.name, 'نذكّركم بموعدكم الطبي', 'التاريخ : ' + appointment.date, 'الساعة : ' + appointment.time].concat(appointment.exams && appointment.exams.length > 0 ? ['المرجو إحضار :'].concat(appointment.exams) : []).join(String.fromCharCode(10)))} className='rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white'>SMS بالعربية</a> : null}`

lines.splice(matches[0] + 1, 0, arabicLine)
fs.writeFileSync(file, lines.join("\n"))
console.log("OK : le bouton SMS en arabe a été ajouté après la ligne", matches[0] + 1)