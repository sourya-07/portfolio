// Bundles the Vercel function (src/vercel.ts) into dist/vercel/: one ESM entry, index.mjs, holding the app and
// every package it needs (express, pg, pino, zod, helmet...), plus split-off chunks loaded only when used (the SMTP
// and json mail transports, which pull in nodemailer). A single file loads much faster on a cold start than
// hundreds of node_modules files, needs no node_modules in the function, and resolves @portfolio/shared from its
// TypeScript source at build time. Uses esbuild, which tsx (a dev dependency of this package) already brings.
// Prints the size of the entry; verify/bundle checks run in scripts/smoke.mjs.
import { rmSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const api = fileURLToPath(new URL("..", import.meta.url));
export const outDir = fileURLToPath(new URL("../dist/vercel", import.meta.url));

rmSync(outDir, { recursive: true, force: true });
const result = await build({
  absWorkingDir: api,
  entryPoints: { index: "src/vercel.ts" },
  outdir: outDir,
  outExtension: { ".js": ".mjs" },
  bundle: true,
  splitting: true,
  format: "esm",
  platform: "node",
  // the oldest Node a Vercel function may run here (vercel-output.mjs asks for nodejs24.x)
  target: "node22",
  minify: true,
  legalComments: "none",
  metafile: true,
  logLevel: "warning",
  // pg's optional native binding is never used (pg falls back to its JavaScript client)
  external: ["pg-native"],
  // CommonJS packages inside an ES module still call require() for Node's own modules
  banner: { js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);" },
});

const entry = Object.entries(result.metafile.outputs).find(([, o]) => o.entryPoint === "src/vercel.ts");
if (!entry) throw new Error("bundle-vercel: no entry output");
const kb = (n) => `${(n / 1024).toFixed(0)} kB`;
const chunks = Object.keys(result.metafile.outputs).filter((f) => f.endsWith(".mjs")).length;
console.info(`bundle-vercel: dist/vercel/index.mjs ${kb(statSync(fileURLToPath(new URL(`../${entry[0]}`, import.meta.url))).size)}, ${chunks} files in all`);
