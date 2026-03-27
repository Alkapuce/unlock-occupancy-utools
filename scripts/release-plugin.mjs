import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const rootDir = process.cwd();
const packageDir = path.join(rootDir, "package");
const releaseDir = path.join(rootDir, "release");
const rootPackageJsonPath = path.join(rootDir, "package.json");
const pluginJsonPath = path.join(packageDir, "plugin.json");

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function sanitizeName(value) {
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9.-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function runNodeScript(scriptName) {
  execFileSync(process.execPath, [path.join(rootDir, "scripts", scriptName)], {
    cwd: rootDir,
    stdio: "inherit"
  });
}

function compressDirectory(sourceDir, destinationZipPath) {
  const pwshPath = "C:\\Program Files\\PowerShell\\7\\pwsh.exe";
  const command = [
    "$ErrorActionPreference = 'Stop'",
    `$source = '${sourceDir.replace(/'/g, "''")}'`,
    `$destination = '${destinationZipPath.replace(/'/g, "''")}'`,
    "if (Test-Path -LiteralPath $destination) { Remove-Item -LiteralPath $destination -Force }",
    "Compress-Archive -Path (Join-Path $source '*') -DestinationPath $destination -Force"
  ].join("; ");

  execFileSync(pwshPath, ["-Command", command], {
    cwd: rootDir,
    stdio: "inherit"
  });
}

function ensurePackageReady() {
  runNodeScript("sync-plugin-assets.mjs");
  runNodeScript("build-app.mjs");
}

function copyPackageToRelease(stagingDir) {
  fs.rmSync(stagingDir, { recursive: true, force: true });
  fs.mkdirSync(releaseDir, { recursive: true });
  fs.cpSync(packageDir, stagingDir, {
    recursive: true,
    force: true
  });
}

function main() {
  const rootPackageJson = readJson(rootPackageJsonPath);
  const pluginJson = readJson(pluginJsonPath);

  if (!pluginJson.version) {
    throw new Error(`Missing plugin version: ${pluginJsonPath}`);
  }

  if (rootPackageJson.version && rootPackageJson.version !== pluginJson.version) {
    throw new Error(
      `Version mismatch: root package.json=${rootPackageJson.version}, package/plugin.json=${pluginJson.version}`
    );
  }

  ensurePackageReady();

  const artifactBaseName = `${sanitizeName(rootPackageJson.name || pluginJson.pluginName || "utools-plugin")}-v${pluginJson.version}`;
  const stagingDir = path.join(releaseDir, artifactBaseName);
  const zipPath = path.join(releaseDir, `${artifactBaseName}.zip`);

  copyPackageToRelease(stagingDir);
  compressDirectory(stagingDir, zipPath);

  console.log(`Release folder: ${stagingDir}`);
  console.log(`Release zip: ${zipPath}`);
}

main();
