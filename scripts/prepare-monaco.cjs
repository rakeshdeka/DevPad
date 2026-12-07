const { cpSync } = require("node:fs");
const { dirname, join } = require("node:path");

const monaco = dirname(require.resolve("monaco-editor/package.json"));
cpSync(join(monaco, "min", "vs"), join(__dirname, "..", "public", "monaco", "vs"), { recursive: true });
