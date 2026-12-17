import type { z } from 'zod'
import { ACIK_KANALLAR, KANALLAR, semalar, type Ciktilar, type Kanal, type Sonuc } from '@shared/ipc'
import { KullaniciHatasi } from '../hatalar'
import { log } from '../log'

export type Isleyiciler = {
  [K in Kanal]: (girdi: z.output<(typeof semalar)[K]>) => Ciktilar[K] | Promise<Ciktilar[K]>
}

/**
 * Arayüzden gelen her çağrının tek giriş noktası:
 * kanal kontrolü → oturum kontrolü → şema doğrulaması → işleyici → güvenli hata dönüşü.
 */
export async function cagriIsle<K extends Kanal>(
  kanal: K,
  hamGirdi: unknown,
  isleyiciler: Isleyiciler,
  oturumVar: () => boolean
): Promise<Sonuc<Ciktilar[K]>> {
  if (!KANALLAR.includes(kanal)) return { ok: false, hata: 'Bilinmeyen işlem.' }
  if (!ACIK_KANALLAR.has(kanal) && !oturumVar()) {
    return { ok: false, hata: 'Oturum açık değil. Lütfen tekrar giriş yapın.' }
  }

  const ayrisan = semalar[kanal].safeParse(hamGirdi)
  if (!ayrisan.success) {
    return { ok: false, hata: ayrisan.error.issues[0]?.message ?? 'Girilen bilgiler geçersiz.' }
  }

  try {
    const isleyici = isleyiciler[kanal] as (g: unknown) => Ciktilar[K] | Promise<Ciktilar[K]>
    return { ok: true, veri: await isleyici(ayrisan.data) }
  } catch (e) {
    if (e instanceof KullaniciHatasi) return { ok: false, hata: e.message }
    log('hata', `${kanal} işlemi başarısız`, e)
    return { ok: false, hata: 'Beklenmeyen bir hata oluştu. Ayrıntılar log dosyasına yazıldı.' }
  }
}
