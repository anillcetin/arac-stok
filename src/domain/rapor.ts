import type { AracKanali, Durum, Sube } from '../shared/arac'
import { adAnahtari } from './metin'

/**
 * Aylık model ve danışman raporu (IS-KURALLARI §5). Saf hesap; veritabanı bilmez.
 * Excel'deki AylikRaporGuncelle + BostaAracTablosu + AylikRaporVeGenelOzet karşılığı.
 */

export interface RaporAraci {
  sube: Sube
  kanal: AracKanali
  durum: Durum
  modelGrubuSira: number
  danisman: string | null
}

export interface FaturaOpsiyon {
  fatura: number
  opsiyon: number
}

export interface ModelSatiri {
  danisman: FaturaOpsiyon[]
  altunizadeSatis: number
  bodrumSatis: number
  altunizadeOpsiyon: number
  bodrumOpsiyon: number
  toplam: number
}

export interface RaporTablosu {
  satirlar: ModelSatiri[]
  toplam: ModelSatiri
}

export interface BostaSatiri {
  altunizade: number
  bodrum: number
  toplam: number
}

export interface BostaTablosu {
  satirlar: BostaSatiri[]
  toplam: BostaSatiri
}

export interface SubeIkilisi {
  altunizade: number
  bodrum: number
  toplam: number
}

export interface GenelStokOzeti {
  abSatis: SubeIkilisi
  portalSatis: SubeIkilisi
  toplamSatis: SubeIkilisi
  abOpsiyon: SubeIkilisi
  portalOpsiyon: SubeIkilisi
  toplamOpsiyon: SubeIkilisi
  abBosta: SubeIkilisi
  portalBosta: SubeIkilisi
  toplamBosta: SubeIkilisi
  /** opsiyon + boşta (satışlar hariç) */
  netStok: SubeIkilisi
}

export interface AylikRapor {
  danismanlar: string[]
  genel: RaporTablosu
  ab: RaporTablosu
  portal: RaporTablosu
  bostaAb: BostaTablosu
  bostaPortal: BostaTablosu
  genelStok: GenelStokOzeti
  /** Altunizade'de satış/opsiyonu olup danışman listesinde bulunmayan araç sayısı */
  danismaniEslesmeyen: number
  /** Danışman satış özeti, Bodrum bölümü (IS-KURALLARI §6): dosyadaki danışman adlarıyla; boşsa "DANIŞMAN BELİRSİZ" */
  bodrumDanismanlari: DanismanOzeti[]
  bodrumDanismanToplam: Omit<DanismanOzeti, 'ad'>
}

export interface DanismanOzeti {
  ad: string
  fatura: number
  opsiyon: number
  toplam: number
}

export const DANISMAN_BELIRSIZ = 'DANIŞMAN BELİRSİZ'

function bosModelSatiri(n: number): ModelSatiri {
  return {
    danisman: Array.from({ length: n }, () => ({ fatura: 0, opsiyon: 0 })),
    altunizadeSatis: 0,
    bodrumSatis: 0,
    altunizadeOpsiyon: 0,
    bodrumOpsiyon: 0,
    toplam: 0
  }
}

function tabloTopla(satirlar: ModelSatiri[], n: number): RaporTablosu {
  const toplam = bosModelSatiri(n)
  for (const s of satirlar) {
    s.toplam = s.altunizadeSatis + s.bodrumSatis + s.altunizadeOpsiyon + s.bodrumOpsiyon
    s.danisman.forEach((d, i) => {
      toplam.danisman[i]!.fatura += d.fatura
      toplam.danisman[i]!.opsiyon += d.opsiyon
    })
    toplam.altunizadeSatis += s.altunizadeSatis
    toplam.bodrumSatis += s.bodrumSatis
    toplam.altunizadeOpsiyon += s.altunizadeOpsiyon
    toplam.bodrumOpsiyon += s.bodrumOpsiyon
    toplam.toplam += s.toplam
  }
  return { satirlar, toplam }
}

function bostaTopla(satirlar: BostaSatiri[]): BostaTablosu {
  const toplam = { altunizade: 0, bodrum: 0, toplam: 0 }
  for (const s of satirlar) {
    s.toplam = s.altunizade + s.bodrum
    toplam.altunizade += s.altunizade
    toplam.bodrum += s.bodrum
    toplam.toplam += s.toplam
  }
  return { satirlar, toplam }
}

