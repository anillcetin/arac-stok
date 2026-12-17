import { useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react'

type DugmeTuru = 'ana' | 'ikincil'

export function Dugme({
  tur = 'ana',
  className = '',
  ...p
}: ButtonHTMLAttributes<HTMLButtonElement> & { tur?: DugmeTuru }) {
  const stil =
    tur === 'ana'
      ? 'bg-vurgu text-white hover:brightness-110'
      : 'bg-kart text-yazi border border-cizgi hover:bg-iz'
  return (
    <button
      type="button"
      className={`h-11 px-4 rounded-xl font-semibold text-sm transition disabled:opacity-60 disabled:cursor-not-allowed ${stil} ${className}`}
      {...p}
    />
  )
}

export function Alan({
  etiket,
  hata,
  ...p
}: InputHTMLAttributes<HTMLInputElement> & { etiket: string; hata?: string | undefined }) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-medium">
        {etiket}
      </label>
      <input
        id={id}
        aria-invalid={hata ? true : undefined}
        className="h-11 px-3.5 rounded-xl border border-cizgi bg-kart text-yazi text-[15px] outline-none focus:border-vurgu"
        {...p}
      />
      {hata && <span className="text-xs text-hata-yazi">{hata}</span>}
    </div>
  )
}

export function Kart({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section className={`bg-kart border border-cizgi rounded-[20px] p-5 ${className}`}>{children}</section>
  )
}

export function Uyari({ tur, children }: { tur: 'hata' | 'ok' | 'bilgi'; children: ReactNode }) {
  const stil =
    tur === 'hata' ? 'bg-hata-zemin text-hata-yazi' : tur === 'ok' ? 'bg-ok-zemin text-ok-yazi' : 'bg-zemin text-soluk'
  return (
    <div role={tur === 'hata' ? 'alert' : 'status'} className={`rounded-xl px-3.5 py-2.5 text-sm ${stil}`}>
      {children}
    </div>
  )
}

/**
 * Uygulama logosu: perspektifte uzanan bir yol "A" harfini oluşturur (Altunizade),
 * ortadaki sarı şerit çizgisi stoktaki araçların yolunu anlatır. Marka logosu kullanılmaz.
 */
export function Logo({ boyut = 36 }: { boyut?: number }) {
  return (
    <svg width={boyut} height={boyut} viewBox="0 0 48 48" role="img" aria-label="Altunizade Stok logosu" className="shrink-0">
      <rect width="48" height="48" rx="13" style={{ fill: 'var(--vurgu)' }} />
      <path d="M11 39 L21.2 10 H26.8 L37 39 Z" fill="#FFFFFF" />
      <path d="M17.6 30.5 H30.4" strokeWidth="2.2" style={{ stroke: 'var(--vurgu)' }} />
      <rect x="23" y="33" width="2" height="5" rx="1" fill="#F5B400" />
      <rect x="23.25" y="24.5" width="1.5" height="3.6" rx="0.75" fill="#F5B400" />
      <rect x="23.45" y="17.5" width="1.1" height="2.6" rx="0.55" fill="#F5B400" />
      <rect x="23.6" y="12.2" width="0.8" height="1.8" rx="0.4" fill="#F5B400" />
    </svg>
  )
}

/** Logo + yazı (menü ve giriş ekranı). */
export function LogoYazi({ boyut = 36, alt }: { boyut?: number; alt: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <Logo boyut={boyut} />
      <div className="leading-tight">
        <div className="font-rakam font-bold" style={{ fontSize: boyut * 0.44 }}>
          Altunizade<span className="font-medium text-soluk"> Stok</span>
        </div>
        <div className="text-xs text-soluk">{alt}</div>
      </div>
    </div>
  )
}
