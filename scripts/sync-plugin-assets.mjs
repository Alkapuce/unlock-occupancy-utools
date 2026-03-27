import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const packageDir = path.join(rootDir, "package");
const scriptsDir = path.join(packageDir, "scripts");
const sourceScript = path.join(scriptsDir, "Invoke-Unlock.ps1");
const logoPath = path.join(packageDir, "logo.png");
const generatedIndexPath = path.join(packageDir, "index.html");
const generatedAssetsDir = path.join(packageDir, "assets");
const cleanMode = process.argv.includes("--clean");

fs.mkdirSync(scriptsDir, { recursive: true });

if (cleanMode) {
  fs.rmSync(path.join(packageDir, "app"), { recursive: true, force: true });
  fs.rmSync(generatedIndexPath, { force: true });
  fs.rmSync(generatedAssetsDir, { recursive: true, force: true });
}

if (!fs.existsSync(sourceScript)) {
  throw new Error(`Unlock script not found in repository: ${sourceScript}`);
}

if (!fs.existsSync(logoPath)) {
  const buffer = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAQAAAAAYLlVAAAAgElEQVR4Ae3WwQnAIBAEQWr/oe0wM0I2XQjR0I4dZ+VgRyxu5Vx5fD8GAAAAAAAAAAB8mJj4UV1sM6jM1TWTa1l6cJ7L7n2N6b0P31h4qfV2tWc0Z7sK3m5r7v2X+z+o4xq1m7OaM93i8z7Y2K6t7s7xv7qkY5jvW9k+X9AAAAAAAAAADgN4JdIhY2VfXyAAAAAElFTkSuQmCC",
    "base64"
  );
  fs.writeFileSync(logoPath, buffer);
}
