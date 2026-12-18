/**
 * Araç maliyet, ÖTV ve kâr hesabı (IS-KURALLARI §16). `Sade_OTV_Renkli.xlsx` hesap sayfasının birebir karşılığı;
 * hücre adları yorumlarda. Tüm tutarlar kuruş (tam sayı); Excel'deki ROUND(…, 2) = kuruşa yuvarlama.
 * Saf hesap: veritabanı ve arayüzden bağımsız.
 */

export interface OtvDilimi {
  /** Üst sınır, kuruş (bu tutar dahil) */
  sinirKurus: number
  oran: number
}

export interface MaliyetAyarlari {
  kdv: number
  noter: number
  /** Katılımın matrahtan düşülebilecek en çok oranı (alış fiyatının yüzdesi) */
  katilimSiniri: number
  /** Artan sınırlarla; son dilimin üstü `ustOran` */
  dilimler: OtvDilimi[]
  ustOran: number
  /** Tüm araçlarda aynı; araçta girilmez */
  ekpKurus: number
  /** Yeni araca hazır gelen değerler (araçta değiştirilebilir) */
  varsayilanMusavirlikKurus: number
  varsayilanPerakendePrimi: number
  varsayilanBayiKalitePrimi: number
  varsayilanRisturn: number
}

export const VARSAYILAN_MALIYET_AYARLARI: MaliyetAyarlari = {
  kdv: 0.2,
  noter: 0.002,
  katilimSiniri: 0.1,
  dilimler: [
    { sinirKurus: 65_000_000, oran: 0.7 },
    { sinirKurus: 90_000_000, oran: 0.75 },
    { sinirKurus: 110_000_000, oran: 0.8 },
    { sinirKurus: 165_000_000, oran: 0.9 }
  ],
  ustOran: 1,
  ekpKurus: 79_100,
  varsayilanMusavirlikKurus: 515_000,
  varsayilanPerakendePrimi: 0.03,
  varsayilanBayiKalitePrimi: 0.01,
  varsayilanRisturn: 0.015
}

/**
 * Eski kayıtlı ayarları (17.12.2026 öncesi) yeni biçime çevirir: Excel'deki "Bandrol" satırı aslında müşavirlikti,
 * prim oranları artık araçta tutuluyor, asgari ÖTV tutarı yok.
 */
export function maliyetAyarlariniOku(kayitli: Record<string, unknown>): MaliyetAyarlari {
  const s = (k: string) => (typeof kayitli[k] === 'number' ? (kayitli[k] as number) : undefined)
  const v = VARSAYILAN_MALIYET_AYARLARI
  return {
    kdv: s('kdv') ?? v.kdv,
    noter: s('noter') ?? v.noter,
    katilimSiniri: s('katilimSiniri') ?? v.katilimSiniri,
    dilimler: Array.isArray(kayitli['dilimler']) ? (kayitli['dilimler'] as OtvDilimi[]) : v.dilimler,
    ustOran: s('ustOran') ?? v.ustOran,
    ekpKurus: s('ekpKurus') ?? s('varsayilanEkpKurus') ?? v.ekpKurus,
    varsayilanMusavirlikKurus: s('varsayilanMusavirlikKurus') ?? s('varsayilanBandrolKurus') ?? v.varsayilanMusavirlikKurus,
    varsayilanPerakendePrimi: s('varsayilanPerakendePrimi') ?? s('perakendePrimi') ?? v.varsayilanPerakendePrimi,
    varsayilanBayiKalitePrimi: s('varsayilanBayiKalitePrimi') ?? s('bayiKalitePrimi') ?? v.varsayilanBayiKalitePrimi,
    varsayilanRisturn: s('varsayilanRisturn') ?? s('risturn') ?? v.varsayilanRisturn
  }
}

