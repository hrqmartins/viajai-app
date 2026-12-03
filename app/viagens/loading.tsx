export default function Loading() {
  return (
    <main className="mx-auto max-w-xl px-5 pt-24" aria-busy="true" aria-label="Carregando">
      <div className="mb-6 h-8 w-48 animate-pulse rounded-full bg-linha/70" />
      {[0, 1].map((item) => (
        <div key={item} className="mb-3.5 h-[196px] animate-pulse rounded-[26px] bg-linha/45" />
      ))}
    </main>
  )
}
