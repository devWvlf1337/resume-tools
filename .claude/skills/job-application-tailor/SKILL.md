---
name: job-application-tailor
description: Turns a job posting URL into a complete, ready-to-review job application package — creates a new folder under applications/, copies the base resume from scaffold/, tailors just the Professional Summary to the posting, drafts a matching cover letter, pauses for review, and (on approval) converts both to .docx via the job-application-docx skill. Use whenever given a link to a job posting and asked to put together an application for it (e.g. "make me an application for this job: <url>", "tailor my resume for this posting", "build a cover letter for this role").
---

# Job Application Tailor

Turns a single job posting URL into a full application package: tailored resume, matching cover letter, and (after approval) .docx versions of both.

This skill is portable — it reads identity and content from `scaffold/` rather than hardcoding anyone's name or contact info, so it works unmodified for any project laid out per the "Project layout" section below, on any machine.

## Project layout

This skill expects to live at `<project-root>/.claude/skills/job-application-tailor/`, alongside:

```
<project-root>/
  scaffold/
    resume_base.md                     — the base resume, with sensitive fields as {{placeholder}} tokens
    private/
      personal_info.json               — key → real value for {{name}}, {{address}}, {{phone}}, {{email}}
      professional_summary.json        — key → real value for {{professional_summary}}
      core_skills.json                 — "core_skills": [{ category, content }, …], rendered into {{core_skills}}
      professional_experience.json     — "professional_experience": { <company>: { position, company, location, start, end, description[] }, … }, rendered into {{professional_experience}}
      education.json                   — key → real value for {{degree}}, {{school}}, {{school_location}}, {{education_dates}}
  applications/             — one subfolder per application, created by this skill
  .claude/skills/           — this skill and its sibling job-application-docx
```

`scaffold/` is never edited by this skill (see Rules) — it's read-only source material. `resume_base.md` keeps personal identifiers and content out of its own text via `{{key}}` placeholders (e.g. `{{name}}`, `{{email}}`, `{{address}}`, `{{phone}}`, `{{professional_summary}}`, `{{core_skills}}`, `{{professional_experience}}`, `{{degree}}`, `{{school}}`, `{{school_location}}`, `{{education_dates}}`) so the file is safe to check into a shared or public repo; the JSON files under `scaffold/private/` hold the real values and are what make the file mean something. Everything in `scaffold/private/` contains real PII and resume content — never commit it to a public repo, and never write its contents anywhere other than into copies under `applications/`.

`personal_info.json`, `professional_summary.json`, and `education.json` are flat `{ "key": "real value" }` maps where the value drops straight into `{{key}}`. `core_skills.json` and `professional_experience.json` are structured instead of scalar, and each needs to be rendered into Markdown before it can fill its `{{key}}` — see step 5 for the exact rendering:
- `core_skills.json`'s `"core_skills"` value is an *array* of `{ "category": "...", "content": "..." }` objects, one per skills line.
- `professional_experience.json`'s `"professional_experience"` value is an *object* keyed by company name, each holding `{ position, company, location, start, end, description[] }` — `description` is the ordered list of bullet strings for that job.

All paths below are given relative to `<project-root>`. Since Claude Code's working directory is normally already `<project-root>`, most steps need no `cd` at all. Where a step must run from inside the skill's own directory (the .docx conversion), it says so explicitly and uses absolute paths for its arguments — don't substitute relative paths there, the directory depth is easy to get off-by-one on.

## Workflow

1. **Fetch the posting.** Use WebFetch on the URL to pull out: company name, role title, location/remote status, key responsibilities, required qualifications, and anything distinctive about the team or mission (useful cover-letter color). If the page is JS-rendered and WebFetch returns little usable text, say so and ask the user to paste the job description instead of guessing at content.

2. **Ask what to name the folder.** This is open-ended text (e.g. a company slug like `pga` or `carnival_cruises`), so just ask directly in conversation rather than presenting fixed choices. Create the folder at `applications/<name>/`. If the name collides with an existing folder under `applications/`, flag it and confirm before overwriting anything there.

