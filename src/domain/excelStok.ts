import type { AracGirdisi, AracKanali, AtlananKayit, Durum, ModelKurali, Sube } from '../shared/arac'
import { VARSAYILAN_MODEL_KURALLARI } from '../shared/arac'
import { modelGrubuBul } from './modelGrubu'
import { bosluklariSadelestir, baslikAnahtari, modelAnahtari } from './metin'

/**
 * Excel stok sayfasının araçlara dönüştürülmesi (IS-KURALLARI §1–4, §7).
 * Excel'e bağımlı değildir: girdi, sayfanın sade bir ızgara kopyasıdır.
 */

export interface Hucre {
  /** Hücrenin değeri (formülse hesaplanmış sonucu). Tarihler ISO metni olarak gelir. */
  v: string | number | boolean | null
  tarih?: boolean
  formul?: boolean
  /** Düz dolgu rengi, 'RRGGBB' (büyük harf) */
  renk?: string
}

/** satır → sütun → hücre (1 tabanlı, Excel'deki gibi) */
export type Izgara = Record<number, Record<number, Hucre>>

export class AyristirmaHatasi extends Error {}

export interface AyristirmaSonucu {
  araclar: AracGirdisi[]
  atlananlar: AtlananKayit[]
  stokBitisSatiri: number
  primKalemleri: string[]
}

/** Dolgu rengi → durum. Her iki şube dosyası için aynı tolerans (§1). */
export function renktenDurum(renk: string | undefined): Durum | null {
  switch ((renk ?? '').toUpperCase()) {
    case 'FF0000':
    case 'C00000':
      return 'SATIS'
    case 'FFFF00':
      return 'OPSIYON'
    case '00B050':
    case '92D050':
      return 'BOSTA'
    default:
      return null
  }
}

export function metin(h: Hucre | undefined): string | null {
  if (!h || h.v === null || h.v === undefined) return null
  const s = bosluklariSadelestir(String(h.v))
  return s === '' ? null : s
}

export function sayi(h: Hucre | undefined): number | null {
  if (!h || h.v === null || h.v === '' || h.tarih) return null
  if (typeof h.v === 'number') return Number.isFinite(h.v) ? h.v : null
  if (typeof h.v === 'string') {
    const t = h.v.trim().replace(/\./g, '').replace(',', '.')
    const n = Number(t)
    return t !== '' && Number.isFinite(n) ? n : null
  }
  return null
}

export function kurus(h: Hucre | undefined): number | null {
  const n = sayi(h)
  return n === null ? null : Math.round(n * 100)
}

export function tarih(h: Hucre | undefined): string | null {
  if (!h || !h.tarih || typeof h.v !== 'string') return null
  return h.v.slice(0, 10)
}

/** Başlık satırındaki sütunları anahtarlarıyla bulur. */
function basliklar(satir: Record<number, Hucre> | undefined): Map<string, number> {
  const m = new Map<string, number>()
  for (const [sutun, h] of Object.entries(satir ?? {})) {
    const s = metin(h)
    if (s) {
      const k = baslikAnahtari(s)
      if (!m.has(k)) m.set(k, Number(sutun))
    }
  }
  return m
}

function sutunBul(m: Map<string, number>, ...adaylar: string[]): number | null {
  for (const a of adaylar) {
    const s = m.get(a)
    if (s !== undefined) return s
  }
  return null
}

export function satirBul(izgara: Izgara, anahtar: string, sutun = 1): number[] {
  const bulunan: number[] = []
  for (const [satir, hucreler] of Object.entries(izgara)) {
    const s = metin(hucreler[sutun])
    if (s && baslikAnahtari(s) === anahtar) bulunan.push(Number(satir))
  }
  return bulunan.sort((a, b) => a - b)
}

