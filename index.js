const fs = require("node:fs/promises");
const path = require("node:path");
const { createEmbedding, readPdf, splitIntoChunks } = require("./lib");

const INDEX_PATH = path.join(__dirname, "vector_db.json");

async function main() {
  const pdfPath = path.resolve(process.argv[2] || path.join(__dirname, "handbook.pdf"));
  const pages = await readPdf(pdfPath);
  if (pages.length === 0) {
    throw new Error(`No readable text was found in ${pdfPath}.`);
  }

  const chunks = splitIntoChunks(pages);
  const indexedChunks = [];
  for (let index = 0; index < chunks.length; index += 1) {
    const chunk = chunks[index];
    const embedding = await createEmbedding(chunk.text);
    indexedChunks.push({
      id: `chunk_${index}`,
      page: chunk.page,
      text: chunk.text,
      embedding,
    });
    console.log(`Indexed ${index + 1}/${chunks.length}`);
  }

  const temporaryPath = `${INDEX_PATH}.tmp`;
  await fs.writeFile(
    temporaryPath,
    JSON.stringify({ version: 1, collectionName: "pdf_chat", chunks: indexedChunks }),
    "utf8",
  );
  await fs.rename(temporaryPath, INDEX_PATH);
  console.log(`Done! Indexed ${chunks.length} chunks from ${pdfPath}.`);
}

main().catch((error) => {
  console.error(`Indexing failed: ${error.message}`);
  process.exitCode = 1;
});
