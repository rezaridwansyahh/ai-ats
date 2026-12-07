import { serif } from "./styles"

export default function PartnersSection({ t }) {
  return (
    <section id="partners" aria-labelledby="partners-h" className="mx-auto max-w-[1200px] px-8 py-[72px]">
      <div className="flex flex-wrap items-center gap-8 rounded-2xl border border-[#E5E7EB] bg-white p-9">
        <div className="min-w-0 flex-[1_1_520px]">
          <p className="mb-2 text-[13px] font-bold uppercase tracking-[0.1em] text-[#0A6E5C]">{t.eyebrow}</p>
          <h2 id="partners-h" className={`${serif} mb-3 text-[30px] font-bold`}>{t.title}</h2>
          <p>{t.text}</p>
        </div>
        <a href="#demo" className="inline-block rounded-lg bg-[#0A6E5C] px-[22px] py-3.5 font-bold text-white no-underline hover:bg-[#064E3B]">
          {t.cta}
        </a>
      </div>
    </section>
  )
}