/** Bir aracın hesap girdileri. Oranlar yüzde (3 = %3). */
export interface MaliyetGirdisi {
  /** Nissan alış fiyatı = stok Excel'indeki "Fatura Tutarı" (G) */
  alisKurus: number | null
  /** Distribütör katılımı = prim (katılım) kalemleri + PO tutarı; elle girilmez (bkz. katilimToplami) */
  katilimKurus: number | null
  anahtarTeslimKurus: number | null
  kaskoKurus: number | null
  mtvKurus: number | null
  musavirlikKurus: number | null
  perakendePrimiYuzde: number | null
  bayiKalitePrimiYuzde: number | null
  risturnYuzde: number | null
  /** Elle verilen ÖTV oranı (%; ör. ticari araçta 4). Verilirse dilim yerine bu oran kullanılır, barem denetimi yapılmaz. */
  otvOraniElle: number | null
}

/** Stok Excel'indeki "Toplam Prim" (AN) = SUM(AA:AM) + PO tutarı (R). */
export function katilimToplami(primler: readonly { tutarKurus: number }[], poTutariKurus: number | null): number {
  return primler.reduce((t, p) => t + p.tutarKurus, 0) + (poTutariKurus ?? 0)
}

export interface MaliyetSonucu {
  /** Girilmemiş zorunlu bilgiler; doluysa hesap yapılmaz ve tutarlar null */
  eksik: string[]
  /** Hesap yapıldı ama satış ÖTV'si geçersiz (Excel'de boş + kırmızı) */
  uyarilar: string[]
  netAlis: number | null // E4
  sinirdanKalan: number | null // E5
  asgariMatrah: number | null // E6
  toplamMasraf: number | null // E7
  faturaBedeli: number | null // E8
  kdvMatrahi: number | null // E9
  satisOtvOrani: number | null // E10
  geriMatrah: number | null // E11
  nihaiMatrah: number | null // E12
  satisOtv: number | null // E14
  netSatis: number | null // E15
  normalKar: number | null // E16
  risturnHaricKar: number | null // E17
  tumPrimlerDahilKar: number | null // E18
  alisOtvOrani: number | null // E19
  toplamMaliyet: number | null // E20
}

/** Excel ROUND: yarım değerler sıfırdan uzağa; kayan nokta hatası 15 basamakta temizlenir. */
export function yuvarla(x: number): number {
  const m = Math.round(Number(Math.abs(x).toPrecision(15)))
  return x < 0 ? -m : m
}

/** Matraha göre dilim oranı (E19 ve barem kontrolü). */
export function dilimOrani(matrahKurus: number, a: MaliyetAyarlari): number {
  for (const d of a.dilimler) if (matrahKurus <= d.sinirKurus) return d.oran
  return a.ustOran
}

/** ÖTV dahil tutara göre oran (E10): sınır × (1 + oran). */
function dahilDilimOrani(tutarKurus: number, a: MaliyetAyarlari): number {
  for (const d of a.dilimler) if (tutarKurus <= d.sinirKurus * (1 + d.oran)) return d.oran
  return a.ustOran
}

const BOS: Omit<MaliyetSonucu, 'eksik' | 'uyarilar'> = {
  netAlis: null, sinirdanKalan: null, asgariMatrah: null, toplamMasraf: null, faturaBedeli: null, kdvMatrahi: null,
  satisOtvOrani: null, geriMatrah: null, nihaiMatrah: null, satisOtv: null, netSatis: null, normalKar: null,
  risturnHaricKar: null, tumPrimlerDahilKar: null, alisOtvOrani: null, toplamMaliyet: null
}

