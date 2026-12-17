import { appendFileSync } from 'node:fs'
import { join } from 'node:path'

let klasor: string | null = null

export function logKlasoru(k: string): void {
  klasor = k
}

/** Aylık dosyaya satır yazar (loglar/uygulama-YYYY-MM.log). Log hatası uygulamayı durdurmaz. */
export function log(seviye: 'bilgi' | 'uyari' | 'hata', mesaj: string, hata?: unknown): void {
  const zaman = new Date().toISOString()
  const ek = hata instanceof Error ? ` | ${hata.stack ?? hata.message}` : hata ? ` | ${String(hata)}` : ''
  const satir = `${zaman} [${seviye}] ${mesaj}${ek}\n`
  if (seviye === 'hata') console.error(satir.trim())
  if (!klasor) return
  try {
    appendFileSync(join(klasor, `uygulama-${zaman.slice(0, 7)}.log`), satir, 'utf8')
  } catch {
    // log yazılamazsa sessizce geç
  }
}
