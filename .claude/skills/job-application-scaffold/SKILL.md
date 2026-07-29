---
name: job-application-scaffold
description: Imports a standard resume (PDF, DOCX, Markdown, plain text, or pasted text) into the scaffold/ structure that job-application-tailor and job-application-docx consume — extracting identity, summary, skills, experience, and education into scaffold/resume_base.md ({{placeholder}} tokens) and scaffold/private/*.json. Asks the user how to handle anything that doesn't fit the current schema (certifications, projects, multiple degrees, links, publications, etc.) and creates new schema files/sections as needed, updating job-application-tailor's documentation to match. Use whenever the user wants to set up or refresh scaffold/ from a resume — e.g. "take my resume and set it up for tailoring", "import this resume into scaffold", "I have a new/updated resume, rebuild my scaffold data", "bootstrap this project from my resume."
---

# Job Application Scaffold Builder

Turns a standard, one-off resume into the reusable `scaffold/` source-of-truth that `job-application-tailor` copies from and `job-application-docx` formats. This is the *setup* skill — it runs once per person/project (or again whenever their resume changes materially), not per job application.

## Project layout

This skill expects to live at `<project-root>/.claude/skills/job-application-scaffold/`, a sibling of `job-application-tailor` and `job-application-docx`, and it produces exactly what `job-application-tailor`'s "Project layout" section documents:

```
<project-root>/
  scaffold/
    resume_base.md              — template with {{key}} tokens in place of real content
    private/
      personal_info.json        — flat map: name, address, phone, email, ...
      professional_summary.json — flat map: professional_summary
      core_skills.json          — { "core_skills": [{ category, content }, …] }
      professional_experience.json — { "professional_experience": { <company>: {position, company, location, start, end, description[]}, … } }
      education.json            — flat map: degree, school, school_location, education_dates
```

Read `job-application-tailor/SKILL.md` before starting — it's the canonical description of this schema and of exactly how each key gets rendered into Markdown. Treat it as the spec this skill must satisfy, and keep it in sync (see step 6).

## Workflow

1. **Get the source resume.** If the user already attached/named a file, use it. Otherwise ask for a file path, or offer to accept pasted resume text directly in the conversation — both are valid inputs. The source file itself is read-only input, never a working file — see Rules.

2. **Extract raw text**, based on format:
   - `.md` / `.txt` — read directly.
   - `.pdf` — read directly (use the `pages` parameter for anything longer than ~10 pages).
   - `.docx` — cannot be read directly; extract text first:
     ```bash
     cd .claude/skills/job-application-scaffold
     pnpm install   # once per checkout, if scripts/../node_modules isn't already present
     pnpm exec node scripts/extract_docx_text.js "<path-to-resume.docx>"
     ```
     This prints raw text to stdout (any `[mammoth] warning:` lines on stderr are usually about lost formatting, not lost content — skim them but don't treat them as fatal).
   - `.doc`, `.rtf`, `.pages`, a scanned/image-only PDF, or anything else not reliably extractable — don't guess at binary content. Ask the user to re-export as `.docx`, `.pdf`, or `.txt`, or to paste the text directly.
   - Pasted text in the conversation — use as-is, no extraction needed.

3. **Check for an existing scaffold.** If `scaffold/resume_base.md` or any file under `scaffold/private/` already exists, this is a refresh, not a first-time setup — treat it carefully:
   - Tell the user what already exists and ask whether they want to fully replace it, or merge (e.g. "just update the experience section, keep everything else").
   - Before overwriting anything, copy the existing `scaffold/resume_base.md` and `scaffold/private/*.json` aside (e.g. `scaffold/private/.backup-<MMDDYYYY>/`) so prior data isn't lost if the import goes wrong. `scaffold/private/` is already gitignored, so backups placed under it stay out of version control automatically — verify `.gitignore` still covers it before writing anything.

4. **Identify sections** in the extracted text by reading it yourself — headings may be inconsistent or missing (especially after `.docx`/`.pdf` extraction flattens formatting), so use judgment, not a fixed parser. Typical sections: header/contact block, summary or objective, skills, work experience (one block per job: title, company, location, dates, bullets), education (one block per degree), and anything else (certifications, projects, publications, languages, awards, volunteer work, links).

5. **Map recognized sections onto the existing schema**, writing into `scaffold/private/*.json` exactly as `job-application-tailor/SKILL.md` describes:
   - `personal_info.json` — name, address (city/state form, e.g. "Orlando, FL"), phone, email.
   - `professional_summary.json` — the summary/objective paragraph, preserved close to the source wording. If the source resume has no summary section, ask the user whether to leave it blank, have them supply one, or draft one strictly from the experience bullets already present — never invent accomplishments to fill it.
   - `core_skills.json` — render the skills section into the `{ category, content }` array. If the source resume doesn't group skills by category, propose a grouping (e.g. Frontend/Backend/Cloud/Data) built only from skills actually listed, and confirm it with the user before finalizing — categorizing existing true skills is fine, but the grouping is a judgment call worth a sanity check.
   - `professional_experience.json` — one entry per job, keyed by company name, in the existing shape. Keep bullets close to the source's own words (light whitespace/typo cleanup only) — this file is meant to capture what's real, not to tailor it; tailoring is `job-application-tailor`'s job, done per application later.
   - `education.json` — only if the source resume has exactly **one** degree, matching the existing flat schema. If it has more than one, this is a schema mismatch — see step 6, don't silently drop entries or cram two degrees into one field.

6. **Handle anything that doesn't fit**, in one batch:
   - Collect every section or field you couldn't map cleanly in step 5 — extra identity fields (LinkedIn/GitHub/portfolio links, a separate headline vs. job title), multiple education entries, certifications, projects, publications, languages, awards, volunteer work, etc.
   - For each, ask the user how to handle it: fold into an existing field (e.g. append a link to the address line), create a new schema entry, or drop it. Don't guess silently — wrong structure here breaks every future application generated from it.
   - For each new schema entry the user wants, pick the lightest shape that fits and add it under `scaffold/private/`:
     - **Flat scalar** (one string, e.g. a single tagline/portfolio URL) — add the key to the most relevant existing flat JSON file (usually `personal_info.json`), following its existing `{ "key": "value" }` style.
     - **Flat list** (repeated short items with no sub-fields, e.g. Certifications, Languages, Awards) — new file `scaffold/private/<section>.json` shaped `{ "<section>": ["item one", "item two", …] }`, rendered as one `- <item>` bullet per line joined by newlines.
     - **Structured entity list** (repeated multi-field items, e.g. Projects, multiple Education entries) — new file shaped like `professional_experience.json`: an object keyed by a natural identifier (project/school name), each value holding whatever fields that entity needs. Render each entity as its own `###`/`_dates_`/bullets block, the same pattern `professional_experience.json` already uses, joined with a blank line between entries.
   - For every new key or restructured file, update **both**:
     - `scaffold/resume_base.md` — add the corresponding `{{key}}` token in a sensible reading position (skills-adjacent things near Core Skills, experience-adjacent things near Professional Experience, everything else — certifications/projects/publications/languages/awards — as its own `##` section near the end, before or after Education depending on what reads better).
     - `job-application-tailor/SKILL.md` — this is the only place the rendering rule for existing keys is documented (there's no separate rendering code; the agent running that skill just follows the prose). Add the new key to its "Project layout" file listing and add a rendering-rule bullet to its step 5, written in the same style as the existing `core_skills`/`professional_experience` bullets, so a future run of that skill knows how to turn the new JSON into Markdown.
   - If `education.json` needs to become a multi-entry structured list (step 5's mismatch case), treat it exactly like a new structured entity list above — restructure the file, update the `{{education}}` placeholder and section in `resume_base.md`, and update `job-application-tailor/SKILL.md`'s description of `education.json` (currently documented as flat) to match.

7. **Review gate.** Show the user the final `scaffold/resume_base.md` (should read as a normal template with only `{{...}}` tokens where real content goes — no leftover unresolved content, no stray extraction artifacts like page numbers or "Page 1 of 2") and list the `scaffold/private/*.json` files written, by filename and top-level keys only — don't paste raw PII back into the conversation beyond what's needed to confirm structure. Ask for confirmation, or for corrections, before considering the import done.

8. **Stop there.** This skill only populates `scaffold/`. It does not create an application — hand off to `job-application-tailor` for that, once the user is ready to apply to a specific posting.

## Rules
- **Never alter the original resume file.** It is read-only source material — only ever read from it (or, for `.docx`, extract text from a temporary copy) and copy its content out into `scaffold/`. Never edit, rename, move, delete, or write into the source file itself, in any format, at any step.
- Never fabricate resume content. If a section is thin, ambiguous, or missing, ask — don't pad it to look complete.
- Preserve the resume owner's own wording in experience bullets and summary; this skill transcribes and structures, it doesn't rewrite or embellish.
- `scaffold/private/` holds real PII — never print its full raw contents back into conversation beyond what's needed to confirm structure, and never write it anywhere outside `scaffold/` (never into `applications/`, never elsewhere).
- Never overwrite an existing `scaffold/` without the user's explicit go-ahead, and back up what's there first (step 3).
- Any schema change here is only half done if `job-application-tailor/SKILL.md` isn't updated to match — that skill has no way to know about a new key otherwise.
