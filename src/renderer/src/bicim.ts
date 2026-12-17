const tl = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 })
const sayi = new Intl.NumberFormat('tr-TR')
const tarih = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'short' })
const tarihSaat = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'short', timeStyle: 'short' })

export const paraBicim = (kurus: number | null): string => (kurus === null ? '—' : tl.format(kurus / 100))
export const sayiBicim = (n: number): string => sayi.format(n)
export const yuzde = (pay: number, payda: number): string =>
  payda === 0 ? '%0' : `%${Math.round((pay / payda) * 100)}`

/** 'yyyy-mm-dd' veya SQLite 'yyyy-mm-dd hh:mm:ss' (UTC) metnini yerel tarihe çevirir. */
export function tarihBicim(deger: string | null, saatli = false): string {
  if (!deger) return '—'
  const d = new Date(deger.length > 10 ? `${deger.replace(' ', 'T')}Z` : `${deger}T00:00:00`)
  if (Number.isNaN(d.getTime())) return deger
  return (saatli ? tarihSaat : tarih).format(d)
}


export { sayiOku } from '../../domain/sayi'
