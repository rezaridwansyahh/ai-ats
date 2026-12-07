import { useState } from "react"
import { Button } from "@/components/ui/button"
import LangLink from "./LangLink"

export default function LandingNav({ t }) {
  const [open, setOpen] = useState(false)

  return (
    <nav aria-label={t.label} className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-6 px-8 py-[18px]">
      <img src="/myralix-logo-white.png" alt="Myralix" width={196} height={28} className="block h-7 w-[196px]" />

      <Button
        type="button"
        variant="outline"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="ml-auto border-white/60 bg-transparent text-white hover:bg-white/10 hover:text-white md:hidden"
      >
        {open ? t.close : t.menu}
      </Button>

      <div
        className={`${open ? "flex" : "hidden"} w-full flex-col items-start gap-4 text-[15px] md:ml-auto md:flex md:w-auto md:flex-row md:flex-wrap md:items-center md:gap-[22px]`}
      >
        {t.links.map((l) => (
          <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="text-white no-underline">
            {l.label}
          </a>
        ))}
        <LangLink
          to={t.switch.to}
          code={t.switch.code}
          aria-label={t.switch.aria}
          className="rounded-full border border-white/60 px-3 py-1 text-[13px] text-white no-underline"
        >
          {t.switch.label}
        </LangLink>
        <a
          href="#demo"
          onClick={() => setOpen(false)}
          className="rounded-lg bg-[#F59E0B] px-[18px] py-2.5 font-bold text-[#1E293B] no-underline hover:bg-[#D97706]"
        >
          {t.cta}
        </a>
      </div>
    </nav>
  )
}