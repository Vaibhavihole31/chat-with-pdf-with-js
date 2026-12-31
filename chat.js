const fs = require("node:fs/promises");
const path = require("node:path");
const readline = require("node:readline/promises");
const { stdin, stdout } = require("node:process");
const { askAi, cosineSimilarity, createEmbedding } = require("./lib");

const INDEX_PATH = path.join(__dirname, "vector_db.json");

async function loadIndex() {
  let data;
  try {
    data = JSON.parse(await fs.readFile(INDEX_PATH, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") {
      throw new Error("No PDF index found. Run `npm run index -- ./handbook.pdf` first.");
    }
    throw error;
  }

  if (!Array.isArray(data.chunks) || data.chunks.length === 0) {
    throw new Error("The PDF index is empty or invalid. Run the indexing command again.");
  }
  return data.chunks;
}

async function findRelevantChunks(chunks, question, topK = 3) {
  const questionEmbedding = await createEmbedding(question);
  return chunks
    .map((chunk, index) => ({
      chunk,
      index,
      score: cosineSimilarity(questionEmbedding, chunk.embedding),
    }))
    .sort((left, right) => right.score - left.score || left.index - right.index)
    .slice(0, Math.min(topK, chunks.length))
    .map(({ chunk }) => chunk);
}

async function main() {
  const chunks = await loadIndex();
  const prompt = readline.createInterface({ input: stdin, output: stdout });

  try {
    stdout.write("\nAsk your PDF (type 'exit' to quit): ");
    for await (const line of prompt) {
      const question = line.trim();
      if (question.toLowerCase() === "exit") break;
      if (!question) {
        stdout.write("Ask your PDF (type 'exit' to quit): ");
        continue;
      }

      const relevantChunks = await findRelevantChunks(chunks, question);
      const context = relevantChunks.map(({ page, text }) => `[Page ${page}] ${text}`).join("\n\n");
      console.log(`\n${await askAi(question, context)}`);
      stdout.write("\nAsk your PDF (type 'exit' to quit): ");
    }
  } finally {
    prompt.close();
  }
}

main().catch((error) => {
  console.error(`Chat failed: ${error.message}`);
  process.exitCode = 1;
});
