// Keep the editable examples identical to the checked-in workflow files.
const fs=require('node:fs')
const entries=['node','python','android'].map(id=>[id,fs.readFileSync('.github/workflows/'+id+'.yml','utf8').replaceAll('\r','')])
fs.writeFileSync('workflows.js','const starters = '+JSON.stringify(Object.fromEntries(entries),null,2)+';\n')
