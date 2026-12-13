import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { registerUser } from "@/services/auth"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PasswordInput } from "@/components/ui/password-input"
import { Label } from "@/components/ui/label"
import { RecaptchaField } from "@/components/auth/RecaptchaField"
import { useRecaptcha } from "@/hooks/useRecaptcha"

export function RegisterCard() {
  const [username, setUsername] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [companyName, setCompanyName] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const navigate = useNavigate()
  const recaptcha = useRecaptcha()

  const handleSubmitRegister = async (e) => {
    e.preventDefault()
    setError("")
    if (recaptcha.missing) {
      setError("Please confirm you're not a robot.")
      return
    }
    setLoading(true)

    try {
      const res = await registerUser({
        username,
        email,
        password,
        company_name: companyName,
        recaptcha_token: recaptcha.token
      });

      localStorage.setItem('token', res.token)
      localStorage.setItem('user', JSON.stringify(res.user ?? null))
      localStorage.setItem('role', JSON.stringify(res.role ?? []))
      localStorage.setItem('permissions', JSON.stringify(res.permissions ?? []))
      localStorage.setItem('userData', JSON.stringify(res ?? null))

      navigate("/dashboard");
    } catch (err) {
      setError(err.response?.data?.message || "Registration failed")
      recaptcha.reset()
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="w-full max-w-sm animate-fade-in-up">
      {/* Logo — visible only on mobile */}
      <div className="flex justify-center mb-8 lg:hidden">
        <img
          src={`${import.meta.env.BASE_URL}Myralix_Logo_Dark.png`}
          className="h-10 w-auto object-contain"
          alt="Myralix"
        />
      </div>

      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight font-display">Create an account</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Enter your details to get started
        </p>
      </div>

      <form onSubmit={handleSubmitRegister} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="username" className="text-xs font-semibold text-foreground/80">Username</Label>
          <Input
            id="username"
            type="text"
            placeholder="John Smith"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            className="h-10"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="companyName" className="text-xs font-semibold text-foreground/80">Company name</Label>
          <Input
            id="companyName"
            type="text"
            placeholder="Acme Inc."
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            required
            className="h-10"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="email" className="text-xs font-semibold text-foreground/80">Email</Label>
          <Input
            id="email"
            type="email"
            placeholder="you@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="h-10"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password" className="text-xs font-semibold text-foreground/80">Password</Label>
          <PasswordInput
            id="password"
            required
            value={password}
            className="h-10"
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        <RecaptchaField
          enabled={recaptcha.enabled}
          siteKey={recaptcha.siteKey}
          widgetRef={recaptcha.widgetRef}
          onChange={(token) => {
            recaptcha.setToken(token)
            if (token) setError("")
          }}
        />

        {error && (
          <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-red-50 border border-red-100 text-red-600 animate-scale-in">
            <span className="text-xs font-semibold text-foreground/80">{error}</span>
          </div>
        )}

        <Button
          type="submit"
          className="w-full h-10 font-semibold cursor-pointer hover:shadow-md hover:-translate-y-0.5 active:translate-y-0"
          disabled={loading}
        >
          {loading ? "Creating account..." : "Create Account"}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground mt-6">
        Already have an account?{" "}
        <a href="/login" className="text-primary font-medium hover:underline">
          Sign In
        </a>
      </p>
    </div>
  )
}
