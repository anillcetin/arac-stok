import type { Durum } from '@shared/arac'
import { DURUM_ADI } from '@shared/arac'

/** Renk adından yaklaşık gövde rengi (görsel yüklenene kadar yer tutucu çizim için). */
function govdeRengi(renk: string | null): { govde: string; tavan: string | null } {
  const r = (renk ?? '').toLocaleUpperCase('tr-TR')
  const ikiRenk = /-\s*S[İI]Y|S[İI]YAH TAVAN|\bDT\b/.test(r)
  const govde = /KIRMIZI|BORDO/.test(r)
    ? '#C0262D'
    : /MAV[İI]|LAC[İI]VERT/.test(r)
      ? '#2B4C7E'
      : /S[İI]YAH/.test(r) && !ikiRenk
        ? '#1F2937'
        : /BEYAZ|[İI]NC[İI]/.test(r)
          ? '#F3F1EA'
          : /YEŞ[İI]L/.test(r)
            ? '#2F6B4F'
            : /TURUNCU|SARI/.test(r)
              ? '#E08A1E'
              : '#9AA3AF'
  return { govde, tavan: ikiRenk ? '#111827' : null }
}

export function AracCizimi({ renk, genislik = 64 }: { renk: string | null; genislik?: number }) {
  const { govde, tavan } = govdeRengi(renk)
  return (
    <svg width={genislik} height={(genislik * 34) / 64} viewBox="0 0 64 34" aria-hidden="true">
      <path
        d="M5 24c0-4 2-6 6-7l8-7c2-2 4-2 7-2h12c3 0 5 1 7 3l6 6c5 1 8 3 8 7v2H5z"
        fill={govde}
        stroke={govde === '#F3F1EA' ? '#9AA3AF' : 'none'}
      />
      {tavan && <path d="M19 10c2-2 4-2 7-2h12c3 0 5 1 7 3l1 1H18z" fill={tavan} />}
      <circle cx="17" cy="26" r="5" fill="#111827" />
      <circle cx="48" cy="26" r="5" fill="#111827" />
    </svg>
  )
}

const ROZET: Record<Durum, string> = {
  SATIS: 'bg-satis/15 text-satis',
  OPSIYON: 'bg-opsiyon/25 text-yazi',
  BOSTA: 'bg-bosta/15 text-bosta'
}

export function DurumRozeti({ durum }: { durum: Durum }) {
  return (
    <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${ROZET[durum]}`}>
      {DURUM_ADI[durum]}
    </span>
  )
}

export const DURUM_RENGI: Record<Durum, string> = { SATIS: '#EF4F55', OPSIYON: '#F5B400', BOSTA: '#22A565' }
