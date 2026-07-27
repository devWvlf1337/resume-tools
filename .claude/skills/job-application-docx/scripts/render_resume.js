// Renders a resume written in Markdown into a polished, standard-format
// .docx. Does not alter wording — only applies layout/typography.
//
// Expected (flexible) input shape:
//   # Full Name
//   ### Title / Headline              (optional, right after the name)
//   plain contact line                (optional, right after that)
//   ---                                (optional divider)
//   ## Section Heading
//   paragraph or **Label:** text
//   ## Professional Experience
//   ### Job Title — Company, Location
//   _Date range_
//   - bullet
//   - bullet
//   ## Education
//   **Degree** — School
//   _Date range_
//
// Usage: node render_resume.js <input.md> <output.docx>

const fs = require("fs");
const {
  Document,
  Packer,
  Paragraph,
  TextRun,
  AlignmentType,
  BorderStyle,
  LevelFormat,
} = require("docx");
const {
  parseInlineRuns,
  isWholeLineItalic,
  stripItalicMarkers,
  isBulletLine,
  stripBulletMarker,
  isHorizontalRule,
  parseHeading,
  toLines,
} = require("./md_utils");

const [, , inputPath, outputPath] = process.argv;
if (!inputPath || !outputPath) {
  console.error("Usage: node render_resume.js <input.md> <output.docx>");
  process.exit(1);
}

const raw = fs.readFileSync(inputPath, "utf8");
const lines = toLines(raw);

const bulletNumbering = {
  config: [
    {
      reference: "bullet-list",
      levels: [
        {
          level: 0,
          format: LevelFormat.BULLET,
          text: "\u2022",
          alignment: AlignmentType.LEFT,
          style: { paragraph: { indent: { left: 360, hanging: 260 } } },
        },
      ],
    },
  ],
};

const children = [];
let sawName = false;
let sawSubtitleOrContact = 0; // counts header-area plain lines consumed after name

function sectionHeading(text) {
  children.push(
    new Paragraph({
      children: [new TextRun({ text, bold: true, size: 22, color: "2E2E2E" })],
      spacing: { before: 300, after: 120 },
      border: { bottom: { color: "999999", space: 1, style: BorderStyle.SINGLE, size: 6 } },
    })
  );
}

function bulletParagraph(text) {
  children.push(
    new Paragraph({
      children: parseInlineRuns(text, { size: 21 }),
      numbering: { reference: "bullet-list", level: 0 },
      spacing: { after: 100 },
    })
  );
}

function italicDateLine(text) {
  children.push(
    new Paragraph({
      children: [new TextRun({ text, italics: true, size: 20, color: "555555" })],
      spacing: { after: 100 },
    })
  );
}

let i = 0;
// --- Header block: # Name, optional ### subtitle, optional plain contact line ---
while (i < lines.length && lines[i].trim() === "") i++;

const nameHeading = parseHeading(lines[i] || "");
if (nameHeading && nameHeading.level === 1) {
  children.push(
    new Paragraph({
      children: [new TextRun({ text: nameHeading.text, bold: true, size: 36 })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 40 },
    })
  );
  i++;
  sawName = true;
  // consume up to 2 more header lines: an H3 subtitle and/or a plain contact line
  while (sawSubtitleOrContact < 2 && i < lines.length && lines[i].trim() !== "" && !isHorizontalRule(lines[i])) {
    const h = parseHeading(lines[i]);
    if (h) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: h.text, size: 24, color: "444444" })],
          alignment: AlignmentType.CENTER,
          spacing: { after: 80 },
        })
      );
    } else {
      children.push(
        new Paragraph({
          children: parseInlineRuns(lines[i].trim(), { size: 20 }),
          alignment: AlignmentType.CENTER,
          spacing: { after: 100 },
        })
      );
    }
    sawSubtitleOrContact++;
    i++;
  }
}
// skip blank lines / a leading divider after the header
while (i < lines.length && (lines[i].trim() === "" || isHorizontalRule(lines[i]))) i++;

// --- Body: sections, job entries, bullets, paragraphs ---
let lastWasHeading3 = false; // tracks whether the previous non-blank line was a ### job title
for (; i < lines.length; i++) {
  const line = lines[i];
  if (line.trim() === "") continue;
  if (isHorizontalRule(line)) continue;

  const heading = parseHeading(line);
  if (heading) {
    if (heading.level === 2) {
      sectionHeading(heading.text);
      lastWasHeading3 = false;
      continue;
    }
    if (heading.level === 3) {
      // Job/role title line, e.g. "Principal Engineer — Company, Location"
      children.push(
        new Paragraph({
          children: parseInlineRuns(heading.text, { bold: true, size: 22 }),
          spacing: { after: 20 },
        })
      );
      lastWasHeading3 = true;
      continue;
    }
    // Any other heading level: render as bold text, no border
    children.push(
      new Paragraph({
        children: parseInlineRuns(heading.text, { bold: true, size: 21 }),
        spacing: { before: 160, after: 100 },
      })
    );
    continue;
  }

  if (isWholeLineItalic(line)) {
    italicDateLine(stripItalicMarkers(line));
    lastWasHeading3 = false;
    continue;
  }

  if (isBulletLine(line)) {
    bulletParagraph(stripBulletMarker(line));
    lastWasHeading3 = false;
    continue;
  }

  // Plain paragraph line (e.g. degree/school line, summary text)
  children.push(
    new Paragraph({
      children: parseInlineRuns(line.trim(), { size: 21 }),
      spacing: { after: 100 },
    })
  );
  lastWasHeading3 = false;
}

const doc = new Document({
  numbering: bulletNumbering,
  sections: [
    {
      properties: {
        page: {
          size: { width: 12240, height: 15840 },
          margin: { top: 1080, bottom: 1080, left: 1080, right: 1080 },
        },
      },
      children,
    },
  ],
});

Packer.toBuffer(doc).then((buffer) => {
  fs.writeFileSync(outputPath, buffer);
  console.log(`Wrote ${outputPath}`);
});
