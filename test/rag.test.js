const test = require("node:test");
const assert = require("node:assert/strict");
const { cosineSimilarity, splitIntoChunks } = require("../lib");

test("chunking keeps page metadata and the configured overlap", () => {
  const chunks = splitIntoChunks([{ page: 4, text: "abcdefghij" }], 6, 2);

  assert.deepEqual(chunks, [
    { page: 4, text: "abcdef" },
    { page: 4, text: "efghij" },
  ]);
});

test("cosine similarity ranks aligned vectors and rejects incompatible dimensions", () => {
  assert.equal(cosineSimilarity([1, 0], [1, 0]), 1);
  assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);
  assert.throws(() => cosineSimilarity([1], [1, 0]), /different dimensions/);
});
