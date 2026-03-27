import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import fs from "node:fs";

const cwd = process.cwd();
const realRoot = fs.realpathSync.native(cwd);
const allowPaths = Array.from(new Set([cwd, realRoot]));

export default defineConfig({
  root: cwd,
  plugins: [react()],
  resolve: {
    preserveSymlinks: true
  },
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    fs: {
      allow: allowPaths
    }
  }
});