export function stokSayfasiniAyristir(
  izgara: Izgara,
  sube: Sube = 'ALTUNIZADE',
  kurallar: readonly ModelKurali[] = VARSAYILAN_MODEL_KURALLARI
): AyristirmaSonucu {
  const b1 = basliklar(izgara[1])
  const b2 = basliklar(izgara[2])

  const zorunlu = {
    model: sutunBul(b1, 'ARACMODELI'),
    sasi: sutunBul(b1, 'SASINO'),
    kanal: sutunBul(b1, 'ABPORTAL'),
    satici: sutunBul(b1, 'SATICI')
  }
  const eksik = Object.entries(zorunlu)
    .filter(([, s]) => s === null)
    .map(([ad]) => ({ model: 'Araç Modeli', sasi: 'Şasi No', kanal: 'Ab-Portal', satici: 'Satıcı' })[ad])
  if (eksik.length) {
    throw new AyristirmaHatasi(`Sayfada şu başlıklar bulunamadı: ${eksik.join(', ')}. Doğru sayfayı seçtiğinizden emin olun.`)
  }
  const s = zorunlu as Record<keyof typeof zorunlu, number>

  const bitis = satirBul(izgara, 'STOKBITISI')
  if (bitis.length === 0) throw new AyristirmaHatasi('Sayfada "STOK BİTİŞİ" satırı bulunamadı.')
  if (bitis.length > 1) throw new AyristirmaHatasi(`Sayfada birden fazla "STOK BİTİŞİ" satırı var (satır ${bitis.join(', ')}).`)
  const stokBitisSatiri = bitis[0]!
  const panel = satirBul(izgara, 'AYLIKSTOKYONETIMPANELI')[0] ?? null

  const otv = sutunBul(b1, 'OTVORANI')
  const c = {
    odemeTuru: sutunBul(b1, 'ODEMETURU'),
    tahsis: sutunBul(b1, 'TAHSIS'),
    animasyon: sutunBul(b1, 'ANIMASYON'),
    dusumAyi: sutunBul(b1, 'DUSUMAYI'),
    faturaTarihi: sutunBul(b1, 'FATURATARIHI'),
    faturaTutari: sutunBul(b1, 'FATURATUTARI'),
    yil: sutunBul(b1, 'YILI'),
    renk: sutunBul(b1, 'ARACRENGI'),
    kredi: sutunBul(b1, 'KREDI'),
    po: sutunBul(b1, 'POTUTARI'),
    katilim: sutunBul(b1, 'TAHMINIGELECEKKATILIM'),
    not: sutunBul(b1, 'NOT'),
    uygulama: sutunBul(b1, 'YAPILACAKUYGULAMA'),
    islemBaslama: sutunBul(b1, 'ISLEMEBASLAMATARIHI'),
    odemeTutari: sutunBul(b1, 'ODEMETUTARI'),
    musteri: sutunBul(b1, 'MUSTERIADI'),
    lokasyon: sutunBul(b1, 'LOKASYON'),
    marj: sutunBul(b2, 'SSIBKRISTURNMARJI'),
    anahtarTeslim: sutunBul(b2, 'ANAHTARTESLIMFIYATI'),
    kasko: sutunBul(b2, 'KASKODEGERI')
  }

  // Prim kalemleri: "Kampanya Katılımı" ile "Toplam Prim" arasındaki sütunlar (§7)
  const primBas = sutunBul(b1, 'KAMPANYAKATILIMI')
  const primSon = sutunBul(b1, 'TOPLAMPRIM')
  const primSutunlari: { sutun: number; ad: string }[] = []
  if (primBas !== null && primSon !== null) {
    for (let k = primBas; k < primSon; k++) {
      const ad = metin(izgara[1]?.[k])
      if (ad) primSutunlari.push({ sutun: k, ad })
    }
  }

  const araclar: AracGirdisi[] = []
  const atlananlar: AtlananKayit[] = []
  const sasiSatiri = new Map<string, number>()

  for (let r = 3; r < stokBitisSatiri; r++) {
    const satir = izgara[r]
    if (!satir) continue
    const model = metin(satir[s.model])
    if (!model) continue

    const kanalMetni = (metin(satir[s.kanal]) ?? '').toUpperCase()
    const danisman = metin(satir[s.satici])
    const sasi = metin(satir[s.sasi])
    const grup = modelGrubuBul(model, kurallar)
    const durum = renktenDurum(satir[s.model]?.renk)

    const nedenler: string[] = []
    if (grup < 0) nedenler.push('Model eşleşmedi')
    if (kanalMetni !== 'AB' && kanalMetni !== 'PORTAL') nedenler.push('AB/PORTAL eşleşmedi')
    if (!durum) nedenler.push('Renk eşleşmedi')
    if (!sasi) nedenler.push('Şasi boş')
    else if (sasiSatiri.has(modelAnahtari(sasi))) {
      nedenler.push(`Tekrar eden şasi (satır ${sasiSatiri.get(modelAnahtari(sasi))})`)
    }

    if (nedenler.length) {
      atlananlar.push({ satir: r, model, kanal: kanalMetni, danisman: danisman ?? '', neden: nedenler.join('; ') })
      continue
    }
    sasiSatiri.set(modelAnahtari(sasi!), r)

    const h = (k: number | null): Hucre | undefined => (k === null ? undefined : satir[k])
    const otvHucre = h(otv)
    const yil = sayi(h(c.yil))

    araclar.push({
      satir: r,
      bolum: panel !== null && r > panel ? 2 : 1,
      sasi: modelAnahtari(sasi!),
      sube,
      kanal: kanalMetni as AracKanali,
      durum: durum!,
      modelMetni: model,
      modelGrubuSira: grup,
      modelYili: yil === null ? null : Math.trunc(yil),
      renk: metin(h(c.renk)),
      danismanAdi: danisman,
      musteriAdi: metin(h(c.musteri)),
      odemeTuru: metin(h(c.odemeTuru)),
      tahsis: metin(h(c.tahsis)),
      animasyonDonemi: metin(h(c.animasyon)),
      dusumAyi: metin(h(c.dusumAyi)),
      faturaTarihi: tarih(h(c.faturaTarihi)),
      faturaTutariKurus: kurus(h(c.faturaTutari)),
      fiyat1: otv === null ? null : sayi(satir[otv + 1]),
      fiyat2: otv === null ? null : sayi(satir[otv + 2]),
      fiyat3: otv === null ? null : sayi(satir[otv + 3]),
      kredi: metin(h(c.kredi)),
      poTutariKurus: kurus(h(c.po)),
      tahminiKatilimKurus: kurus(h(c.katilim)),
      notlar: metin(h(c.not)),
      yapilacakUygulama: metin(h(c.uygulama)),
      islemBaslamaTarihi: tarih(h(c.islemBaslama)),
      odemeTutariKurus: kurus(h(c.odemeTutari)),
      lokasyon: metin(h(c.lokasyon)),
      marjYuzde: sayi(h(c.marj)),
      anahtarTeslimKurus: kurus(h(c.anahtarTeslim)),
      kaskoDegeriKurus: kurus(h(c.kasko)),
      otvOraniElle: otvHucre && !otvHucre.formul ? sayi(otvHucre) : null,
      aracMaliyetiKurus: null,
      primler: primSutunlari
        .map((p) => ({ kalem: p.ad, tutarKurus: kurus(satir[p.sutun]) ?? 0 }))
        .filter((p) => p.tutarKurus !== 0)
    })
  }

  return { araclar, atlananlar, stokBitisSatiri, primKalemleri: primSutunlari.map((p) => p.ad) }
}

/** "2026 ARALIK STOK" biçimindeki sayfa adlarından en yenisini seçer. */
export const AYLAR = ['OCAK', 'SUBAT', 'MART', 'NISAN', 'MAYIS', 'HAZIRAN', 'TEMMUZ', 'AGUSTOS', 'EYLUL', 'EKIM', 'KASIM', 'ARALIK']

export function stokSayfasiDonemi(ad: string): { yil: number; ay: number } | null {
  const m = /^(\d{4})\s+(\S+)\s+STOK$/u.exec(bosluklariSadelestir(ad).toLocaleUpperCase('tr-TR'))
  if (!m) return null
  const ay = AYLAR.indexOf(baslikAnahtari(m[2]!))
  return ay < 0 ? null : { yil: Number(m[1]), ay: ay + 1 }
}

export function enYeniStokSayfasi(adlar: string[]): string | null {
  let en: { ad: string; k: number } | null = null
  for (const ad of adlar) {
    const d = stokSayfasiDonemi(ad)
    if (d && (!en || d.yil * 100 + d.ay > en.k)) en = { ad, k: d.yil * 100 + d.ay }
  }
  return en?.ad ?? null
}
