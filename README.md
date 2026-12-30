# resume-tools

Agentic skills geared towards helping generate custom/dynamic resume building on the fly.

This repo pairs a redacted, template resume with a set of [Claude Code skills](https://docs.claude.com/en/docs/claude-code) that import your existing resume, tailor it to a specific job posting, draft a matching cover letter, and export both as polished `.docx` files — while keeping real personal data (name, contact info, work history) out of anything that gets committed to a public repo.

## How it works

- **`scaffold/resume_base.md`** is the resume template. It contains only Markdown structure and `{{placeholder}}` tokens (`{{name}}`, `{{professional_summary}}`, `{{core_skills}}`, `{{professional_experience}}`, `{{degree}}`, etc.) — no real content, so it's safe to commit and share.
- **`scaffold/private/`** holds the real values behind those placeholders, split across a few JSON files (personal info, professional summary, core skills, professional experience, education). This folder is git-ignored — it never leaves your machine.
- **`applications/`** is where generated, fully de-redacted application packages land, one subfolder per job applied to. Also git-ignored, since these contain real PII.

## Skills

### `job-application-scaffold`
The *setup* skill — run this once (or whenever your resume changes materially), not per application. Give it an existing resume in any common format — PDF, DOCX, Markdown, plain text, or just pasted into the chat — and it:
1. Extracts the raw text (reading it directly for `.md`/`.txt`/`.pdf`, or via a bundled `mammoth`-based script for `.docx`).
2. Identifies the resume's sections — identity/contact, summary, skills, work experience, education, and anything else (certifications, projects, links, etc.).
3. Maps everything it recognizes into `scaffold/resume_base.md` and the JSON files under `scaffold/private/`, in the shapes described below.
4. Asks you, in one batch, how to handle anything that doesn't fit the existing schema — and if you want it kept, creates a new schema entry for it (updating `job-application-tailor`'s docs so it knows how to render the new field too).
5. Backs up any existing scaffold data before overwriting it, and shows you the final result for review before calling it done.

It never modifies your original resume file — that file is read-only input; only copies of its content land in `scaffold/`.

### `job-application-tailor`
Turns a job posting URL into a complete application package. Given a link, it:
1. Fetches and reads the posting for role, company, and key requirements.
2. Copies `scaffold/resume_base.md` into a new `applications/<mon_yyyy>/<DD>/<name>/` folder and fills in the `{{placeholder}}` tokens with real values from `scaffold/private/`.
3. Rewrites just the Professional Summary to speak to the posting — everything else (Core Skills, Professional Experience, Education) is left untouched, so no experience is ever invented.
4. Drafts a matching cover letter.
5. Converts both files to `.docx` right away via the `job-application-docx` skill, then hands all four files over for review.
6. Keeps each `.md` and `.docx` pair in sync: changes you ask for go into both, and if you edit either file by hand, it updates the other to match.

### `job-application-docx`
A Markdown → `.docx` formatter for resumes and cover letters. Converts one file or a whole batch, without changing any wording — only layout and typography. Used as the last step of `job-application-tailor`, but can also be run standalone on any resume/cover-letter-shaped Markdown.

## Getting started (using this for yourself)

1. **Clone/fork this repo** so you have your own copy of the skills and folder structure.
2. **Install dependencies** (one-time, requires [`pnpm`](https://pnpm.io/)) for the two skills that need Node packages:
   ```bash
   cd .claude/skills/job-application-docx && pnpm install
   cd ../job-application-scaffold && pnpm install
   ```
3. **Import your resume.** In Claude Code, from the project root, ask it to set up `scaffold/` from your resume (e.g. "take my resume and set it up for tailoring" — attach or point it at your resume file). This runs the `job-application-scaffold` skill, which populates `scaffold/resume_base.md` and `scaffold/private/*.json` for you and pauses to ask about anything it isn't sure how to categorize.

   Prefer to do it by hand instead? Skip step 3 and fill these in yourself:
   - `scaffold/resume_base.md` — Markdown structure with `{{placeholder}}` tokens anywhere personal or identifying content goes (see the existing file for the token set to reuse, or add your own — just keep the matching JSON key in sync).
   - `scaffold/private/personal_info.json` — name, address, phone, email
   - `scaffold/private/professional_summary.json` — your summary paragraph
   - `scaffold/private/core_skills.json` — array of `{ category, content }` skill lines
   - `scaffold/private/professional_experience.json` — object keyed by company, each with `{ position, company, location, start, end, description[] }`
   - `scaffold/private/education.json` — degree, school, location, dates
4. **Double-check `.gitignore`** covers `scaffold/private/` and `applications/` before your first commit — both contain real PII by design.
5. **Apply to a job.** Ask Claude Code to build an application for a job posting URL (e.g. "make me an application for this job: `<url>`"). This runs `job-application-tailor`, which walks through the workflow above and hands you finished `.md` and `.docx` files to review.
