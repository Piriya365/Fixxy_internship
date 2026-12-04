// Packages the compiled API as a deployable Cloud Functions source folder: dist/functions/{index.js,package.json}.
//
// Why a bundle: Functions installs dependencies with npm from the folder's package.json, which can't resolve the
// pnpm workspace package `@fixxy/shared`. So we bundle ONLY the workspace code (our dist/ JS + @fixxy/shared) into
// index.js and list every other dependency (nest, firebase-admin, ...) in the generated package.json to be installed
// normally. We bundle the tsc output (not the TypeScript) because Nest's DI needs the decorator metadata tsc emits.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { build } from "esbuild";

const root = new URL("../", import.meta.url).pathname;
const pkg = JSON.parse(readFileSync(`${root}package.json`, "utf8")) as { dependencies: Record<string, string> };

const WORKSPACE = ["@fixxy/shared"];
const runtimeDeps = Object.fromEntries(Object.entries(pkg.dependencies).filter(([name]) => !WORKSPACE.includes(name)));
const external = Object.keys(runtimeDeps).flatMap((name) => [name, `${name}/*`]);

const outDir = `${root}dist/functions`;
mkdirSync(outDir, { recursive: true });

await build({
  entryPoints: [`${root}dist/functions.js`],
  outfile: `${outDir}/index.js`,
  bundle: true,
  platform: "node",
  target: "node24",
  format: "cjs",
  external,
  keepNames: true, // Nest uses class names for providers and error messages
  logLevel: "warning",
});

writeFileSync(
  `${outDir}/package.json`,
  JSON.stringify({ name: "fixxy-api-functions", private: true, main: "index.js", engines: { node: "24" }, dependencies: runtimeDeps }, null, 2) + "\n",
);
console.log(`Functions source written to ${outDir}`);
