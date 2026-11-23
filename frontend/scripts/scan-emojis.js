const fs = require("fs");
const path = require("path");

const emojiRegex = /\p{Extended_Pictographic}/u;

function walk(dir) {
  let results = [];
  fs.readdirSync(dir).forEach((file) => {
    const full = path.join(dir, file);
    if (["node_modules", ".next", ".git", "dist", "build", ".specify"].includes(file)) return;
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      results = results.concat(walk(full));
    } else if (/\.(ts|tsx|js|jsx)$/.test(file)) {
      results.push(full);
    }
  });
  return results;
}

const targetDir = path.resolve(__dirname, "../src");
const files = walk(targetDir);
const matches = [];

files.forEach((file) => {
  const content = fs.readFileSync(file, "utf8");
  content.split("\n").forEach((line, idx) => {
    if (emojiRegex.test(line)) {
      matches.push({
        file: path.relative(path.resolve(__dirname, "../.."), file),
        line: idx + 1,
        text: line.trim(),
      });
    }
  });
});

if (matches.length > 0) {
  console.error(`FAILED: Found ${matches.length} emoji occurrences:`);
  matches.forEach((m) => console.error(`  ${m.file}:${m.line} ${m.text}`));
  process.exit(1);
} else {
  console.log(`SUCCESS: Scanned ${files.length} files. Zero emojis found across frontend source code!`);
  process.exit(0);
}
