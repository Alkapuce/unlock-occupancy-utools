import fs from "node:fs";
import path from "node:path";
import { build } from "esbuild";

const rootDir = process.cwd();
const packageDir = path.join(rootDir, "package");
const outDir = packageDir;
const assetsDir = path.join(outDir, "assets");
const legacyAppDir = path.join(packageDir, "app");

fs.rmSync(assetsDir, { recursive: true, force: true });
fs.rmSync(legacyAppDir, { recursive: true, force: true });
fs.mkdirSync(assetsDir, { recursive: true });

await build({
  entryPoints: [path.join(rootDir, "src", "main.jsx")],
  bundle: true,
  outdir: assetsDir,
  entryNames: "main",
  assetNames: "assets/[name]",
  minify: true,
  format: "esm",
  target: ["chrome114"],
  jsx: "automatic",
  loader: {
    ".css": "css"
  }
});

const html = `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>解除占用</title>
    <link rel="icon" type="image/png" href="./logo.png" />
    <link rel="stylesheet" href="./assets/main.css" />
    <script type="module" src="./assets/main.js"></script>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>
`;

fs.writeFileSync(path.join(packageDir, "index.html"), html, "utf8");
