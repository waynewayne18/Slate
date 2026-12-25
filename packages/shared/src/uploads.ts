/** What the file picker offers. Other plain text is read too, so the server has the last word. */
export const uploadTypes = [
  ".pdf", ".docx", ".pptx", ".txt", ".md", ".csv", ".tsv", ".tex", ".html", ".json", ".xml", ".yaml", ".yml", ".ipynb",
  ".py", ".java", ".kt", ".c", ".h", ".cpp", ".hpp", ".cc", ".cs", ".js", ".mjs", ".ts", ".jsx", ".tsx", ".go", ".rs", ".rb", ".php", ".swift", ".scala",
  ".hs", ".ml", ".lean", ".r", ".m", ".jl", ".lua", ".pl", ".lisp", ".scm", ".rkt", ".erl", ".sql", ".sh", ".asm", ".s", ".v", ".sv", ".vhd", ".css",
  ".png", ".jpg", ".jpeg", ".webp", ".gif",
];
export const maxUploadBytes = 50 * 1024 * 1024;
