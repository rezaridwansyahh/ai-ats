import { serif } from "./styles"

export default function ProblemSection({ t }) {
  return (
    <section aria-labelledby="problem" className="mx-auto max-w-[1200px] px-8 pb-10 pt-20">
      <h2 id="problem" className={`${serif} mb-3 text-[34px] font-bold text-[#0A6E5C]`}>{t.title}</h2>
      <p className="mb-8 max-w-[720px]">{t.text}</p>
      <div className="grid gap-4 md:grid-cols-4">
        {t.items.map((i) => (
          <div key={i.title} className="rounded-lg border border-[#E5E7EB] bg-white p-5">
            <h3 className={`${serif} mb-2 text-[19px] font-bold`}>{i.title}</h3>
            <p className="text-[15px]">{i.text}</p>
          </div>
        ))}
      </div>
    </section>
  )
}