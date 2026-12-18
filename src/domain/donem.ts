import type { MaliyetOzeti } from './maliyet'
import type { AylikRapor, SubeIkilisi } from './rapor'
import { adAnahtari } from './metin'

/**
 * Dönem raporları (IS-KURALLARI §12): ay sonu kapanışları, yıl özeti ve değişim karşılaştırması. Saf hesap.
 */

/** Saklanan rapor anlık görüntüsü: model adları da saklanır (sonradan değişebilir). */
export interface RaporAnligi {
  rapor: AylikRapor
  modeller: string[]
  /** 18.12.2026 öncesi kaydedilen ay sonlarında yok */
  maliyet?: MaliyetOzeti
}

export const AY_ADLARI = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']

/** 'YYYY-MM' → { yil, ay } ya da geçersizse null */
export function donemAyristir(donem: string): { yil: number; ay: number } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(donem)
  if (!m) return null
  const yil = Number(m[1])
  const ay = Number(m[2])
  return ay >= 1 && ay <= 12 && yil >= 2000 && yil <= 2100 ? { yil, ay } : null
}

export function donemAnahtari(yil: number, ay: number): string {
  return `${yil}-${String(ay).padStart(2, '0')}`
}

export function oncekiDonem(donem: string): string {
  const d = donemAyristir(donem)
  if (!d) throw new Error(`Geçersiz dönem: ${donem}`)
  return d.ay === 1 ? donemAnahtari(d.yil - 1, 12) : donemAnahtari(d.yil, d.ay - 1)
}

/** "2026 ARALIK" biçiminde başlık */
export function donemAdi(donem: string): string {
  const d = donemAyristir(donem)
  return d ? `${d.yil} ${AY_ADLARI[d.ay - 1]!.toLocaleUpperCase('tr-TR')}` : donem
}

export type Degisim = 'artti' | 'azaldi' | 'degisti' | null

/** Sayı karşılaştırması: önceki yoksa değişim yok sayılır. */
export function sayiDegisimi(yeni: number, eski: number | undefined): Degisim {
  if (eski === undefined || yeni === eski) return null
  return yeni > eski ? 'artti' : 'azaldi'
}

/** Danışman hücresi ("fatura/opsiyon") değiştiyse sarı (§5 Değişim renkleri). */
export function hucreDegisimi(yeni: string, eski: string | undefined): Degisim {
  return eski === undefined || yeni === eski ? null : 'degisti'
}

/**
 * Önceki raporu şimdikiyle hizalar: model ve danışmanlar ada göre eşleşir
 * (aradan sonra sıra ya da liste değişmiş olabilir).
 */
export function hizala(simdi: RaporAnligi, onceki: RaporAnligi) {
  const modelIndeks = new Map(onceki.modeller.map((m, i) => [m, i]))
  const danismanIndeks = new Map(onceki.rapor.danismanlar.map((d, i) => [adAnahtari(d), i]))
  return {
    model: (i: number): number | undefined => modelIndeks.get(simdi.modeller[i] ?? ''),
    danisman: (i: number): number | undefined => danismanIndeks.get(adAnahtari(simdi.rapor.danismanlar[i] ?? ''))
  }
}

export interface YilAyi {
  ay: number
  /** kapanis: ay sonu kaydı; guncel: henüz kapatılmamış içinde bulunulan ay; null: veri yok */
  kaynak: 'kapanis' | 'guncel' | null
  satis: SubeIkilisi
  opsiyon: SubeIkilisi
  bosta: SubeIkilisi
  netStok: SubeIkilisi
}

export interface YilOzeti {
  yil: number
  aylar: YilAyi[]
  /** Yıl içi satış (fatura) toplamı: ayların satışları toplanır */
  satis: SubeIkilisi
  modeller: { ad: string; altunizade: number; bodrum: number; toplam: number }[]
  danismanlar: { ad: string; sube: 'ALTUNIZADE' | 'BODRUM'; fatura: number }[]
  /** Verisi olan ay sayısı */
  ayAdedi: number
}

const sifir = (): SubeIkilisi => ({ altunizade: 0, bodrum: 0, toplam: 0 })

/**
 * Yıl özeti. Her ay sayfasındaki satış o ayın faturasıdır; yıl satışı ayların toplamıdır.
 * Opsiyon / boşta / net stok ay sonu anlık değerleridir (toplanmaz).
 */
export function yilOzetiHesapla(yil: number, aylar: { ay: number; kaynak: 'kapanis' | 'guncel'; anlik: RaporAnligi }[]): YilOzeti {
  const ayMap = new Map(aylar.map((a) => [a.ay, a]))
  const satis = sifir()
  const modeller = new Map<string, { ad: string; altunizade: number; bodrum: number; toplam: number }>()
  const danismanlar = new Map<string, { ad: string; sube: 'ALTUNIZADE' | 'BODRUM'; fatura: number }>()

  const sonuc: YilAyi[] = []
  for (let ay = 1; ay <= 12; ay++) {
    const a = ayMap.get(ay)
    if (!a) {
      sonuc.push({ ay, kaynak: null, satis: sifir(), opsiyon: sifir(), bosta: sifir(), netStok: sifir() })
      continue
    }
    const g = a.anlik.rapor.genelStok
    sonuc.push({ ay, kaynak: a.kaynak, satis: g.toplamSatis, opsiyon: g.toplamOpsiyon, bosta: g.toplamBosta, netStok: g.netStok })
    satis.altunizade += g.toplamSatis.altunizade
    satis.bodrum += g.toplamSatis.bodrum
    satis.toplam += g.toplamSatis.toplam

    a.anlik.rapor.genel.satirlar.forEach((s, i) => {
      const ad = a.anlik.modeller[i] ?? `Model ${i + 1}`
      const m = modeller.get(ad) ?? { ad, altunizade: 0, bodrum: 0, toplam: 0 }
      m.altunizade += s.altunizadeSatis
      m.bodrum += s.bodrumSatis
      m.toplam += s.altunizadeSatis + s.bodrumSatis
      modeller.set(ad, m)
    })
    const ekle = (ad: string, sube: 'ALTUNIZADE' | 'BODRUM', fatura: number) => {
      const k = `${sube}|${adAnahtari(ad)}`
      const d = danismanlar.get(k) ?? { ad, sube, fatura: 0 }
      d.fatura += fatura
      danismanlar.set(k, d)
    }
    a.anlik.rapor.danismanlar.forEach((ad, i) => ekle(ad, 'ALTUNIZADE', a.anlik.rapor.genel.toplam.danisman[i]?.fatura ?? 0))
    for (const d of a.anlik.rapor.bodrumDanismanlari ?? []) ekle(d.ad, 'BODRUM', d.fatura)
  }

  return {
    yil,
    aylar: sonuc,
    satis,
    modeller: [...modeller.values()],
    danismanlar: [...danismanlar.values()].filter((d) => d.fatura > 0).sort((x, y) => y.fatura - x.fatura),
    ayAdedi: aylar.length
  }
}
