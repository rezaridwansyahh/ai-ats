import dotenv from "dotenv"
import fs from "fs"
import path from "path"
import { fileURLToPath } from "url"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

dotenv.config({ path: path.resolve(__dirname, "../../.env.dev") })

// The reCAPTCHA key pair is shared with the portal and kept only in its env
// file. Nothing else is read from there: DATABASEURL, JWT_SECRET, SMTP_* etc.
// exist in both files with different meanings.
const PORTAL_ENV = path.resolve(__dirname, "../../../../backend/.env.dev")
const SHARED_KEYS = ["RECAPTCHA_SITE_KEY", "RECAPTCHA_SECRET_KEY"]

try {
  const portalEnv = dotenv.parse(fs.readFileSync(PORTAL_ENV))
  for (const key of SHARED_KEYS) {
    if (portalEnv[key]) process.env[key] = portalEnv[key]
    else delete process.env[key]
  }
} catch (err) {
  console.warn(`reCAPTCHA keys not loaded from ${PORTAL_ENV}: ${err.message}`)
}
