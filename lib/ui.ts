export type ButtonVariant = 'primary' | 'dark' | 'ghost' | 'danger' | 'link'
export type ButtonSize = 'sm' | 'md' | 'lg'

const BASE =
  'inline-flex items-center justify-center gap-2 rounded-full font-bold transition-[background-color,border-color,color,transform] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-55'

// Coral com texto abismo (5,4:1) para a ação principal; oceano com texto branco para a segunda.
const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-coral text-abismo hover:bg-[#FF805F]',
  dark: 'bg-oceano text-papel hover:bg-[#124B57]',
  ghost: 'border-[1.5px] border-linha bg-papel text-oceano hover:border-oceano/45',
  danger: 'border-[1.5px] border-perigo/30 bg-perigo-claro text-perigo hover:border-perigo/70',
  link: 'min-h-11 rounded-none px-0 text-[15px] text-oceano underline decoration-coral decoration-2 underline-offset-[5px] hover:decoration-oceano',
}

// Altura e texto ficam separados da cor para nunca haver duas alturas na mesma classe.
const SIZES: Record<ButtonSize, string> = {
  sm: 'h-11 px-4 text-[15px]',
  md: 'h-12 px-6 text-[16px]',
  lg: 'h-14 px-7 text-[17px]',
}

const DEFAULT_SIZE: Record<Exclude<ButtonVariant, 'link'>, ButtonSize> = {
  primary: 'md',
  dark: 'md',
  ghost: 'sm',
  danger: 'sm',
}

export function buttonClass(variant: ButtonVariant = 'primary', extra = '', size?: ButtonSize): string {
  const sizing = variant === 'link' ? '' : SIZES[size ?? DEFAULT_SIZE[variant]]
  return `${BASE} ${sizing} ${VARIANTS[variant]} ${extra}`.replace(/\s+/g, ' ').trim()
}

/** Campo sem largura definida, para quando o campo não deve ocupar a linha toda. */
export const inputBase =
  'block rounded-2xl border-[1.5px] border-linha bg-papel px-4 py-3 text-[17px] text-oceano placeholder:text-nevoa/75 transition-colors focus:border-turquesa-escuro'

export const inputClass = `${inputBase} w-full`

export const labelClass = 'block text-[15px] font-bold text-oceano'

export const hintClass = 'mt-1.5 text-[14px] leading-snug text-nevoa'

export const cardClass = 'rounded-[22px] border border-linha bg-papel'

/** Aviso de erro ou de sucesso dentro dos formulários. */
export const alertClass = {
  erro: 'rounded-2xl bg-perigo-claro px-4 py-3 text-[15px] font-bold text-perigo',
  ok: 'rounded-2xl bg-ok-claro px-4 py-3 text-[15px] font-bold text-ok',
}
