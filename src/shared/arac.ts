/** Araç alanının ortak tipleri ve sabitleri (main, renderer ve testler kullanır). */

export const SUBELER = ['ALTUNIZADE', 'BODRUM'] as const
export type Sube = (typeof SUBELER)[number]

export const KANALLAR_ARAC = ['AB', 'PORTAL'] as const
export type AracKanali = (typeof KANALLAR_ARAC)[number]

export const DURUMLAR = ['SATIS', 'OPSIYON', 'BOSTA'] as const
export type Durum = (typeof DURUMLAR)[number]

export const DURUM_ADI: Record<Durum, string> = { SATIS: 'Satış', OPSIYON: 'Opsiyon', BOSTA: 'Boşta' }
export const SUBE_ADI: Record<Sube, string> = { ALTUNIZADE: 'Altunizade', BODRUM: 'Bodrum' }
export const KANAL_ADI: Record<AracKanali, string> = { AB: 'AB', PORTAL: 'Portal' }

/**
 * Model grupları rapordaki sırasıyla (IS-KURALLARI §3).
 * Kurallar sırayla denenir; ilk eşleşen kazanır. `hepsi`: metin bunların hepsini içermeli.
 * Bir kural `durdur` ise ve eşleşirse, sonraki genel kurallara bakılmaz (VBA davranışı:
 * JUKE geçip paketi tanınmayan araç başka gruba düşmez).
 */
export interface ModelGrubuTanimi {
  sira: number
  ad: string
}

export interface ModelKurali {
  sira: number // hedef grup sırası; -1 = eşleşmedi olarak işaretle
  hepsi: string[]
}

export const VARSAYILAN_MODEL_GRUPLARI: readonly ModelGrubuTanimi[] = [
  { sira: 0, ad: 'JUKE TEKNA PLUS' },
  { sira: 1, ad: 'JUKE PLATINUM' },
  { sira: 2, ad: 'QASHQAI DESIGNPACK' },
  { sira: 3, ad: 'QASHQAI SKYPACK' },
  { sira: 4, ad: 'QASHQAI PLATINUM' },
  { sira: 5, ad: 'QASHQAI PLATINUM PREMIUM' },
  { sira: 6, ad: 'QASHQAI N-DESIGN' },
  { sira: 7, ad: 'QASHQAI e-POWER' },
  { sira: 8, ad: 'X-TRAIL' },
  { sira: 9, ad: 'TOWNSTAR' },
  { sira: 10, ad: 'PRIMASTAR' }
]

export const VARSAYILAN_MODEL_KURALLARI: readonly ModelKurali[] = [
  { sira: 0, hepsi: ['JUKE', 'TEKNA PLUS'] },
  { sira: 1, hepsi: ['JUKE', 'PLATINUM'] },
  { sira: -1, hepsi: ['JUKE'] },
  { sira: 7, hepsi: ['QASHQAI', 'E-POWER'] },
  { sira: 5, hepsi: ['QASHQAI', 'PLATINUM PREMIUM'] },
  { sira: 4, hepsi: ['QASHQAI', 'PLATINUM'] },
  { sira: 2, hepsi: ['QASHQAI', 'DESIGNPACK'] },
  { sira: 3, hepsi: ['QASHQAI', 'SKYPACK'] },
  { sira: 6, hepsi: ['QASHQAI', 'N-DESIGN'] },
  { sira: -1, hepsi: ['QASHQAI'] },
  { sira: 8, hepsi: ['X-TRAIL'] },
  { sira: 9, hepsi: ['TOWNSTAR'] },
  { sira: 10, hepsi: ['PRIMASTAR'] }
]

/** Excel'den okunan bir araç satırı (içe aktarma önizlemesi). Para alanları kuruş. */
export interface AracGirdisi {
  satir: number
  bolum: 1 | 2
  sasi: string
  sube: Sube
  kanal: AracKanali
  durum: Durum
  modelMetni: string
  modelGrubuSira: number
  modelYili: number | null
  renk: string | null
  danismanAdi: string | null
  musteriAdi: string | null
  odemeTuru: string | null
  tahsis: string | null
  animasyonDonemi: string | null
  dusumAyi: string | null
  faturaTarihi: string | null
  faturaTutariKurus: number | null
  fiyat1: number | null
  fiyat2: number | null
  fiyat3: number | null
  kredi: string | null
  poTutariKurus: number | null
  tahminiKatilimKurus: number | null
  notlar: string | null
  yapilacakUygulama: string | null
  islemBaslamaTarihi: string | null
  odemeTutariKurus: number | null
  lokasyon: string | null
  marjYuzde: number | null
  anahtarTeslimKurus: number | null
  kaskoDegeriKurus: number | null
  otvOraniElle: number | null
  /** Yalnızca Bodrum dosyası: "Araç Maaliyeti" (T) */
  aracMaliyetiKurus: number | null
  primler: { kalem: string; tutarKurus: number }[]
}

