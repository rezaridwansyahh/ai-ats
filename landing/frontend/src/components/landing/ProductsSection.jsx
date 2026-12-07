import { serif } from "./styles"

export default function ProductsSection({ t }) {
  return (
    <section id="products" aria-labelledby="products-h" className="bg-[#F5F0EB]">
      <div className="mx-auto max-w-[1200px] px-8 py-16">
        <h2 id="products-h" className={`${serif} mb-3 text-[30px] font-bold text-[#0A6E5C]`}>{t.title}</h2>
        <p className="mb-7 max-w-[760px]">{t.text}</p>
        <div className="grid gap-4 md:grid-cols-3">
          {t.items.map((i) => (
            <div key={i.name} className="rounded-lg border border-[#E5E7EB] bg-white p-5">
              <b className="mb-1.5 block text-lg">{i.name}</b>
              <p className="text-[15px]">{i.text}</p>
            </div>
          ))}
          <div className="flex flex-col justify-center gap-2.5 rounded-lg border border-[#0A6E5C] p-5">
            <b className="text-lg text-[#0A6E5C]">{t.more.title}</b>
            <a href="#demo" className="text-[15px] text-[#0A6E5C] underline">{t.more.link}</a>
          </div>
        </div>
      </div>
    </section>
  )
}