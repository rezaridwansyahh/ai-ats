import { serif } from "./styles"

export default function AtsSection({ t }) {
  return (
    <section id="ats" aria-labelledby="ats-h" className="mx-auto max-w-[1200px] px-8 py-12">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h2 id="ats-h" className={`${serif} text-[34px] font-bold text-[#0A6E5C]`}>{t.title}</h2>
        <span className="rounded-full bg-[#0A6E5C] px-2.5 py-[3px] text-xs font-bold text-white">{t.badge}</span>
      </div>
      <p className="mb-7 max-w-[760px]">{t.text}</p>
      <div className="grid gap-4 md:grid-cols-2">
        {t.items.map((i) => (
          <div key={i.title} className="rounded-lg border border-[#E5E7EB] bg-white p-6">
            <h3 className={`${serif} mb-2 text-[21px] font-bold`}>{i.title}</h3>
            <p className="text-[15px]">{i.text}</p>
          </div>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <a href="#demo" className="rounded-lg bg-[#0A6E5C] px-[22px] py-[13px] font-bold text-white no-underline hover:bg-[#064E3B]">
          {t.cta}
        </a>
        <span className="text-[15px]">{t.note}</span>
      </div>
    </section>
  )
}