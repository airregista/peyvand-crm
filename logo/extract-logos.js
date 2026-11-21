const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, 'crm.html'), 'utf8');
const lines = html.split('\n');

// Find start of escapeXml and end of VARIANTS
let codeLines = [];
let recording = false;
for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  if (line.includes('function escapeXml(')) {
    recording = true;
  }
  if (recording) {
    codeLines.push(line);
  }
  if (recording && line.trim() === '];' && i > 900) {
    break;
  }
}

let code = codeLines.join('\n');
code = code.replace('const VARIANTS =', 'global.VARIANTS =');

eval(code);

console.log(`Successfully parsed ${global.VARIANTS.length} variants:`);
global.VARIANTS.forEach((v, i) => {
  console.log(`[${i+1}] ${v.filename} (${v.id}): ${v.title}`);
  const outPath = path.join(__dirname, v.filename);
  fs.writeFileSync(outPath, v.svg.trim(), 'utf8');
  console.log(`   Saved -> ${outPath}`);
});
