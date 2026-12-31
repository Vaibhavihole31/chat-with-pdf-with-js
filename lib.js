const fs = require("node:fs/promises");
const pdfParse = require("pdf-parse");

const OLLAMA_HOST = (process.env.OLLAMA_HOST || "http://127.0.0.1:11434").replace(/\/+$/, "");
const EMBEDDING_MODEL = process.env.EMBEDDING_MODEL || "embeddinggemma";
const CHAT_MODEL = process.env.CHAT_MODEL || "qwen3:1.7b";

async function readPdf(pdfPath) {
  const buffer = await fs.readFile(pdfPath);
  const pages = [];

  await pdfParse(buffer, {
    pagerender: async (pageData) => {
      const content = await pageData.getTextContent({
        normalizeWhitespace: true,
        disableCombineTextItems: false,
      });
      let previousY;
      const text = content.items
        .map((item) => {
          if (typeof item.str !== "string") return "";
          const currentY = item.transform?.[5];
          const lineBreak = previousY !== undefined && currentY !== previousY ? "\n" : "";
          previousY = currentY;
          return `${lineBreak}${item.str}`;
        })
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      pages.push(text);
      return text;
    },
  });

  return pages
    .map((text, index) => ({ page: index + 1, text }))
    .filter(({ text }) => text.length > 0);
}

function splitIntoChunks(pages, chunkSize = 280, overlap = 50) {
  if (!Number.isInteger(chunkSize) || chunkSize <= 0) {
    throw new Error("chunkSize must be a positive integer.");
  }
  if (!Number.isInteger(overlap) || overlap < 0 || overlap >= chunkSize) {
    throw new Error("overlap must be a non-negative integer smaller than chunkSize.");
  }

  const chunks = [];
  for (const { page, text } of pages) {
    for (let start = 0; start < text.length; start += chunkSize - overlap) {
      chunks.push({ page, text: text.slice(start, start + chunkSize) });
      if (start + chunkSize >= text.length) break;
    }
  }
  return chunks;
}

async function ollamaRequest(endpoint, payload) {
  const response = await fetch(`${OLLAMA_HOST}${endpoint}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(`Ollama request failed (${response.status}): ${result.error || response.statusText}`);
  }
  return result;
}

async function createEmbedding(text) {
  const result = await ollamaRequest("/api/embed", {
    model: EMBEDDING_MODEL,
    input: text,
  });
  const embedding = result.embeddings?.[0];
  if (!Array.isArray(embedding) || embedding.length === 0) {
    throw new Error("Ollama returned no embedding. Check that the embedding model is available.");
  }
  return embedding;
}

function cosineSimilarity(left, right) {
  if (left.length !== right.length) {
    throw new Error("Cannot compare embeddings with different dimensions.");
  }

  let dotProduct = 0;
  let leftNorm = 0;
  let rightNorm = 0;
  for (let index = 0; index < left.length; index += 1) {
    dotProduct += left[index] * right[index];
    leftNorm += left[index] ** 2;
    rightNorm += right[index] ** 2;
  }
  if (leftNorm === 0 || rightNorm === 0) return 0;
  return dotProduct / (Math.sqrt(leftNorm) * Math.sqrt(rightNorm));
}

async function askAi(question, context) {
  const result = await ollamaRequest("/api/chat", {
    model: CHAT_MODEL,
    think: false,
    stream: false,
    options: { temperature: 0 },
    messages: [
      {
        role: "system",
        content:
          "Answer using only the PDF text. Keep it short and cite [Page X]. " +
          "If not found, say 'I could not find that in the PDF.'",
      },
      { role: "user", content: `PDF text:\n${context}\nQuestion: ${question}` },
    ],
  });
  const answer = result.message?.content;
  if (typeof answer !== "string" || answer.length === 0) {
    throw new Error("Ollama returned an empty chat response.");
  }
  return answer;
}

module.exports = {
  askAi,
  cosineSimilarity,
  createEmbedding,
  readPdf,
  splitIntoChunks,
};
