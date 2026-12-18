import type { AracGirdisi, AtlananKayit, ModelKurali } from '../shared/arac'
import { VARSAYILAN_MODEL_KURALLARI } from '../shared/arac'
import { modelGrubuBul } from './modelGrubu'
import { baslikAnahtari, bosluklariSadelestir, modelAnahtari } from './metin'
import {
  AYLAR,
  AyristirmaHatasi,
  kurus,
  metin,
  renktenDurum,
  satirBul,
  sayi,
  tarih,
  type AyristirmaSonucu,
  type Hucre,
  type Izgara
} from './excelStok'

/**
 * Bodrum stok dosyasının ("2-YENİ BODRUM STOK.xlsm", ay sayfası "ARALIK-2026") okunması (IS-KURALLARI §11).
 * Excel'deki BodrumOtomatikAktar makrosunun kuralları; farkı: hatalı satır tüm okumayı durdurmaz, atlanır.
 */

// Makronun kullandığı sabit sütunlar (H, I, O, P). Başlıkla da doğrulanır.
const SUTUN = { model: 8, sasi: 9, kanal: 15, danisman: 16, fiyat1: 11, fiyat2: 12 } as const

function baslikSatiriMi(model: string): boolean {
  const k = baslikAnahtari(model)
  return k.startsWith('ARA') && k.includes('MODEL')
}

/** Ara başlık satırlarının ("ARAÇ MODELİ") birleşimi: her sütun için ilk dolu başlık. */
function sutunAdlari(izgara: Izgara, satirlar: number[]): Map<number, string> {
  const adlar = new Map<number, string>()
  for (const r of satirlar) {
    for (const [c, h] of Object.entries(izgara[r] ?? {})) {
      const ad = metin(h)
      if (ad && !adlar.has(Number(c))) adlar.set(Number(c), ad)
    }
  }
  return adlar
}

