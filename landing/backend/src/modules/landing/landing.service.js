import LandingModel from "./landing.model.js"
import EmailNotifyModel from "../email-notify/email-notify.model.js"
import { sendMail } from "../../shared/services/mailer.js"

const EMAIL_RE = /^\S+@\S+\.\S+$/

// Off unless both keys are set (see config/env.js for where they come from).
const captchaEnabled = () => !!(process.env.RECAPTCHA_SITE_KEY && process.env.RECAPTCHA_SECRET_KEY)

async function verifyCaptcha(token) {
  if (!captchaEnabled()) return
  if (!token) throw { status: 400, message: "Captcha is required" }

  const res = await fetch("https://www.google.com/recaptcha/api/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ secret: process.env.RECAPTCHA_SECRET_KEY, response: token }),
  })
  const data = await res.json()
  if (!data.success) throw { status: 400, message: "Captcha verification failed" }
}

const esc = (v) =>
  String(v ?? "–").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]))

class LandingService {
  // Never returns the secret key, only what the widget needs to render.
  getRecaptchaConfig() {
    const enabled = captchaEnabled()
    return { enabled, siteKey: enabled ? process.env.RECAPTCHA_SITE_KEY : null }
  }

    async create({ name, email, company, company_size, interest, consent, captcha_token }) {
    await verifyCaptcha(captcha_token)
    if (!name || !name.trim()) throw { status: 400, message: "Name is required" }
    if (!email || !EMAIL_RE.test(email.trim())) throw { status: 400, message: "A valid email is required" }
    if (!company || !company.trim()) throw { status: 400, message: "Company is required" }
    if (consent !== true) throw { status: 400, message: "Consent is required" }

    const record = await LandingModel.create({
      name: name.trim(),
      email: email.trim(),
      company: company.trim(),
      company_size,
      interest,
    })

    this._sendNotification(record).catch((err) => {
      console.error("Failed to send demo request notification email:", err.message)
    })

    return record
  }

  async _sendNotification(request) {
    const activeEmails = await EmailNotifyModel.getActive()
    const recipients = [process.env.SMTP_EMAIL, ...activeEmails].filter(Boolean)
    if (recipients.length === 0) return

    const consentLabel = request.consent_at
      ? new Date(request.consent_at).toLocaleString("en-GB", { timeZone: "Asia/Jakarta" }) + " WIB"
      : "–"

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: #0A6E5C; padding: 20px; border-radius: 8px 8px 0 0;">
          <h2 style="color: #fff; margin: 0;">New Demo Request</h2>
        </div>
        <div style="border: 1px solid #e5e7eb; border-top: none; padding: 24px; border-radius: 0 0 8px 8px;">
          <table style="width: 100%; border-collapse: collapse;">
            <tr><td style="padding: 8px 0; color: #6b7280; width: 140px;">Name</td><td style="padding: 8px 0; font-weight: 600;">${esc(request.name)}</td></tr>
            <tr><td style="padding: 8px 0; color: #6b7280;">Email</td><td style="padding: 8px 0;"><a href="mailto:${esc(request.email)}">${esc(request.email)}</a></td></tr>
            <tr><td style="padding: 8px 0; color: #6b7280;">Company</td><td style="padding: 8px 0;">${esc(request.company)}</td></tr>
            <tr><td style="padding: 8px 0; color: #6b7280;">Employees</td><td style="padding: 8px 0;">${esc(request.company_size)}</td></tr>
            <tr><td style="padding: 8px 0; color: #6b7280;">Interested in</td><td style="padding: 8px 0; font-weight: 600;">${esc(request.interest)}</td></tr>
            <tr><td style="padding: 8px 0; color: #6b7280;">Consent given</td><td style="padding: 8px 0;">${esc(consentLabel)}</td></tr>
          </table>
          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 16px 0;" />
          <p style="color: #9ca3af; font-size: 12px; margin: 0;">This is an automated notification from Myralix.</p>
        </div>
      </div>
    `

    await sendMail(recipients, `New Demo Request: ${request.name}`, html)
  }

  async getAvailability(month) {
    if (!month || !/^\d{4}-\d{2}$/.test(month)) {
      throw { status: 400, message: "month must be in YYYY-MM format" }
    }

    const [year, monthNum] = month.split("-").map(Number)
    const activeRows = await LandingModel.getActiveForMonth(month)
    const daysInMonth = new Date(year, monthNum, 0).getDate()
    const availability = {}

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(monthNum).padStart(2, "0")}-${String(d).padStart(2, "0")}`
      const dayOfWeek = new Date(dateStr + "T12:00:00").getDay()
      if (dayOfWeek === 0 || dayOfWeek === 6) continue
      availability[dateStr] = { "10-12": "available", "1-3": "available", "4-6": "available" }
    }

    for (const row of activeRows) {
      let dateStr
      if (row.booking_date instanceof Date) {
        const y = row.booking_date.getFullYear()
        const m = String(row.booking_date.getMonth() + 1).padStart(2, "0")
        const d = String(row.booking_date.getDate()).padStart(2, "0")
        dateStr = `${y}-${m}-${d}`
      } else {
        dateStr = String(row.booking_date).split("T")[0]
      }
      if (availability[dateStr]) {
        availability[dateStr][row.session_slot] = "booked"
      }
    }

    return availability
  }

  async getAll() {
    return LandingModel.getAll()
  }

  async approveBooking(id, conference_link) {
    const booking = await LandingModel.getById(id)
    if (!booking) throw { status: 404, message: "Booking not found" }
    if (booking.status !== "pending") throw { status: 400, message: "Only pending bookings can be approved" }

    return LandingModel.approve(id, conference_link || null)
    // TODO: send email notification to active emails from master_email_notify
  }

  async rejectBooking(id, rejection_reason) {
    const booking = await LandingModel.getById(id)
    if (!booking) throw { status: 404, message: "Booking not found" }
    if (booking.status !== "pending") throw { status: 400, message: "Only pending bookings can be rejected" }

    return LandingModel.reject(id, rejection_reason || null)
    // TODO: send email notification to active emails from master_email_notify
  }
}

export default new LandingService()
