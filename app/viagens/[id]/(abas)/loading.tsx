// Aparece embaixo do cartão da viagem enquanto a aba carrega.
export default function TabLoading() {
  return (
    <div className="mt-7 space-y-3" aria-busy="true" aria-label="Carregando">
      <div className="h-6 w-36 animate-pulse rounded-full bg-linha/70" />
      <div className="h-28 animate-pulse rounded-[22px] bg-papel" />
      <div className="h-20 animate-pulse rounded-[22px] bg-papel" />
    </div>
  )
}
