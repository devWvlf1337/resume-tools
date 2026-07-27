// Renders a cover letter written in plain-paragraph Markdown into a clean
// .docx. Does not alter wording — only applies layout/typography.
//
// Expected (flexible) input shape:
//   Full Name
//   contact line (phone | email | location)
//
//   Date
//
//   Recipient name/team
//
//   Dear ...,
//
//   Body paragraph...
//
//   Body paragraph...
//
//   Sincerely,
//   Full Name
//
// i.e. plain paragraphs separated by blank lines; the first block is the
// letterhead (name bold, rest of that block normal).
//
// Usage: node render_cover_letter.js <input.md> <output.docx>

const fs = require("fs");
const { Document, Packer, Paragraph, TextRun } = require("docx");
const { parseInlineRuns, toLines, toBlocks } = require("./md_utils");

const [, , inputPath, outputPath] = process.argv;
if (!inputPath || !outputPath) {
  console.error("Usage: node render_cover_letter.js <input.md> <output.docx>");
  process.exit(1);
}

const raw = fs.readFileSync(inputPath, "utf8");
const lines = toLines(raw);
const blocks = toBlocks(lines);

const children = [];

blocks.forEach((block, blockIdx) => {
  const isHeaderBlock = blockIdx === 0;
  block.forEach((line, lineIdx) => {
    const trimmed = line.trim();
    const isLastLineOfBlock = lineIdx === block.length - 1;
    if (isHeaderBlock && lineIdx === 0) {
      // Name line, bold
      children.push(
        new Paragraph({
          children: [new TextRun({ text: trimmed, bold: true, size: 24 })],
          spacing: { after: isLastLineOfBlock ? 240 : 20 },
        })
      );
    } else {
      children.push(
        new Paragraph({
          children: parseInlineRuns(trimmed, { size: 22 }),
          spacing: { after: isLastLineOfBlock ? 240 : 20 },
        })
      );
    }
  });
});

const doc = new Document({
  sections: [
    {
      properties: {
        page: {
          size: { width: 12240, height: 15840 },
          margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 },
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
