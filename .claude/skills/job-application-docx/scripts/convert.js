// Batch-converts one or more Markdown files (resumes and/or cover letters)
// into .docx, auto-detecting which renderer each file needs.
//
// Usage:
//   node convert.js <output_dir> <file1.md> [file2.md ...]
//
// Detection heuristic (in order):
//   1. Filename contains "cover" or "resume"/"cv"  -> use that.
//   2. Otherwise, content-based: if the file has any "## " or "### "
//      markdown headings -> resume; else -> cover letter.

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const [, , outDir, ...files] = process.argv;
if (!outDir || files.length === 0) {
  console.error("Usage: node convert.js <output_dir> <file1.md> [file2.md ...]");
  process.exit(1);
}

fs.mkdirSync(outDir, { recursive: true });

function detectType(filePath) {
  const base = path.basename(filePath).toLowerCase();
  if (base.includes("cover")) return "cover_letter";
  if (base.includes("resume") || base.includes("cv")) return "resume";

  const text = fs.readFileSync(filePath, "utf8");
  const hasHeadings = /^#{2,3}\s+/m.test(text);
  return hasHeadings ? "resume" : "cover_letter";
}

const scriptDir = __dirname;
const results = [];

for (const file of files) {
  if (!fs.existsSync(file)) {
    console.error(`Skipping missing file: ${file}`);
    continue;
  }
  const type = detectType(file);
  const script = type === "resume" ? "render_resume.js" : "render_cover_letter.js";
  const outName = path.basename(file, path.extname(file)) + ".docx";
  const outPath = path.join(outDir, outName);

  try {
    execFileSync(process.execPath, [path.join(scriptDir, script), file, outPath], {
      stdio: "inherit",
    });
    results.push({ file, type, outPath, ok: true });
  } catch (err) {
    results.push({ file, type, outPath, ok: false, error: err.message });
  }
}

console.log("\nSummary:");
for (const r of results) {
  console.log(`  [${r.ok ? "ok" : "FAILED"}] ${r.file} -> detected as ${r.type} -> ${r.outPath}`);
}