export interface AtlananKayit {
  satir: number
  model: string
  kanal: string
  danisman: string
  neden: string
}

import type { KatilimSiniriDurumu, MaliyetGirdisi, MaliyetSonucu } from '../domain/maliyet'

export const STOK_DISI_NEDENLERI = ['TESLIM', 'IADE', 'BODRUMA_GITTI', 'DIGER'] as const
export type StokDisiNedeni = (typeof STOK_DISI_NEDENLERI)[number]
export const STOK_DISI_ADI: Record<StokDisiNedeni, string> = {
  TESLIM: 'Teslim edildi',
  IADE: 'İade',
  BODRUMA_GITTI: "Bodrum'a gitti",
  DIGER: 'Diğer'
}

/**
 * Araç alanları: veritabanı sütunu → görünen ad ve tür. Form, alan bazında geçmiş ve
 * Excel aktarımındaki fark kaydı bu listeyi kullanır (IS-KURALLARI §15).
 */
export const ARAC_ALANLARI = [
  { kolon: 'sasi', ad: 'Şasi', tur: 'metin' },
  { kolon: 'kanal', ad: 'Kanal', tur: 'metin' },
  { kolon: 'durum', ad: 'Durum', tur: 'metin' },
  { kolon: 'bolum', ad: 'Bölüm', tur: 'sayi' },
  { kolon: 'model_metni', ad: 'Araç modeli', tur: 'metin' },
  { kolon: 'model_grubu_sira', ad: 'Model grubu', tur: 'sayi' },
  { kolon: 'model_yili', ad: 'Model yılı', tur: 'sayi' },
  { kolon: 'renk', ad: 'Renk', tur: 'metin' },
  { kolon: 'danisman_id', ad: 'Danışman', tur: 'sayi' },
  { kolon: 'musteri_adi', ad: 'Müşteri', tur: 'metin' },
  { kolon: 'odeme_turu', ad: 'Ödeme türü', tur: 'metin' },
  { kolon: 'tahsis', ad: 'Tahsis', tur: 'metin' },
  { kolon: 'animasyon_donemi', ad: 'Animasyon', tur: 'metin' },
  { kolon: 'dusum_ayi', ad: 'Düşüm ayı', tur: 'metin' },
  { kolon: 'fatura_tarihi', ad: 'Fatura tarihi', tur: 'tarih' },
  { kolon: 'fatura_tutari_kurus', ad: 'Fatura tutarı (Nissan alış)', tur: 'kurus' },
  { kolon: 'fiyat1', ad: 'Fiyat 1', tur: 'sayi' },
  { kolon: 'fiyat2', ad: 'Fiyat 2', tur: 'sayi' },
  { kolon: 'fiyat3', ad: 'Fiyat 3', tur: 'sayi' },
  { kolon: 'kredi', ad: 'Kredi', tur: 'metin' },
  { kolon: 'po_tutari_kurus', ad: 'PO tutarı', tur: 'kurus' },
  { kolon: 'tahmini_katilim_kurus', ad: 'Tahmini gelecek katılım', tur: 'kurus' },
  { kolon: 'notlar', ad: 'Not', tur: 'metin' },
  { kolon: 'yapilacak_uygulama', ad: 'Yapılacak uygulama', tur: 'metin' },
  { kolon: 'islem_baslama_tarihi', ad: 'İşleme başlama tarihi', tur: 'tarih' },
  { kolon: 'odeme_tutari_kurus', ad: 'Ödeme tutarı', tur: 'kurus' },
  { kolon: 'lokasyon', ad: 'Lokasyon', tur: 'metin' },
  { kolon: 'marj_yuzde', ad: 'Marj %', tur: 'sayi' },
  { kolon: 'anahtar_teslim_kurus', ad: 'Anahtar teslim fiyatı', tur: 'kurus' },
  { kolon: 'kasko_degeri_kurus', ad: 'Kasko değeri', tur: 'kurus' },
  { kolon: 'otv_orani_elle', ad: 'ÖTV oranı (elle)', tur: 'sayi' },
  { kolon: 'mtv_kurus', ad: 'MTV', tur: 'kurus' },
  { kolon: 'musavirlik_kurus', ad: 'Müşavirlik', tur: 'kurus' },
  { kolon: 'perakende_primi_yuzde', ad: 'Perakende primi %', tur: 'sayi' },
  { kolon: 'bayi_kalite_primi_yuzde', ad: 'Bayi kalite primi %', tur: 'sayi' },
  { kolon: 'risturn_yuzde', ad: 'Risturn %', tur: 'sayi' },
  { kolon: 'arac_maliyeti_kurus', ad: 'Araç maliyeti (Bodrum)', tur: 'kurus' }
] as const
export type AracKolonu = (typeof ARAC_ALANLARI)[number]['kolon']

