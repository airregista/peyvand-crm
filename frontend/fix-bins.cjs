// Regenerate Linux-compatible .bin shims from each package's bin field, replacing
// Windows shims copied from the host node_modules (offline, no network needed).
const fs = require("fs");
const path = require("path");

const nm = path.join(__dirname, "node_modules");
const binDir = path.join(nm, ".bin");
fs.rmSync(binDir, { recursive: true, force: true });
fs.mkdirSync(binDir, { recursive: true });

function* walk(dir, depth) {
  if (depth > 6) return;
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    if (!e.isDirectory()) continue;
    if (e.name === ".bin") continue;
    const full = path.join(dir, e.name);
    yield full;
    yield* walk(full, depth + 1);
  }
}

function readBinField(pkgPath) {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(pkgPath, "package.json"), "utf8"));
    return pkg.bin || null;
  } catch { return null; }
}

let count = 0;
for (const dir of walk(nm, 0)) {
  const bins = readBinField(dir);
  if (!bins) continue;
  const entries = typeof bins === "string" ? [[path.basename(dir), bins]] : Object.entries(bins);
  for (const [name, rel] of entries) {
    const target = path.join(dir, rel);
    if (!fs.existsSync(target)) continue;
    // POSIX shim: exec node on the JS entry
    const shim = path.join(binDir, name);
    fs.writeFileSync(shim, `#!/bin/sh\nexec node "${target}" "$@"\n`);
    fs.chmodSync(shim, 0o755);
    count++;
  }
}
console.log(`regenerated ${count} bin shims`);
