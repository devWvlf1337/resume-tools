const mammoth = require("mammoth");

const inputPath = process.argv[2];
if (!inputPath) {
  console.error("Usage: node extract_docx_text.js <input.docx>");
  process.exit(1);
}

mammoth
  .extractRawText({ path: inputPath })
  .then((result) => {
    process.stdout.write(result.value);
    for (const message of result.messages) {
      console.error(`[mammoth] ${message.type}: ${message.message}`);
    }
  })
  .catch((err) => {
    console.error(`Failed to extract text from ${inputPath}: ${err.message}`);
    process.exit(1);
  });