/** Araç formu (ekle / düzenle). Para alanları kuruş. modelGrubuSira null = kuraldan otomatik. */
export interface AracFormVerisi {
  sasi: string
  kanal: AracKanali
  durum: Durum
  bolum: 1 | 2
  modelMetni: string
  modelGrubuSira: number | null
  modelYili: number | null
  renk: string | null
  danismanId: number | null
  musteriAdi: string | null
  odemeTuru: string | null
  tahsis: string | null
  animasyonDonemi: string | null
  dusumAyi: string | null
  faturaTarihi: string | null
  faturaTutariKurus: number | null
  fiyat1: number | null
  fiyat2: number | null
  fiyat3: number | null
  kredi: string | null
  poTutariKurus: number | null
  tahminiKatilimKurus: number | null
  notlar: string | null
  yapilacakUygulama: string | null
  islemBaslamaTarihi: string | null
  odemeTutariKurus: number | null
  lokasyon: string | null
  marjYuzde: number | null
  anahtarTeslimKurus: number | null
  kaskoDegeriKurus: number | null
  otvOraniElle: number | null
  mtvKurus: number | null
  musavirlikKurus: number | null
  perakendePrimiYuzde: number | null
  bayiKalitePrimiYuzde: number | null
  risturnYuzde: number | null
  primler: { kalem: string; tutarKurus: number }[]
}

export interface AracDegisikligi {
  zaman: string
  kullanici: string | null
  kaynak: 'elle' | 'toplu' | 'excel' | 'bodrum'
  alan: string
  eski: string | null
  yeni: string | null
}

/** Liste ve kartlarda gösterilen araç özeti. */
export interface AracOzeti {
  id: number
  sasi: string
  sube: Sube
  kanal: AracKanali
  durum: Durum
  modelMetni: string
  modelGrubu: string | null
  modelYili: number | null
  renk: string | null
  danisman: string | null
  danismanId: number | null
  musteriAdi: string | null
  lokasyon: string | null
  dusumAyi: string | null
  guncelleme: string
  stokDisi: StokDisiNedeni | null
  stokDisiTarih: string | null
  /** Altunizade: hesaplanan toplam maliyet (vergili; eksikse null). Bodrum: dosyadaki araç maliyeti. */
  maliyetKurus: number | null
}

export interface DurumGecmisiKaydi {
  zaman: string
  eskiDurum: Durum | null
  yeniDurum: Durum
  danisman: string | null
  kullanici: string | null
  kaynak: 'elle' | 'excel' | 'bodrum'
}

export interface AracDetayi extends AracOzeti {
  odemeTuru: string | null
  tahsis: string | null
  animasyonDonemi: string | null
  faturaTarihi: string | null
  faturaTutariKurus: number | null
  kredi: string | null
  notlar: string | null
  yapilacakUygulama: string | null
  primler: { kalem: string; tutarKurus: number }[]
  gecmis: DurumGecmisiKaydi[]
  modelGrubuElle: boolean
  stokDisiNot: string | null
  degisiklikler: AracDegisikligi[]
  /** Maliyet / ÖTV / kâr (IS-KURALLARI §16); girdiler eksikse `eksik` dolu */
  maliyet: MaliyetSonucu
  maliyetGirdisi: MaliyetGirdisi
  /** Katılımın %10 sınırına göre durumu; alış fiyatı yoksa null */
  katilimDurumu: KatilimSiniriDurumu | null
  /** Bodrum dosyasındaki hazır araç maliyeti (Bodrum araçlarında maliyet hesaplanmaz) */
  aracMaliyetiKurus: number | null
}

export interface Danisman {
  id: number
  ad: string
  raporSirasi: number | null
}