const ikili = (altunizade: number, bodrum: number): SubeIkilisi => ({ altunizade, bodrum, toplam: altunizade + bodrum })

/**
 * @param danismanlar Altunizade raporundaki danışman sütunları, sırasıyla.
 * @param grupSayisi Model grubu sayısı (rapor satırı).
 */
export function aylikRaporHesapla(araclar: readonly RaporAraci[], danismanlar: readonly string[], grupSayisi: number): AylikRapor {
  const n = danismanlar.length
  const dIndeks = new Map(danismanlar.map((d, i) => [adAnahtari(d), i]))
  const yeniTablo = () => Array.from({ length: grupSayisi }, () => bosModelSatiri(n))
  const yeniBosta = () => Array.from({ length: grupSayisi }, () => ({ altunizade: 0, bodrum: 0, toplam: 0 }))

  const tablo = { AB: yeniTablo(), PORTAL: yeniTablo() }
  const bosta = { AB: yeniBosta(), PORTAL: yeniBosta() }
  let danismaniEslesmeyen = 0
  const bodrumKisi = new Map<string, DanismanOzeti>()

  for (const a of araclar) {
    if (a.modelGrubuSira < 0 || a.modelGrubuSira >= grupSayisi) continue
    if (a.sube === 'BODRUM' && a.durum !== 'BOSTA') {
      const ad = a.danisman ? adAnahtari(a.danisman) : DANISMAN_BELIRSIZ
      const k = bodrumKisi.get(ad) ?? { ad, fatura: 0, opsiyon: 0, toplam: 0 }
      if (a.durum === 'SATIS') k.fatura++
      else k.opsiyon++
      k.toplam++
      bodrumKisi.set(ad, k)
    }
    const alt = a.sube === 'ALTUNIZADE'
    if (a.durum === 'BOSTA') {
      const s = bosta[a.kanal][a.modelGrubuSira]!
      if (alt) s.altunizade++
      else s.bodrum++
      continue
    }
    const s = tablo[a.kanal][a.modelGrubuSira]!
    const satis = a.durum === 'SATIS'
    if (alt) {
      if (satis) s.altunizadeSatis++
      else s.altunizadeOpsiyon++
      const i = a.danisman ? dIndeks.get(adAnahtari(a.danisman)) : undefined
      if (i === undefined) danismaniEslesmeyen++
      else if (satis) s.danisman[i]!.fatura++
      else s.danisman[i]!.opsiyon++
    } else if (satis) s.bodrumSatis++
    else s.bodrumOpsiyon++
  }

  const ab = tabloTopla(tablo.AB, n)
  const portal = tabloTopla(tablo.PORTAL, n)
  const genelSatirlar = ab.satirlar.map((x, m) => {
    const y = portal.satirlar[m]!
    return {
      danisman: x.danisman.map((d, i) => ({
        fatura: d.fatura + y.danisman[i]!.fatura,
        opsiyon: d.opsiyon + y.danisman[i]!.opsiyon
      })),
      altunizadeSatis: x.altunizadeSatis + y.altunizadeSatis,
      bodrumSatis: x.bodrumSatis + y.bodrumSatis,
      altunizadeOpsiyon: x.altunizadeOpsiyon + y.altunizadeOpsiyon,
      bodrumOpsiyon: x.bodrumOpsiyon + y.bodrumOpsiyon,
      toplam: 0
    }
  })
  const genel = tabloTopla(genelSatirlar, n)
  const bostaAb = bostaTopla(bosta.AB)
  const bostaPortal = bostaTopla(bosta.PORTAL)

  const abSatis = ikili(ab.toplam.altunizadeSatis, ab.toplam.bodrumSatis)
  const portalSatis = ikili(portal.toplam.altunizadeSatis, portal.toplam.bodrumSatis)
  const abOpsiyon = ikili(ab.toplam.altunizadeOpsiyon, ab.toplam.bodrumOpsiyon)
  const portalOpsiyon = ikili(portal.toplam.altunizadeOpsiyon, portal.toplam.bodrumOpsiyon)
  const abBosta = ikili(bostaAb.toplam.altunizade, bostaAb.toplam.bodrum)
  const portalBosta = ikili(bostaPortal.toplam.altunizade, bostaPortal.toplam.bodrum)
  const topla = (x: SubeIkilisi, y: SubeIkilisi) => ikili(x.altunizade + y.altunizade, x.bodrum + y.bodrum)
  const toplamOpsiyon = topla(abOpsiyon, portalOpsiyon)
  const toplamBosta = topla(abBosta, portalBosta)

  return {
    danismanlar: [...danismanlar],
    genel,
    ab,
    portal,
    bostaAb,
    bostaPortal,
    genelStok: {
      abSatis,
      portalSatis,
      toplamSatis: topla(abSatis, portalSatis),
      abOpsiyon,
      portalOpsiyon,
      toplamOpsiyon,
      abBosta,
      portalBosta,
      toplamBosta,
      netStok: topla(toplamOpsiyon, toplamBosta)
    },
    danismaniEslesmeyen,
    // Excel'deki gibi dosyada ilk görülme sırasıyla
    bodrumDanismanlari: [...bodrumKisi.values()],
    bodrumDanismanToplam: [...bodrumKisi.values()].reduce(
      (t, d) => ({ fatura: t.fatura + d.fatura, opsiyon: t.opsiyon + d.opsiyon, toplam: t.toplam + d.toplam }),
      { fatura: 0, opsiyon: 0, toplam: 0 }
    )
  }
}

