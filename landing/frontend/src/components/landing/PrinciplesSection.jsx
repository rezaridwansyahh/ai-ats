import { serif } from "./styles"

export default function PrinciplesSection({ t }) {
  return (
    <section id="principles" aria-labelledby="principles-h" className="mx-auto max-w-[1200px] px-8 py-[72px]">
      <h2 id="principles-h" className={`${serif} mb-7 text-[34px] font-bold text-[#0A6E5C]`}>{t.title}</h2>
      <div className="grid gap-4 md:grid-cols-4">
        {t.items.map((i) => (
          <div key={i.title}>
            <h3 className={`${serif} mb-2 text-xl font-bold`}>{i.title}</h3>
            <p className="text-[15px]">{i.text}</p>
          </div>
        ))}
      </div>
    </section>
  )
}