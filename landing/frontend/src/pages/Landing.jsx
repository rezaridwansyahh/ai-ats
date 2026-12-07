import { useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { content } from "@/components/landing/content"
import { body } from "@/components/landing/styles"
import LandingNav from "@/components/landing/LandingNav"
import HeroSection from "@/components/landing/HeroSection"
import ProblemSection from "@/components/landing/ProblemSection"
import AtsSection from "@/components/landing/AtsSection"
import ProductsSection from "@/components/landing/ProductsSection"
import PrinciplesSection from "@/components/landing/PrinciplesSection"
import SecuritySection from "@/components/landing/SecuritySection"
import PartnersSection from "@/components/landing/PartnersSection"
import DemoSection from "@/components/landing/DemoSection"
import FooterSection from "@/components/landing/FooterSection"

export default function LandingPage({ lang = "en" }) {
  const t = content[lang]
  const navigate = useNavigate()

  useEffect(() => {
    if (lang === "en" && localStorage.getItem("lang") === "id") navigate("/id", { replace: true })
  }, [lang, navigate])

  useEffect(() => {
    document.documentElement.lang = lang
    document.title = t.title
    let meta = document.querySelector('meta[name="description"]')
    if (!meta) {
      meta = document.createElement("meta")
      meta.name = "description"
      document.head.appendChild(meta)
    }
    meta.content = t.description
  }, [lang, t])

  return (
    <div className={`min-h-screen bg-[#FFF8F0] text-base leading-[1.55] text-[#1E293B] ${body}`}>
      <header className="bg-[#0A6E5C] text-white">
        <LandingNav t={t.nav} />
        <HeroSection t={t.hero} />
      </header>
      <main>
        <ProblemSection t={t.problem} />
        <AtsSection t={t.ats} />
        <ProductsSection t={t.products} />
        <PrinciplesSection t={t.principles} />
        <SecuritySection t={t.security} />
        <PartnersSection t={t.partners} />
        <DemoSection t={t.demo} lang={lang} />
      </main>
      <FooterSection t={t.footer} />
    </div>
  )
}