/** Genel Bakış ekranı için özet (iki şube birlikte). */
export interface GenelOzet {
  toplamArac: number
  durum: Record<Durum, SubeIkilisi>
  netStok: SubeIkilisi
  kanal: Record<AracKanali, number>
  modeller: { ad: string; satis: number; opsiyon: number; bosta: number; toplam: number }[]
  danismanlar: { ad: string; sube: Sube; fatura: number; opsiyon: number; toplam: number }[]
  modelEslesmeyen: number
}

export function genelOzetHesapla(araclar: readonly RaporAraci[], grupAdlari: readonly string[]): GenelOzet {
  const durum: Record<Durum, SubeIkilisi> = {
    SATIS: ikili(0, 0),
    OPSIYON: ikili(0, 0),
    BOSTA: ikili(0, 0)
  }
  const kanal: Record<AracKanali, number> = { AB: 0, PORTAL: 0 }
  const modeller = grupAdlari.map((ad) => ({ ad, satis: 0, opsiyon: 0, bosta: 0, toplam: 0 }))
  const kisi = new Map<string, { ad: string; sube: Sube; fatura: number; opsiyon: number; toplam: number }>()
  let modelEslesmeyen = 0

  for (const a of araclar) {
    const d = durum[a.durum]
    if (a.sube === 'ALTUNIZADE') d.altunizade++
    else d.bodrum++
    d.toplam++
    kanal[a.kanal]++
    const m = modeller[a.modelGrubuSira]
    if (m) {
      if (a.durum === 'SATIS') m.satis++
      else if (a.durum === 'OPSIYON') m.opsiyon++
      else m.bosta++
      m.toplam++
    } else modelEslesmeyen++
    if (a.durum !== 'BOSTA' && a.danisman) {
      // Aynı ad iki şubede ayrı kişidir (Excel'deki danışman özeti de şube şube ayrıdır)
      const k = `${a.sube}|${adAnahtari(a.danisman)}`
      const kayit = kisi.get(k) ?? { ad: a.danisman, sube: a.sube, fatura: 0, opsiyon: 0, toplam: 0 }
      if (a.durum === 'SATIS') kayit.fatura++
      else kayit.opsiyon++
      kayit.toplam++
      kisi.set(k, kayit)
    }
  }

  return {
    toplamArac: araclar.length,
    durum,
    netStok: ikili(durum.OPSIYON.altunizade + durum.BOSTA.altunizade, durum.OPSIYON.bodrum + durum.BOSTA.bodrum),
    kanal,
    modeller,
    danismanlar: [...kisi.values()].sort((x, y) => y.toplam - x.toplam || y.fatura - x.fatura),
    modelEslesmeyen
  }
}
