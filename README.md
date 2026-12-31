# PDF Chat in JavaScript

This folder is a standalone JavaScript version of the Python PDF RAG chatbot. It reads a PDF, indexes overlapping text chunks with Ollama embeddings, retrieves the three most similar chunks, and asks the local chat model to answer with page citations. The local JSON index replaces ChromaDB so this folder works in a plain Node.js project without a separate database server.

## Requirements

- Node.js 18 or newer
- Ollama running locally
- Ollama models `embeddinggemma` and `qwen3:1.7b`
- A text-based PDF (scanned/image-only PDFs need OCR first)

## Run

From this folder:

```sh
npm install
ollama pull embeddinggemma
ollama pull qwen3:1.7b
npm run index -- ./handbook.pdf
npm start
```

Put your PDF in this folder as `handbook.pdf`, or pass its path to the indexing command. The generated `vector_db.json` stays in this folder and is ignored by Git.

To point to a different Ollama server or model, set `OLLAMA_HOST`, `EMBEDDING_MODEL`, or `CHAT_MODEL` before running the commands.

Run the focused tests with `npm test`.
