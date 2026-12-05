// Aparece enquanto o servidor lê o link (Instagram, TikTok e Maps podem demorar uns segundos).
export default function NewPlaceLoading() {
  return (
    <main className="mx-auto max-w-xl px-5 pb-16 pt-[max(env(safe-area-inset-top),8px)]" aria-busy="true">
      <div className="h-11" />
      <h1 className="titulo-pagina mt-4">Novo lugar</h1>
      <p className="mt-2 text-[15px] text-nevoa" role="status">
        Lendo o link…
      </p>
      <div className="mt-6 aspect-[16/10] w-full animate-pulse rounded-[22px] bg-papel" />
      <div className="mt-7 h-6 w-40 animate-pulse rounded-full bg-linha/70" />
      <div className="mt-3 h-12 w-full animate-pulse rounded-2xl bg-papel" />
    </main>
  )
}
