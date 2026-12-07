import { serif } from "./styles"

export default function HeroSection({ t }) {
  return (
    <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-12 px-8 pb-[88px] pt-[72px]">
      <div className="min-w-0 flex-[1_1_560px]">
        <p className="mb-4 text-[13px] uppercase tracking-[0.12em] text-[#CCFBF1]">{t.eyebrow}</p>
        <h1 className={`${serif} mb-5 text-4xl font-bold leading-[1.12] md:text-[52px]`}>{t.title}</h1>
        <p className="mb-7 max-w-[600px] text-[19px] text-[#F0FDFA]">{t.text}</p>
        <div className="flex flex-wrap gap-3">
          <a href="#demo" className="rounded-lg bg-[#F59E0B] px-[22px] py-3.5 font-bold text-[#1E293B] no-underline hover:bg-[#D97706]">
            {t.cta}
          </a>
          <a href="#ats" className="rounded-lg border-[1.5px] border-white px-[22px] py-[13px] font-bold text-white no-underline hover:bg-white/10">
            {t.secondary}
          </a>
        </div>
      </div>
      <div className="min-w-0 flex-[1_1_380px] rounded-2xl bg-[#064E3B] p-7">
        <p className="mb-3.5 text-[13px] uppercase tracking-[0.08em] text-[#99F6E4]">{t.panelTitle}</p>
        <ol className="flex flex-col gap-2.5">
          {t.steps.map((s) => (
            <li key={s.title} className="rounded-lg bg-white/10 px-4 py-3">
              <b>{s.title}</b> · {s.text}
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}