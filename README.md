# resume-tools

Agentic skills geared towards helping generate custom/dynamic resume building on the fly.

This repo pairs a redacted, template resume with a set of [Claude Code skills](https://docs.claude.com/en/docs/claude-code) that tailor it to a specific job posting, draft a matching cover letter, and export both as polished `.docx` files — while keeping real personal data (name, contact info, work history) out of anything that gets committed to a public repo.

## How it works

- **`scaffold/resume_base.md`** is the resume template. It contains only Markdown structure and `{{placeholder}}` tokens (`{{name}}`, `{{professional_summary}}`, `{{core_skills}}`, `{{professional_experience}}`, `{{degree}}`, etc.) — no real content, so it's safe to commit and share.
- **`scaffold/private/`** holds the real values behind those placeholders, split across a few JSON files (personal info, professional summary, core skills, professional experience, education). This folder is git-ignored — it never leaves your machine.
- **`applications/`** is where generated, fully de-redacted application packages land, one subfolder per job applied to. Also git-ignored, since these contain real PII.

## Skills

### `job-application-tailor`
Turns a job posting URL into a complete application package. Given a link, it:
1. Fetches and reads the posting for role, company, and key requirements.
2. Copies `scaffold/resume_base.md` into a new `applications/<name>/` folder and fills in the `{{placeholder}}` tokens with real values from `scaffold/private/`.
3. Rewrites just the Professional Summary to speak to the posting — everything else (Core Skills, Professional Experience, Education) is left untouched, so no experience is ever invented.
4. Drafts a matching cover letter.
5. Pauses for your review before doing anything further.
6. On approval, converts both files to `.docx` via the `job-application-docx` skill.

### `job-application-docx`
A Markdown → `.docx` formatter for resumes and cover letters. Converts one file or a whole batch, without changing any wording — only layout and typography. Used as the last step of `job-application-tailor`, but can also be run standalone on any resume/cover-letter-shaped Markdown.

## Getting started (using this for yourself)

1. **Clone/fork this repo** so you have your own copy of the skills and folder structure.
2. **Fill in `scaffold/resume_base.md`** with your resume's structure, using `{{placeholder}}` tokens anywhere personal or identifying content goes (see the existing file for the token set to reuse, or add your own — just keep the matching JSON key in sync).
3. **Fill in `scaffold/private/`** with your real data, one concern per file:
   - `personal_info.json` — name, address, phone, email
   - `professional_summary.json` — your summary paragraph
   - `core_skills.json` — array of `{ category, content }` skill lines
   - `professional_experience.json` — object keyed by company, each with `{ position, company, location, start, end, description[] }`
   - `education.json` — degree, school, location, dates
4. **Double-check `.gitignore`** covers `scaffold/private/` and `applications/` before your first commit — both contain real PII by design.
5. **Install dependencies for the docx converter** (one-time, requires `pnpm`):
   ```bash
   cd .claude/skills/job-application-docx
   pnpm install
   ```
6. **Use the skill.** In Claude Code, from the project root, ask it to build an application for a job posting URL (e.g. "make me an application for this job: `<url>`"). It'll walk through the workflow above and stop for your review before finalizing anything.
