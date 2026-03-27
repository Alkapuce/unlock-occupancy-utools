import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const packageDir = path.join(rootDir, "package");
const rootPackageJsonPath = path.join(rootDir, "package.json");
const pluginJsonPath = path.join(packageDir, "plugin.json");
const unlockScriptPath = path.join(packageDir, "scripts", "Invoke-Unlock.ps1");

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function sanitizeName(value) {
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9.-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const rootPackageJson = readJson(rootPackageJsonPath);
const pluginJson = readJson(pluginJsonPath);
const version = pluginJson.version;
const artifactBaseName = `${sanitizeName(rootPackageJson.name || pluginJson.pluginName || "utools-plugin")}-v${version}`;

assert(Boolean(version), "package/plugin.json is missing version.");
assert(rootPackageJson.version === version, "Root package.json version does not match package/plugin.json.");
assert(fs.existsSync(unlockScriptPath), "Repository unlock script is missing.");
assert(fs.existsSync(path.join(packageDir, "preload.js")), "package/preload.js is missing.");
assert(fs.existsSync(path.join(packageDir, "logo.png")), "package/logo.png is missing.");
assert(fs.existsSync(path.join(packageDir, "index.html")), "Generated package/index.html is missing. Run `bun run build` first.");
assert(fs.existsSync(path.join(packageDir, "assets", "main.js")), "Generated package/assets/main.js is missing. Run `bun run build` first.");
assert(fs.existsSync(path.join(packageDir, "assets", "main.css")), "Generated package/assets/main.css is missing. Run `bun run build` first.");
assert(
  fs.existsSync(path.join(rootDir, "release", artifactBaseName)),
  "Release directory is missing. Run `bun run release` first."
);
assert(
  fs.existsSync(path.join(rootDir, "release", `${artifactBaseName}.zip`)),
  "Release zip is missing. Run `bun run release` first."
);

console.log("check-project: ok");
