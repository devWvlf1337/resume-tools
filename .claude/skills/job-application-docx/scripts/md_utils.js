// Shared helpers for turning simple Markdown text into docx-js Paragraph/TextRun
// content without altering the words themselves. Supports:
//   **bold**, *italic*/_italic_, plain text, and mixed inline runs.
// Intentionally does NOT support nested/complex markdown — job application
// markdown (resumes, cover letters) doesn't need it, and keeping this dumb
// keeps content changes from sneaking in.

const { TextRun } = require("docx");

/**
 * Parse a single line of text containing bold (**text**) and italic
 * (*text* or _text_) markers into an array of docx TextRun objects. Plain
 * text (no markers) returns a single TextRun. Extra run options (size,
 * color, etc.) are merged into every run produced.
 */
function parseInlineRuns(line, extraOpts = {}) {
  const runs = [];
  // Tokenize on **bold** and *italic*/_italic_ without consuming markers
  // inside words (e.g. don't treat "well-known_thing" as italic).
  const re = /(\*\*.+?\*\*|\*[^*]+\*|_[^_]+_)/g;
  let lastIndex = 0;
  let match;
  while ((match = re.exec(line)) !== null) {
    if (match.index > lastIndex) {
      const plain = line.slice(lastIndex, match.index);
      if (plain) runs.push(new TextRun({ text: plain, ...extraOpts }));
    }
    const token = match[0];
    if (token.startsWith("**")) {
      runs.push(new TextRun({ text: token.slice(2, -2), bold: true, ...extraOpts }));
    } else {
      runs.push(new TextRun({ text: token.slice(1, -1), italics: true, ...extraOpts }));
    }
    lastIndex = re.lastIndex;
  }
  if (lastIndex < line.length) {
    const plain = line.slice(lastIndex);
    if (plain) runs.push(new TextRun({ text: plain, ...extraOpts }));
  }
  if (runs.length === 0) {
    runs.push(new TextRun({ text: line, ...extraOpts }));
  }
  return runs;
}

/** True if the whole line (trimmed) is a single *italic* or _italic_ span. */
function isWholeLineItalic(line) {
  const t = line.trim();
  return /^\*[^*]+\*$/.test(t) || /^_[^_]+_$/.test(t);
}

function stripItalicMarkers(line) {
  const t = line.trim();
  return t.slice(1, -1);
}

/** True if the line is a markdown bullet ("- " or "* " at start). */
function isBulletLine(line) {
  return /^\s*[-*]\s+/.test(line);
}

function stripBulletMarker(line) {
  return line.replace(/^\s*[-*]\s+/, "");
}

/** True if line is a markdown horizontal rule. */
function isHorizontalRule(line) {
  return /^\s*-{3,}\s*$/.test(line);
}

/** Returns {level, text} for a markdown heading line, or null. */
function parseHeading(line) {
  const m = /^(#{1,6})\s+(.*)$/.exec(line);
  if (!m) return null;
  return { level: m[1].length, text: m[2].trim() };
}

/** Split raw markdown text into an array of non-empty trimmed-right lines,
 *  preserving blank lines (as "") so callers can detect paragraph breaks. */
function toLines(text) {
  return text.replace(/\r\n/g, "\n").split("\n").map((l) => l.replace(/\s+$/, ""));
}

/** Group lines into blocks separated by one-or-more blank lines. Each block
 *  is an array of its (non-blank) lines, in order. */
function toBlocks(lines) {
  const blocks = [];
  let current = [];
  for (const line of lines) {
    if (line.trim() === "") {
      if (current.length) {
        blocks.push(current);
        current = [];
      }
    } else {
      current.push(line);
    }
  }
  if (current.length) blocks.push(current);
  return blocks;
}

module.exports = {
  parseInlineRuns,
  isWholeLineItalic,
  stripItalicMarkers,
  isBulletLine,
  stripBulletMarker,
  isHorizontalRule,
  parseHeading,
  toLines,
  toBlocks,
};
