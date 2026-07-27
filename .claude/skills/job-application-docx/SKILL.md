---
name: job-application-docx
description: Converts Markdown resumes and cover letters into polished, standard-format .docx files without changing any wording. Use this whenever the user has a resume or cover letter written in Markdown (or plain text with a similar structure) and wants it as a Word document — including bulk/batch conversion when applying to many jobs at once (e.g. "convert my resume to docx", "turn these cover letters into Word docs", "I have a folder of applications, make them all .docx"). Prefer this skill's scripts over hand-writing a one-off docx-js script for this content type, since it already encodes the resume/cover-letter layout conventions (name header, section headings, job title/date/bullet formatting, letter salutation blocks) and preserves content exactly.
---

# Job Application Markdown → DOCX

Converts resume and cover letter Markdown files into clean `.docx` files, fast, without altering any content — only layout and typography change. Built for applying to many jobs at once: point it at one file or a whole folder.

## When to use this

- User has a `.md` resume or cover letter and wants a Word doc.
- User has several application files (resumes, cover letters, or both — for one job or many) and wants them all converted at once.
- User asks to standardize/format a resume "properly" from Markdown.

Do NOT use this for documents that don't fit the resume/cover-letter shape (e.g. a general report) — use the base `docx` skill and hand-build the layout instead.

## Critical rule: never change the words

This skill is a formatter, not an editor. Do not fix typos, rephrase, reorder bullets, or "improve" wording while running it — even if something looks like an error in the source Markdown. If the user wants content changes, do those as a separate, explicit step before or after conversion, not silently inside it.

## How it works

Two dedicated renderers (shared inline-markdown parsing) plus a batch driver that auto-detects which renderer each file needs:

```
scripts/
  md_utils.js            — shared **bold**/*italic*/bullet/heading parsing (not run directly)
  render_resume.js        — resume layout: centered name header, underlined section
                             headings, bold job-title lines, italic date lines, bullets
  render_cover_letter.js   — letter layout: bold letterhead name, plain paragraph blocks
  convert.js               — batch driver: detects type per file, calls the right renderer
```

## Setup

Dependencies (`docx`) are managed via pnpm. Run once per checkout, from the skill's root directory:

```bash
pnpm install
```

This links `docx` from the global pnpm store into this skill's local `node_modules`, so the render scripts can resolve it via plain Node module resolution — no `pnpm exec` needed at run time.

## Usage

**Single file**, type auto-detected from filename/content:

```bash
pnpm exec node scripts/convert.js <output_dir> path/to/resume.md
pnpm exec node scripts/convert.js <output_dir> path/to/cover_letter.md
```

**Batch** — any mix of resumes and cover letters in one call:

```bash
pnpm exec node scripts/convert.js /mnt/user-data/outputs/converted \
  /mnt/user-data/uploads/*.md
```

Each output file lands in `<output_dir>` with the same basename and a `.docx` extension.

To call a renderer directly (skip auto-detection):

```bash
pnpm exec node scripts/render_resume.js input.md output.docx
pnpm exec node scripts/render_cover_letter.js input.md output.docx
```

## Type detection

`convert.js` decides resume vs. cover letter per file, in order:
1. Filename contains "resume" or "cv" → resume. Filename contains "cover" → cover letter.
2. Otherwise, content-based: any `##` or `###` Markdown heading present → resume; no headings → cover letter (letters are plain paragraphs).

If a file gets misclassified (unusual filename and structure), just call the correct renderer script directly on that one file instead of relying on `convert.js`.

## Expected input shapes

**Resume** — Markdown headings drive the structure:

```markdown
# Full Name
### Title / Headline
City, ST | phone | email

---

## Professional Summary
Paragraph text...

## Core Skills
- **Category:** item, item, item

## Professional Experience
### Job Title — Company, Location
_Month Year – Month Year_
- Achievement bullet
- Achievement bullet

## Education
**Degree** — School
_Month Year – Month Year_
```

**Cover letter** — plain paragraphs separated by blank lines, no headings:

```markdown
Full Name
City, ST | phone | email

Month Day, Year

Recipient / Team Name

Dear ...,

Body paragraph.

Body paragraph.

Sincerely,
Full Name
```

Both renderers tolerate minor structural variation (missing subtitle line, extra blank lines, etc.) — they parse line-by-line rather than requiring an exact template.

## Verify the output

Always spot-check at least one converted file per batch before handing results back, the same way as the base `docx` skill:

```bash
python /mnt/skills/public/docx/scripts/office/soffice.py --headless --convert-to pdf output.docx
pdftoppm -jpeg -r 100 output.pdf page
```

Then view the resulting `page-*.jpg`. For a batch, checking one resume and one cover letter is usually enough — the renderers apply the same logic to every file.

## Notes / limitations

- Handles `**bold**`, `*italic*`/`_italic_`, `- `/`* ` bullets, `#`/`##`/`###` headings, and `---` dividers. No tables, images, or nested lists — job application docs don't need them, and keeping the parser simple keeps content from getting mangled.
- If a resume uses a very different structure (e.g. skills-first, no "Professional Experience" heading), the generic renderer still works — headings become section headings, `###` lines become bold role lines, italic-only lines become date lines, everything else is a paragraph — but check the rendered output since assumptions about ordering (name → subtitle → contact) only apply to the first few lines.
- Output is always US Letter size docx, matching the base `docx` skill's convention.