export function maliyetHesapla(g: MaliyetGirdisi, a: MaliyetAyarlari = VARSAYILAN_MALIYET_AYARLARI): MaliyetSonucu {
  const eksik: string[] = []
  if (!g.alisKurus || g.alisKurus <= 0) eksik.push('Fatura tutarı (Nissan alış)')
  if (!g.anahtarTeslimKurus || g.anahtarTeslimKurus <= 0) eksik.push('Anahtar teslim fiyatı')
  if (g.kaskoKurus === null) eksik.push('Kasko değeri')
  if (g.mtvKurus === null) eksik.push('MTV')
  if (g.musavirlikKurus === null) eksik.push('Müşavirlik')
  if (g.perakendePrimiYuzde === null) eksik.push('Perakende primi oranı')
  if (g.bayiKalitePrimiYuzde === null) eksik.push('Bayi kalite primi oranı')
  if (g.risturnYuzde === null) eksik.push('Risturn oranı')
  if (eksik.length) return { ...BOS, eksik, uyarilar: [] }

  const alis = g.alisKurus!
  const katilim = g.katilimKurus ?? 0
  const anahtarTeslim = g.anahtarTeslimKurus!
  const kasko = g.kaskoKurus!
  const elle = g.otvOraniElle === null ? null : g.otvOraniElle / 100
  const primOrani = (g.perakendePrimiYuzde! + g.bayiKalitePrimiYuzde!) / 100
  const risturn = g.risturnYuzde! / 100

  const netAlis = yuvarla(alis - katilim) // E4
  const sinirdanKalan = yuvarla(alis * a.katilimSiniri - katilim) // E5
  const asgariMatrah = yuvarla(alis - Math.min(Math.max(katilim, 0), alis * a.katilimSiniri)) // E6
  const toplamMasraf = yuvarla(g.mtvKurus! + a.ekpKurus + g.musavirlikKurus! + kasko * a.noter) // E7
  const faturaBedeli = anahtarTeslim - toplamMasraf // E8
  const kdvMatrahi = yuvarla(faturaBedeli / (1 + a.kdv)) // E9
  const alisOtvOrani = elle ?? dilimOrani(asgariMatrah, a) // E19
  const satisOtvOrani = elle ?? Math.max(alisOtvOrani, dahilDilimOrani(kdvMatrahi, a)) // E10
  const geriMatrah = yuvarla(kdvMatrahi / (1 + satisOtvOrani)) // E11
  const nihaiMatrah = Math.max(asgariMatrah, geriMatrah) // E12
  const otvAday = yuvarla(nihaiMatrah * satisOtvOrani)

  // E14 geçerlilik koşulları
  const uyarilar: string[] = []
  if (katilim < 0) uyarilar.push('Katılım negatif olamaz.')
  if (katilim > alis) uyarilar.push('Katılım alış fiyatından büyük olamaz.')
  if (faturaBedeli <= 0) uyarilar.push('Fatura bedeli sıfır ya da negatif (anahtar teslim fiyatı masraflardan küçük).')
  if (elle === null && dilimOrani(nihaiMatrah, a) !== satisOtvOrani) {
    uyarilar.push('Nihai matrahın ÖTV dilimi satış ÖTV oranıyla tutmuyor (fiyat dilim sınırında).')
  }
  if (kdvMatrahi < otvAday) uyarilar.push('KDV matrahı ÖTV tutarından küçük.')

  const satisOtv = uyarilar.length ? null : otvAday // E14
  const netSatis = satisOtv === null ? null : yuvarla(kdvMatrahi - satisOtv) // E15
  const normalKar = netSatis === null ? null : yuvarla(netSatis - netAlis) // E16
  const risturnHaricKar = normalKar === null ? null : yuvarla(normalKar + netAlis * primOrani) // E17
  const tumPrimlerDahilKar = risturnHaricKar === null ? null : yuvarla(risturnHaricKar + netAlis * risturn) // E18
  const toplamMaliyet = yuvarla((netAlis + yuvarla(asgariMatrah * alisOtvOrani)) * (1 + a.kdv) + toplamMasraf) // E20

  return {
    eksik: [],
    uyarilar,
    netAlis,
    sinirdanKalan,
    asgariMatrah,
    toplamMasraf,
    faturaBedeli,
    kdvMatrahi,
    satisOtvOrani,
    geriMatrah,
    nihaiMatrah,
    satisOtv,
    netSatis,
    normalKar,
    risturnHaricKar,
    tumPrimlerDahilKar,
    alisOtvOrani,
    toplamMaliyet
  }
}

export interface KatilimSiniriDurumu {
  tur: 'altinda' | 'sinirda' | 'asti'
  /** Katılımın alış fiyatına oranı (0,074 = %7,4) */
  oran: number
  sinirKurus: number
  /** altinda: sınıra kalan; asti: sınırı aşan; sinirda: 0 */
  farkKurus: number
  metin: string
}