export function bodrumSayfasiniAyristir(
  izgara: Izgara,
  kurallar: readonly ModelKurali[] = VARSAYILAN_MODEL_KURALLARI
): AyristirmaSonucu {
  const ilk = izgara[1] ?? {}
  const h = (c: number): string => baslikAnahtari(metin(ilk[c]) ?? '')
  if (h(SUTUN.model) !== 'ARACMODELI' || h(SUTUN.sasi) !== 'SASINO' || !h(SUTUN.danisman).startsWith('DANISMAN')) {
    throw new AyristirmaHatasi(
      'Bodrum sayfasının düzeni beklenenden farklı (H: Araç Modeli, I: Şasi No, P: Danışman olmalı). Doğru sayfayı seçtiğinizden emin olun.'
    )
  }

  const bitis = satirBul(izgara, 'STOKBITISI')
  if (bitis.length === 0) throw new AyristirmaHatasi('Sayfada "STOK BİTİŞİ" satırı bulunamadı.')
  if (bitis.length > 1) throw new AyristirmaHatasi(`Sayfada birden fazla "STOK BİTİŞİ" satırı var (satır ${bitis.join(', ')}).`)
  const stokBitisSatiri = bitis[0]!
  if (stokBitisSatiri < 3) throw new AyristirmaHatasi('"STOK BİTİŞİ" satırı geçersiz.')

  const baslikSatirlari = [1]
  for (let r = 2; r < stokBitisSatiri; r++) {
    const m = metin(izgara[r]?.[SUTUN.model])
    if (m && baslikSatiriMi(m)) baslikSatirlari.push(r)
  }
  const adlar = sutunAdlari(izgara, baslikSatirlari)
  const sutun = (...anahtarlar: string[]): number | null => {
    for (const [c, ad] of adlar) if (anahtarlar.includes(baslikAnahtari(ad))) return c
    return null
  }
  const c = {
    odemeTuru: sutun('ODEMETIPI', 'ODEMETURU'),
    animasyon: sutun('ANIMASYON'),
    satisAyi: sutun('SATISAYI'),
    tahsis: sutun('TAHSIS'),
    faturaTarihi: sutun('FATURATARIHI'),
    faturaTutari: sutun('FATURATUTARI'),
    yil: sutun('YILI'),
    renk: sutun('ARACRENGI'),
    odemeNotu: sutun('ODEMEYADATARIHI'),
    musteri: sutun('MUSTERIADI'),
    otv: sutun('OTV'),
    hasar: sutun('HASARDURUMU'),
    lokasyon: sutun('LOKASYON'),
    // Dosyada "ARAÇ MAALİYETİ" yazıyor
    maliyet: sutun('ARACMALIYETI', 'ARACMAALIYETI')
  }

  // Prim kalemleri: "Kampanya Katılımı" ile "Toplam Prim" arası (§7)
  const primBas = sutun('KAMPANYAKATILIMI')
  const primSon = sutun('TOPLAMPRIM')
  const primSutunlari: { sutun: number; ad: string }[] = []
  if (primBas !== null && primSon !== null) {
    for (let k = primBas; k < primSon; k++) {
      const ad = adlar.get(k)
      if (ad) primSutunlari.push({ sutun: k, ad: bosluklariSadelestir(ad) })
    }
  }

  const araclar: AracGirdisi[] = []
  const atlananlar: AtlananKayit[] = []
  const sasiSatiri = new Map<string, number>()

  for (let r = 2; r < stokBitisSatiri; r++) {
    const satir = izgara[r]
    if (!satir) continue
    const model = metin(satir[SUTUN.model])
    const sasi = metin(satir[SUTUN.sasi])
    if (!model && !sasi) continue
    if (model && baslikSatiriMi(model)) continue

    const kanalMetni = (metin(satir[SUTUN.kanal]) ?? '').toUpperCase()
    const danismanMetni = metin(satir[SUTUN.danisman])
    const grup = model ? modelGrubuBul(model, kurallar) : -1
    const durum = renktenDurum(satir[SUTUN.model]?.renk)

    const nedenler: string[] = []
    if (!model) nedenler.push('Model boş')
    else if (grup < 0) nedenler.push('Model eşleşmedi')
    if (!sasi) nedenler.push('Şasi boş')
    else if (sasiSatiri.has(modelAnahtari(sasi))) {
      nedenler.push(`Tekrar eden şasi (satır ${sasiSatiri.get(modelAnahtari(sasi))})`)
    }
    if (kanalMetni !== 'AB' && kanalMetni !== 'PORTAL') nedenler.push('AB/PORTAL eşleşmedi')
    if (!durum) nedenler.push('Renk eşleşmedi')

    if (nedenler.length) {
      atlananlar.push({ satir: r, model: model ?? '', kanal: kanalMetni, danisman: danismanMetni ?? '', neden: nedenler.join('; ') })
      continue
    }
    sasiSatiri.set(modelAnahtari(sasi!), r)

    const hc = (k: number | null): Hucre | undefined => (k === null ? undefined : satir[k])
    const yil = sayi(hc(c.yil))
    // Danışman yalnızca satış/opsiyonda anlamlıdır; boştaki araçta P sütunu not olarak tutulur ("SATILAMAZ" gibi).
    const danismanAdi = durum === 'BOSTA' ? null : danismanMetni
    const notParcalari = [
      ['Satış ayı', metin(hc(c.satisAyi))],
      ['Ödeme / tarih', metin(hc(c.odemeNotu))],
      // "ÖTV" başlıklı sütun açıklama tutuyor (ödeme notu gibi); hesaba girmez
      ['Açıklama', metin(hc(c.otv))],
      ['Hasar', metin(hc(c.hasar))],
      ['Danışman sütunu', durum === 'BOSTA' ? danismanMetni : null]
    ].filter((p): p is [string, string] => !!p[1])

    araclar.push({
      satir: r,
      bolum: 1,
      sasi: modelAnahtari(sasi!),
      sube: 'BODRUM',
      kanal: kanalMetni as AracGirdisi['kanal'],
      durum: durum!,
      modelMetni: model!,
      modelGrubuSira: grup,
      modelYili: yil === null ? null : Math.trunc(yil),
      renk: metin(hc(c.renk)),
      danismanAdi,
      musteriAdi: metin(hc(c.musteri)),
      odemeTuru: metin(hc(c.odemeTuru)),
      tahsis: metin(hc(c.tahsis)),
      animasyonDonemi: metin(hc(c.animasyon)),
      dusumAyi: null,
      faturaTarihi: tarih(hc(c.faturaTarihi)),
      faturaTutariKurus: kurus(hc(c.faturaTutari)),
      fiyat1: sayi(satir[SUTUN.fiyat1]),
      fiyat2: sayi(satir[SUTUN.fiyat2]),
      fiyat3: null,
      kredi: null,
      poTutariKurus: null,
      tahminiKatilimKurus: null,
      notlar: notParcalari.length ? notParcalari.map(([a, d]) => `${a}: ${d}`).join(' · ') : null,
      yapilacakUygulama: null,
      islemBaslamaTarihi: null,
      odemeTutariKurus: null,
      lokasyon: metin(hc(c.lokasyon)),
      marjYuzde: null,
      anahtarTeslimKurus: null,
      kaskoDegeriKurus: null,
      otvOraniElle: null,
      aracMaliyetiKurus: kurus(hc(c.maliyet)),
      primler: primSutunlari
        .map((p) => ({ kalem: p.ad, tutarKurus: kurus(satir[p.sutun]) ?? 0 }))
        .filter((p) => p.tutarKurus !== 0)
    })
  }

  return { araclar, atlananlar, stokBitisSatiri, primKalemleri: primSutunlari.map((p) => p.ad) }
}

/** "ARALIK-2026" (eski: "ARALIK STOK-2023") biçimindeki Bodrum ay sayfası adı. */
export function bodrumSayfasiDonemi(ad: string): { yil: number; ay: number } | null {
  const m = /^(.+?)\s*-\s*(\d{4})$/u.exec(bosluklariSadelestir(ad))
  if (!m) return null
  const ayAdi = baslikAnahtari(m[1]!).replace(/STOK$/, '')
  const ay = AYLAR.indexOf(ayAdi === 'MAR' ? 'MART' : ayAdi)
  return ay < 0 ? null : { yil: Number(m[2]), ay: ay + 1 }
}

/** Bodrum ay sayfaları, en yeniden eskiye. */
export function bodrumAySayfalari(adlar: string[]): string[] {
  return adlar
    .map((ad) => ({ ad, d: bodrumSayfasiDonemi(ad) }))
    .filter((x): x is { ad: string; d: { yil: number; ay: number } } => x.d !== null)
    .sort((a, b) => b.d.yil * 100 + b.d.ay - (a.d.yil * 100 + a.d.ay))
    .map((x) => x.ad)
}