3. **Locate the base resume.** Find the resume Markdown file in `scaffold/` — identify it by a filename ending in `_base.md`, or (if that's absent) the only resume-shaped `.md` file in that folder (has `##`-style section headings). Don't hardcode a specific filename or date in your reasoning; it can change over time. Its header block will likely contain `{{placeholder}}` tokens instead of real identity — that's expected, don't treat it as broken content. Identity gets resolved in step 5, not here.

4. **Copy the base resume** into the new folder. Use the base filename's stem for the copy, dated with today's date — e.g. if the scaffold file is `resume_base.md`, the copy is `resume_<MMDDYYYY>.md`.

5. **Fill in redacted fields.** Read every `.json` file in `scaffold/private/` (currently `personal_info.json`, `professional_summary.json`, `core_skills.json`, `professional_experience.json`, and `education.json`). `personal_info.json`, `professional_summary.json`, and `education.json` are flat entries — take those as-is. The other two need rendering into Markdown first:
   - `core_skills.json`: for its `"core_skills"` array, build one `- **<category>:** <content>` line per entry in order, joined by newlines. That block becomes the value for the `core_skills` key.
   - `professional_experience.json`: for its `"professional_experience"` object, iterate its entries in key order (each is one job) and render each as:
     ```
     ### <position> — <company>, <location>

     _<start> – <end>_

     - <description[0]>
     - <description[1]>
     …
     ```
     (note the en dash ` – ` between `start` and `end`, matching the base resume's date-line style), then join the rendered jobs with a blank line between each. That block becomes the value for the `professional_experience` key.

   Merge everything (with `core_skills` and `professional_experience` rendered as above) into one key → value map. In the copied resume only, replace every `{{key}}` token with its matching value from that merged map. Never touch the scaffold originals. After substituting, scan the copied file for any remaining `{{...}}` token:
   - If one remains because no file under `scaffold/private/` has a matching key, stop and ask the user for that value rather than guessing or leaving the token in place.
   - If everything resolved, the copy should now read as a normal, fully de-redacted resume — this is also your identity source (name, title, and the `location | phone | email` line) for every step from here on. Do not guess or reuse identity details from a previous conversation; always read them from this freshly substituted copy.

6. **Tailor the Professional Summary only.** In the new copy, rewrite just the `## Professional Summary` paragraph to speak directly to this posting — pull in language and priorities from the job description (e.g. accessibility focus, a specific tech stack, team scope, industry) while staying strictly truthful to experience already documented in Core Skills / Professional Experience below it. Leave every other section (Core Skills, Professional Experience, Education, header/contact block) untouched — identical to the base resume. If other folders already exist under `applications/`, skim the most recent one's resume as a reference for tone and length (one dense paragraph, same voice as the base resume — don't shorten or restructure it); otherwise just match the base resume's own voice.

7. **Draft a cover letter.** Create `cover_letter_<MMDDYYYY>.md` in the same folder. If an existing application under `applications/` has a cover letter, match its structure and tone; otherwise use this structure:
   - Letterhead: the name from the substituted resume's header, then its `location | phone | email` line
   - Date line, spelled out (e.g. "July 27, 2026")
   - Recipient line (e.g. "`<Company>` Hiring Team")
   - `Dear <Recipient>,`
   - Opening paragraph: the role + company, years of experience, a one-line hook connecting background to the role
   - 1-2 body paragraphs: concrete accomplishments pulled from the resume, chosen for relevance to this posting
   - A short bullet list (2-4 items) tying specific background directly to requirements/language from the posting
   - Closing paragraph, then `Sincerely,` and the name from the substituted resume
   Only draw on real experience already present in the resume — no invented accomplishments or skills. If the posting calls for skills/experience genuinely absent from the resume, say so to the user rather than papering over the gap. The cover letter is drafted with real values throughout — it is not a redacted document.

8. **Stop and get approval.** Do not convert to .docx automatically. Point the user to the new resume and cover letter Markdown files and explicitly ask them to review/edit before continuing — this is also a natural point for them to visually confirm no stray `{{...}}` tokens survived substitution. Treat this as a hard stop, not a formality.

9. **Convert to .docx on approval.** Once approved, batch-convert both files using the sibling `job-application-docx` skill. Run from `<project-root>`, using absolute paths so directory depth can't be miscounted:
   ```bash
   cd .claude/skills/job-application-docx
   pnpm exec node scripts/convert.js "<abs-path-to-applications>/<name>" "<abs-path-to-applications>/<name>/<resume>.md" "<abs-path-to-applications>/<name>/<cover_letter>.md"
   ```
   Then spot-check the rendered resume output per that skill's own verification step before handing results back.

## Rules
- Never edit the files in `scaffold/` (including anything under `scaffold/private/`) — only ever write into new/existing folders under `applications/`. The scaffold resume is a template to copy from, not a working file, and is only ever changed when the user explicitly asks to update it.
- Tailoring means emphasis and language, never fabricated experience.
- Identity (name, contact info, base voice) always comes from the scaffold file's current contents, resolved through the JSON files in `scaffold/private/` — never hardcode a specific person's details in this skill file itself, so it stays reusable across machines and users.
- The files under `scaffold/private/` hold real personal data. Only ever read them — never print their raw contents back verbatim in conversation beyond what's needed to fill the copy, and never write them (or copies of them) anywhere outside a resolved `applications/` file.
