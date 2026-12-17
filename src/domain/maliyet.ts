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
  perakendePrimi: number
  bayiKalitePrimi: number
  risturn: number
  kdv: number
  noter: number
  /** Katılımın matrahtan düşülebilecek en çok oranı (alış fiyatının yüzdesi) */
  katilimSiniri: number
  asgariOtvKurus: number
  /** Artan sınırlarla; son dilimin üstü `ustOran` */
  dilimler: OtvDilimi[]
  ustOran: number
  /** Araçta girilmemişse kullanılan masraflar */
  varsayilanMtvKurus: number
  varsayilanEkpKurus: number
  varsayilanBandrolKurus: number
}

export const VARSAYILAN_MALIYET_AYARLARI: MaliyetAyarlari = {
  perakendePrimi: 0.03,
  bayiKalitePrimi: 0.01,
  risturn: 0.015,
  kdv: 0.2,
  noter: 0.002,
  katilimSiniri: 0.1,
  asgariOtvKurus: 10_000_000,
  dilimler: [
    { sinirKurus: 65_000_000, oran: 0.7 },
    { sinirKurus: 90_000_000, oran: 0.75 },
    { sinirKurus: 110_000_000, oran: 0.8 },
    { sinirKurus: 165_000_000, oran: 0.9 }
  ],
  ustOran: 1,
  varsayilanMtvKurus: 601_400,
  varsayilanEkpKurus: 79_100,
  varsayilanBandrolKurus: 515_000
}

export interface MaliyetGirdisi {
  alisKurus: number | null
  katilimKurus: number | null
  anahtarTeslimKurus: number | null
  kaskoKurus: number | null
  mtvKurus: number | null
  ekpKurus: number | null
  bandrolKurus: number | null
  /** Elle verilen ÖTV oranı (%; ör. ticari araçta 4). Verilirse dilim yerine bu oran kullanılır, barem denetimi yapılmaz. */
  otvOraniElle: number | null
}

export interface MaliyetSonucu {
  /** Hesap yapılamıyorsa eksik girdiler; doluysa diğer alanlar null */
  eksik: string[]
  /** Hesap yapıldı ama satış ÖTV'si geçersiz (Excel'de boş + kırmızı) */
  uyarilar: string[]
  varsayilanKullanildi: ('MTV' | 'EKP' | 'Bandrol')[]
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

const BOS: Omit<MaliyetSonucu, 'eksik' | 'uyarilar' | 'varsayilanKullanildi'> = {
  netAlis: null, sinirdanKalan: null, asgariMatrah: null, toplamMasraf: null, faturaBedeli: null, kdvMatrahi: null,
  satisOtvOrani: null, geriMatrah: null, nihaiMatrah: null, satisOtv: null, netSatis: null, normalKar: null,
  risturnHaricKar: null, tumPrimlerDahilKar: null, alisOtvOrani: null, toplamMaliyet: null
}

export function maliyetHesapla(g: MaliyetGirdisi, a: MaliyetAyarlari = VARSAYILAN_MALIYET_AYARLARI): MaliyetSonucu {
  const eksik: string[] = []
  if (!g.alisKurus || g.alisKurus <= 0) eksik.push('Alış fiyatı')
  if (!g.anahtarTeslimKurus || g.anahtarTeslimKurus <= 0) eksik.push('Anahtar teslim fiyatı')
  if (g.kaskoKurus === null) eksik.push('Kasko değeri')
  const varsayilanKullanildi: MaliyetSonucu['varsayilanKullanildi'] = []
  const mtv = g.mtvKurus ?? (varsayilanKullanildi.push('MTV'), a.varsayilanMtvKurus)
  const ekp = g.ekpKurus ?? (varsayilanKullanildi.push('EKP'), a.varsayilanEkpKurus)
  const bandrol = g.bandrolKurus ?? (varsayilanKullanildi.push('Bandrol'), a.varsayilanBandrolKurus)
  if (eksik.length) return { ...BOS, eksik, uyarilar: [], varsayilanKullanildi }

  const alis = g.alisKurus!
  const katilim = g.katilimKurus ?? 0
  const anahtarTeslim = g.anahtarTeslimKurus!
  const kasko = g.kaskoKurus!
  const elle = g.otvOraniElle === null ? null : g.otvOraniElle / 100

  const netAlis = yuvarla(alis - katilim) // E4
  const sinirdanKalan = yuvarla(alis * a.katilimSiniri - katilim) // E5
  const asgariMatrah = yuvarla(alis - Math.min(Math.max(katilim, 0), alis * a.katilimSiniri)) // E6
  const toplamMasraf = yuvarla(mtv + ekp + bandrol + kasko * a.noter) // E7
  const faturaBedeli = anahtarTeslim - toplamMasraf // E8
  const kdvMatrahi = yuvarla(faturaBedeli / (1 + a.kdv)) // E9
  const alisOtvOrani = elle ?? dilimOrani(asgariMatrah, a) // E19
  const satisOtvOrani = elle ?? Math.max(alisOtvOrani, dahilDilimOrani(kdvMatrahi, a)) // E10
  const geriMatrah = yuvarla(kdvMatrahi / (1 + satisOtvOrani)) // E11
  const nihaiMatrah = Math.max(asgariMatrah, geriMatrah) // E12
  const otvAday = Math.max(a.asgariOtvKurus, yuvarla(nihaiMatrah * satisOtvOrani))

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
  const risturnHaricKar = normalKar === null ? null : yuvarla(normalKar + netAlis * (a.perakendePrimi + a.bayiKalitePrimi)) // E17
  const tumPrimlerDahilKar = risturnHaricKar === null ? null : yuvarla(risturnHaricKar + netAlis * a.risturn) // E18
  const toplamMaliyet = yuvarla(
    (netAlis + Math.max(a.asgariOtvKurus, yuvarla(asgariMatrah * alisOtvOrani))) * (1 + a.kdv) + toplamMasraf
  ) // E20

  return {
    eksik: [],
    uyarilar,
    varsayilanKullanildi,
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
