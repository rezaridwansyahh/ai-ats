import nodemailer from "nodemailer"

const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 465,
  secure: true,
  auth: {
    type: "OAuth2",
    user: process.env.SMTP_EMAIL,
    clientId: process.env.GMAIL_CLIENT_ID,
    clientSecret: process.env.GMAIL_CLIENT_SECRET,
    refreshToken: process.env.GMAIL_REFRESH_TOKEN,
  },
})

/**
 * Send an email
 * @param {string|string[]} to - recipient(s)
 * @param {string} subject
 * @param {string} html - HTML body
 */
export async function sendMail(to, subject, html) {
  const recipients = Array.isArray(to) ? to.join(", ") : to
  return transporter.sendMail({
    from: `"Myralix" <${process.env.SMTP_EMAIL}>`,
    to: recipients,
    subject,
    html,
  })
}

export default transporter