const tlMetni = (k: number) => (k / 100).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL'
const yuzdeMetni = (o: number) => '%' + (o * 100).toLocaleString('tr-TR', { maximumFractionDigits: 2 })

/**
 * Katılımın %10 sınırına göre durumu (IS-KURALLARI §16). Alış fiyatı girildiği anda hesaplanır;
 * diğer girdiler eksik olsa da gösterilir.
 */
export function katilimSiniriDurumu(
  alisKurus: number | null,
  katilimKurus: number,
  a: MaliyetAyarlari = VARSAYILAN_MALIYET_AYARLARI
): KatilimSiniriDurumu | null {
  if (!alisKurus || alisKurus <= 0) return null
  const sinirKurus = yuvarla(alisKurus * a.katilimSiniri)
  const oran = katilimKurus / alisKurus
  const sinirAdi = yuzdeMetni(a.katilimSiniri)
  const oranMetni = `Katılım ${tlMetni(katilimKurus)}, alış fiyatının ${yuzdeMetni(oran)} oranında.`
  if (katilimKurus < sinirKurus) {
    const fark = sinirKurus - katilimKurus
    return { tur: 'altinda', oran, sinirKurus, farkKurus: fark, metin: `${oranMetni} ${sinirAdi} sınırına ${tlMetni(fark)} kaldı.` }
  }
  if (katilimKurus === sinirKurus) {
    return { tur: 'sinirda', oran, sinirKurus, farkKurus: 0, metin: `${oranMetni} ${sinirAdi} sınırına ulaştı.` }
  }
  const fark = katilimKurus - sinirKurus
  return {
    tur: 'asti',
    oran,
    sinirKurus,
    farkKurus: fark,
    metin: `${oranMetni} ${sinirAdi} sınırını ${tlMetni(fark)} aştı. Matrah hesabında katılımın yalnızca ${tlMetni(sinirKurus)} kadarı dikkate alınır.`
  }
}

export interface SubeMaliyetOzeti {
  /** Stoktaki araç */
  arac: number
  /** Maliyeti bilinen araç (Altunizade: hesaplanabilen, Bodrum: dosyada maliyeti olan) */
  maliyetli: number
  toplamMaliyetKurus: number
  /** Boştaki (satılmamış) araçların maliyeti */
  bostaMaliyetKurus: number
  /** Tüm primler dahil kâr toplamı ve kârı hesaplanan araç (yalnızca Altunizade) */
  karKurus: number | null
  karli: number
}

/** Rapordaki maliyet özeti (stoktaki araçlar). Altunizade hesaplanan, Bodrum dosyadaki maliyetle. */
export interface MaliyetOzeti {
  altunizade: SubeMaliyetOzeti
  bodrum: SubeMaliyetOzeti
}

export function maliyetOzetiHesapla(
  kayitlar: readonly { sube: 'ALTUNIZADE' | 'BODRUM'; durum: string; sonuc: MaliyetSonucu | null; bodrumMaliyetiKurus: number | null }[]
): MaliyetOzeti {
  const bos = (kar: boolean): SubeMaliyetOzeti => ({ arac: 0, maliyetli: 0, toplamMaliyetKurus: 0, bostaMaliyetKurus: 0, karKurus: kar ? 0 : null, karli: 0 })
  const o: MaliyetOzeti = { altunizade: bos(true), bodrum: bos(false) }
  for (const k of kayitlar) {
    const s = k.sube === 'ALTUNIZADE' ? o.altunizade : o.bodrum
    s.arac++
    const maliyet = k.sube === 'ALTUNIZADE' ? (k.sonuc?.toplamMaliyet ?? null) : k.bodrumMaliyetiKurus
    if (maliyet !== null) {
      s.maliyetli++
      s.toplamMaliyetKurus += maliyet
      if (k.durum === 'BOSTA') s.bostaMaliyetKurus += maliyet
    }
    const kar = k.sonuc?.tumPrimlerDahilKar ?? null
    if (k.sube === 'ALTUNIZADE' && kar !== null) {
      s.karli++
      s.karKurus = (s.karKurus ?? 0) + kar
    }
  }
  return o
}
