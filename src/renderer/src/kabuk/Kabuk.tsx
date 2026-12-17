import type { ReactNode } from 'react'
import type { UygulamaBilgi } from '@shared/ipc'
import { LogoYazi } from '../bilesenler/ui'
import { ikonlar } from '../bilesenler/ikonlar'
import { useTema } from '../tema'

export type Sayfa = 'genel' | 'stok' | 'rapor' | 'excel' | 'bodrum' | 'gorsel' | 'ayar'

interface MenuOgesi {
  sayfa: Sayfa
  ad: string
  ikon: ReactNode
}

const ANA: MenuOgesi[] = [
  { sayfa: 'genel', ad: 'Genel Bakış', ikon: ikonlar.genel },
  { sayfa: 'stok', ad: 'Araç Stoku', ikon: ikonlar.arac },
  { sayfa: 'rapor', ad: 'Raporlar', ikon: ikonlar.rapor }
]

const VERI: MenuOgesi[] = [
  { sayfa: 'excel', ad: 'Excel Aktarım', ikon: ikonlar.excel },
  { sayfa: 'bodrum', ad: 'Bodrum Okuma', ikon: ikonlar.bodrum },
  { sayfa: 'gorsel', ad: 'Araç Görselleri', ikon: ikonlar.gorsel },
  { sayfa: 'ayar', ad: 'Tanımlar ve Ayarlar', ikon: ikonlar.ayar }
]

export const SAYFA_ADLARI: Record<Sayfa, string> = Object.fromEntries(
  [...ANA, ...VERI].map((m) => [m.sayfa, m.ad])
) as Record<Sayfa, string>

interface Props {
  aktif: Sayfa
  onSec: (s: Sayfa) => void
  kullaniciAdi: string
  bilgi: UygulamaBilgi | null
  onCikis: () => void
  children: ReactNode
}

function MenuDugmesi({ oge, aktif, onSec }: { oge: MenuOgesi; aktif: boolean; onSec: (s: Sayfa) => void }) {
  return (
    <button
      type="button"
      onClick={() => onSec(oge.sayfa)}
      aria-current={aktif ? 'page' : undefined}
      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-left transition ${
        aktif ? 'bg-menu-aktif text-menu-aktif-yazi font-semibold' : 'text-menu-yazi hover:bg-iz'
      }`}
    >
      {oge.ikon}
      {oge.ad}
    </button>
  )
}

export function Kabuk({ aktif, onSec, kullaniciAdi, bilgi, onCikis, children }: Props) {
  const { tema, degistir } = useTema()

  return (
    <div className="h-full print:h-auto flex gap-4 p-4 print:p-0 box-border bg-zemin text-yazi">
      <nav
        aria-label="Ana menü"
        className="print:hidden w-[220px] shrink-0 bg-kart border border-cizgi rounded-[20px] px-3 py-[18px] flex flex-col gap-0.5"
      >
        <div className="px-2 pb-5">
          <LogoYazi alt="Nissan · 2 şube" />
        </div>

        {ANA.map((m) => (
          <MenuDugmesi key={m.sayfa} oge={m} aktif={aktif === m.sayfa} onSec={onSec} />
        ))}
        <div className="text-[11px] font-semibold tracking-[0.08em] text-soluk px-3 pt-4 pb-1.5">VERİ</div>
        {VERI.map((m) => (
          <MenuDugmesi key={m.sayfa} oge={m} aktif={aktif === m.sayfa} onSec={onSec} />
        ))}

        <div className="grow" />

        <div className="flex items-center gap-2.5 px-2 pt-3.5 border-t border-cizgi">
          <div className="w-8 h-8 rounded-[10px] bg-menu-aktif text-menu-aktif-yazi flex items-center justify-center text-[13px] font-semibold">
            {kullaniciAdi.slice(0, 1).toLocaleUpperCase('tr-TR')}
          </div>
          <div className="grow min-w-0">
            <div className="text-[13px] font-medium truncate">{kullaniciAdi}</div>
            <button type="button" onClick={onCikis} className="text-xs text-soluk hover:text-yazi">
              Çıkış yap
            </button>
          </div>
        </div>
        {bilgi && (
          <div className="text-[11px] text-soluk px-2 pt-2.5 leading-relaxed">
            v{bilgi.surum} · Geliştiren: {bilgi.gelistiren}
            <br />
            İş kuralları: {bilgi.isKurallari}
          </div>
        )}
      </nav>

      <main className="flex-1 min-w-0 flex flex-col gap-4 overflow-auto print:overflow-visible">
        <div className="flex items-center gap-3 print:hidden">
          <div className="grow" />
          <button
            type="button"
            onClick={degistir}
            aria-label={tema === 'koyu' ? 'Açık temaya geç' : 'Koyu temaya geç'}
            title={tema === 'koyu' ? 'Açık tema' : 'Koyu tema'}
            className="h-11 w-11 rounded-[14px] border border-cizgi bg-kart flex items-center justify-center"
          >
            {tema === 'koyu' ? ikonlar.gunes : ikonlar.ay}
          </button>
        </div>
        {children}
      </main>
    </div>
  )
}
