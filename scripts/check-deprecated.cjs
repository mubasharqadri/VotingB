#!/usr/bin/env node
/**
 * Deprecation gate — fails (exit 1) if any source file uses an API whose declaration is
 * tagged @deprecated (TypeScript suggestion diagnostics 6385 / 6386 / 6387). This covers
 * our code's use of Next.js, React, Drizzle, Node typings, DOM typings and every other library.
 *
 * Usage (from the project root):   node scripts/check-deprecated.cjs
 */
const path = require("path");
const fs = require("fs");
const root = process.cwd();
const ts = require(path.join(root, "node_modules", "typescript"));

const cfgPath = ts.findConfigFile(root, ts.sys.fileExists, "tsconfig.json");
if (!cfgPath) throw new Error("tsconfig.json not found — run from the project root");
const cfg = ts.getParsedCommandLineOfConfigFile(cfgPath, {}, {
  ...ts.sys,
  onUnRecoverableConfigFileDiagnostic: (d) => {
    throw new Error(ts.flattenDiagnosticMessageText(d.messageText, "\n"));
  },
});
const files = cfg.fileNames.filter((f) => !f.includes("node_modules") && !f.includes(`${path.sep}.next${path.sep}`));

const host = {
  getScriptFileNames: () => cfg.fileNames,
  getScriptVersion: () => "1",
  getScriptSnapshot: (f) => (fs.existsSync(f) ? ts.ScriptSnapshot.fromString(fs.readFileSync(f, "utf8")) : undefined),
  getCurrentDirectory: () => root,
  getCompilationSettings: () => cfg.options,
  getDefaultLibFileName: (o) => ts.getDefaultLibFilePath(o),
  fileExists: ts.sys.fileExists,
  readFile: ts.sys.readFile,
  readDirectory: ts.sys.readDirectory,
  directoryExists: ts.sys.directoryExists,
  getDirectories: ts.sys.getDirectories,
};
const ls = ts.createLanguageService(host, ts.createDocumentRegistry());

let found = 0;
for (const f of files) {
  for (const d of ls.getSuggestionDiagnostics(f)) {
    if ([6385, 6386, 6387].includes(d.code)) {
      const { line } = ts.getLineAndCharacterOfPosition(d.file, d.start);
      console.log(`${path.relative(root, f)}:${line + 1}  ${ts.flattenDiagnosticMessageText(d.messageText, " ")}`);
      found++;
    }
  }
}
console.log(found ? `\n${found} deprecated usage(s) found` : `Checked ${files.length} files: no deprecated API usage found`);
process.exit(found ? 1 : 0);
