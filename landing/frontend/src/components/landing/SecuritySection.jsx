import { serif } from "./styles"

export default function SecuritySection({ t }) {
  return (
    <section id="security" aria-labelledby="security-h" className="bg-[#1E293B] text-[#FFF8F0]">
      <div className="mx-auto flex max-w-[1200px] flex-wrap gap-10 px-8 py-16">
        <div className="min-w-0 flex-[1_1_380px]">
          <h2 id="security-h" className={`${serif} mb-3 text-[30px] font-bold`}>{t.title}</h2>
          <p className="text-[#E2E8F0]">{t.text}</p>
        </div>
        <ul className="grid min-w-0 flex-[1_1_560px] gap-3.5 md:grid-cols-2">
          {t.items.map((i) => (
            <li key={i.title} className="rounded-lg bg-[#2D3A4F] p-4">
              <b>{i.title}</b>
              <br />
              <span className="text-[15px] text-[#E2E8F0]">{i.text}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}