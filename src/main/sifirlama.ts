import { randomBytes, verify } from 'node:crypto'

/**
 * Unutulan şifre için talep/yanıt doğrulaması.
 * Uygulama rastgele bir talep kodu üretir; geliştirici bunu gizli anahtarıyla imzalar
 * (scripts/sifirlama.mjs) ve çıkan sıfırlama kodunu geri iletir. Uygulama imzayı açık anahtarla doğrular.
 * İmza biçimi scripts/sifirlama.mjs ile aynı olmalı.
 */

/** Karışabilen harfler (I, L, O, U, 0, 1) yok; telefonda okunurken hata olmasın. */
const ALFABE = 'ABCDEFGHJKMNPQRSTVWXYZ23456789'

export const SIFIRLAMA_GECERLILIK_SAAT = 48

export function talepKoduUret(): string {
  const baytlar = randomBytes(10)
  let kod = ''
  for (const b of baytlar) kod += ALFABE[b % ALFABE.length]
  return `${kod.slice(0, 5)}-${kod.slice(5)}`
}

export function sifirlamaMesaji(talepKodu: string): Buffer {
  return Buffer.from(`ALTUNIZADE-STOK-SIFIRLA|${talepKodu}`, 'utf8')
}

/** Kopyalarken araya giren boşluk ve satır sonları yok sayılır. */
export function sifirlamaKoduDogrula(acikAnahtar: string, talepKodu: string, sifirlamaKodu: string): boolean {
  const temiz = sifirlamaKodu.replace(/\s+/g, '')
  if (!/^[A-Za-z0-9_-]{80,100}$/.test(temiz)) return false
  try {
    return verify(null, sifirlamaMesaji(talepKodu), acikAnahtar, Buffer.from(temiz, 'base64url'))
  } catch {
    return false
  }
}
