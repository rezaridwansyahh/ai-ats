import { Link } from "react-router-dom"
import LangLink from "./LangLink"
import { serif } from "./styles"

export default function FooterSection({ t }) {
  return (
    <footer className="bg-[#064E3B] text-[#E2E8F0]">
      <div className="mx-auto flex max-w-[1200px] flex-wrap gap-8 px-8 py-12">
        <div className="min-w-0 flex-[1_1_360px]">
          <img src="/myralix-logo-white.png" alt="Myralix" width={182} height={26} className="mb-4 block h-[26px] w-[182px]" />
          <p className={`${serif} text-[19px] text-white`}>{t.tagline}</p>
          <p className="mt-2 text-sm">{t.company}</p>
        </div>
        <div className="min-w-0 flex-[1_1_360px] text-[15px]">
          <p className="mb-1.5 font-bold text-white">{t.contactTitle}</p>
          {t.contact.map((line) => <p key={line}>{line}</p>)}
        </div>
        <div className="flex flex-[0_1_200px] flex-col gap-1.5 text-[15px]">
          {t.links.map((l) => <a key={l.href} href={l.href} className="text-[#E2E8F0] underline">{l.label}</a>)}
          <Link to={t.privacy.to} className="text-[#E2E8F0] underline">{t.privacy.label}</Link>
          <LangLink to={t.switch.to} code={t.switch.code} className="text-[#E2E8F0] underline">{t.switch.label}</LangLink>
        </div>
      </div>
    </footer>
  )
}