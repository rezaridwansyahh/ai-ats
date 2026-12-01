import path from "path"
import fs from "fs"
import { execSync } from "child_process"
import { fileURLToPath } from "url"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react-swc"
import { defineConfig } from "vite"

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// Product version lives in the repo-root package.json (bumped by
// semantic-release on every release); the short commit pins the exact build.
const rootPkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../package.json"), "utf8"))
let commit = ""
try {
  commit = execSync("git rev-parse --short HEAD", { cwd: __dirname, stdio: ["ignore", "pipe", "ignore"] }).toString().trim()
} catch {
  // Not a git checkout (e.g. a copied build context) — version alone is fine.
}

// https://vite.dev/config/
export default defineConfig({
  base: '/portal/',
  plugins: [react(), tailwindcss()],
  define: {
    "import.meta.env.VITE_APP_VERSION": JSON.stringify(rootPkg.version),
    "import.meta.env.VITE_APP_COMMIT": JSON.stringify(commit),
  },
  server: {
    proxy: {
      '/portal/people-app': { target: 'http://localhost:5174', ws: true },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
})
