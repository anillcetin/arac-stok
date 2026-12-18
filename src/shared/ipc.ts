import { z } from 'zod'
import { KANALLAR, type Kanal } from './kanallar'
import { KULLANICI_ADI_MAX, KULLANICI_ADI_MIN, SIFRE_MIN } from './sabitler'
import { DURUMLAR, STOK_DISI_NEDENLERI, type AracDetayi, type AracFormVerisi, type AracOzeti, type AtlananKayit, type Danisman, type Durum, type ModelKurali } from './arac'
import type { GenelOzet } from '../domain/rapor'
import type { RaporAnligi, YilOzeti } from '../domain/donem'
import type { MaliyetAyarlari } from '../domain/maliyet'
import type { PanelAyarlari, StokPaneli } from '../domain/panel'

export { KANALLAR, type Kanal }

/**
 * Ana süreç ile arayüz arasındaki tek sözleşme.
 * Her kanalın girdi şeması ve çıktı tipi burada tanımlanır;
 * preload yalnızca bu listedeki kanalları açar.
 */

export type Sonuc<T> = { ok: true; veri: T } | { ok: false; hata: string }

const kullaniciAdi = z
  .string()
  .trim()
  .min(KULLANICI_ADI_MIN, `Kullanıcı adı en az ${KULLANICI_ADI_MIN} karakter olmalı.`)
  .max(KULLANICI_ADI_MAX, `Kullanıcı adı en fazla ${KULLANICI_ADI_MAX} karakter olabilir.`)
  .regex(/^[\p{L}\p{N}._-]+$/u, 'Kullanıcı adında boşluk ve özel karakter kullanılamaz.')

const metinN = (max: number) => z.string().max(max).nullable()
const kurusN = z.number().int().min(-1e13).max(1e13).nullable()
const sayiN = z.number().min(-1e12).max(1e12).nullable()
const tarihN = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable()
const aracFormSema = z.object({
  sasi: z.string().trim().min(1, 'Şasi numarası zorunlu.').max(40),
  kanal: z.enum(['AB', 'PORTAL']),
  durum: z.enum(DURUMLAR),
  bolum: z.union([z.literal(1), z.literal(2)]),
  modelMetni: z.string().trim().min(1, 'Araç modeli zorunlu.').max(120),
  modelGrubuSira: z.number().int().min(0).max(999).nullable(),
  modelYili: z.number().int().min(1990).max(2100).nullable(),
  renk: metinN(60),
  danismanId: z.number().int().positive().nullable(),
  musteriAdi: metinN(120),
  odemeTuru: metinN(80),
  tahsis: metinN(40),
  animasyonDonemi: metinN(40),
  dusumAyi: metinN(40),
  faturaTarihi: tarihN,
  faturaTutariKurus: kurusN,
  fiyat1: sayiN,
  fiyat2: sayiN,
  fiyat3: sayiN,
  kredi: metinN(80),
  poTutariKurus: kurusN,
  tahminiKatilimKurus: kurusN,
  notlar: metinN(1000),
  yapilacakUygulama: metinN(300),
  islemBaslamaTarihi: tarihN,
  odemeTutariKurus: kurusN,
  lokasyon: metinN(80),
  marjYuzde: z.number().min(-100).max(1000).nullable(),
  anahtarTeslimKurus: kurusN,
  kaskoDegeriKurus: kurusN,
  otvOraniElle: z.number().min(0).max(500).nullable(),
  mtvKurus: kurusN,
  musavirlikKurus: kurusN,
  perakendePrimiYuzde: z.number().min(0).max(100).nullable(),
  bayiKalitePrimiYuzde: z.number().min(0).max(100).nullable(),
  risturnYuzde: z.number().min(0).max(100).nullable(),
  primler: z.array(z.object({ kalem: z.string().trim().min(1).max(120), tutarKurus: z.number().int().min(-1e13).max(1e13) })).max(50)
})

const oranSema = z.number().min(0).max(1)
const maliyetAyarSema = z.object({
  kdv: oranSema,
  noter: oranSema,
  katilimSiniri: oranSema,
  dilimler: z
    .array(z.object({ sinirKurus: z.number().int().positive().max(1e13), oran: z.number().min(0).max(5) }))
    .min(1)
    .max(10)
    .refine((d) => d.every((x, i) => i === 0 || x.sinirKurus > d[i - 1]!.sinirKurus), 'ÖTV dilim sınırları artan sırada olmalı.'),
  ustOran: z.number().min(0).max(5),
  ekpKurus: z.number().int().min(0).max(1e11),
  varsayilanMusavirlikKurus: z.number().int().min(0).max(1e11),
  varsayilanPerakendePrimi: oranSema,
  varsayilanBayiKalitePrimi: oranSema,
  varsayilanRisturn: oranSema
})
const panelAyarSema = z.object({
  genelHedef: z.number().int().min(0).max(1e6),
  altunizadePay: oranSema,
  bodrumPay: oranSema,
  sadeceUstBolum: z.boolean()
})

const donemSema = z.string().regex(/^\d{4}-\d{2}$/)
const kuralSema = z
  .array(z.object({ sira: z.number().int().min(-1).max(999), hepsi: z.array(z.string().max(60)).min(1).max(10) }))
  .min(1)
  .max(200)
const raporSecenekSema = z.object({
  yoneticiOzeti: z.boolean(),
  grafikler: z.boolean(),
  genel: z.boolean(),
  ab: z.boolean(),
  portal: z.boolean(),
  bosta: z.boolean(),
  genelStok: z.boolean(),
  danisman: z.boolean(),
  maliyet: z.boolean(),
  stokListesi: z.boolean(),
  degisimRenkleri: z.boolean()
})
export type RaporSecenekleri = z.infer<typeof raporSecenekSema>
export const VARSAYILAN_RAPOR_SECENEKLERI: RaporSecenekleri = {
  yoneticiOzeti: true,
  grafikler: true,
  genel: true,
  ab: true,
  portal: true,
  bosta: true,
  genelStok: true,
  danisman: true,
  maliyet: true,
  stokListesi: true,
  degisimRenkleri: true
}

const yeniSifre = z.string().min(SIFRE_MIN, `Şifre en az ${SIFRE_MIN} karakter olmalı.`).max(128)

export const semalar = {
  'uygulama:bilgi': z.void(),
  'auth:durum': z.void(),
  'auth:kurulum': z.object({ kullaniciAdi, sifre: yeniSifre }),
  'auth:giris': z.object({ kullaniciAdi: z.string().trim().min(1), sifre: z.string().min(1) }),
  'auth:cikis': z.void(),
  'auth:sifreDegistir': z.object({ eskiSifre: z.string().min(1), yeniSifre }),
  'auth:sifirlamaTalebi': z.void(),
  'auth:sifirla': z.object({ sifirlamaKodu: z.string().trim().min(1).max(500), yeniSifre }),
  'ayar:temaGetir': z.void(),
  'ayar:temaKaydet': z.enum(['acik', 'koyu']),
  'yedek:al': z.void(),
  'yedek:liste': z.void(),
  'excel:dosyaSec': z.void(),
  'excel:onizle': z.object({
    dosyaId: z.string().uuid(),
    sifre: z.string().max(256).optional(),
    sayfa: z.string().max(200).optional()
  }),
  'excel:aktar': z.object({ onizlemeId: z.string().uuid(), danismanListesiGuncelle: z.boolean().optional() }),
  'arac:liste': z.object({ stokDisi: z.boolean() }).optional(),
  'arac:form': z.object({ id: z.number().int().positive() }),
  'arac:kaydet': z.object({ id: z.number().int().positive().nullable(), veri: aracFormSema }),
  'arac:stoktanCikar': z.object({
    id: z.number().int().positive(),
    neden: z.enum(STOK_DISI_NEDENLERI),
    tarih: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    not: z.string().max(500).nullable()
  }),
  'arac:stogaGeriAl': z.object({ id: z.number().int().positive() }),
  'arac:toplu': z.object({
    idler: z.array(z.number().int().positive()).min(1).max(1000),
    durum: z.enum(DURUMLAR).optional(),
    danismanId: z.number().int().positive().nullable().optional(),
    lokasyon: z.string().max(80).nullable().optional()
  }),
  'arac:detay': z.object({ id: z.number().int().positive() }),
  'arac:durumDegistir': z.object({
    id: z.number().int().positive(),
    durum: z.enum(DURUMLAR),
    danismanId: z.number().int().positive().nullable()
  }),
  'danisman:liste': z.void(),
  'ozet:genel': z.void(),
  'rapor:gorunum': z.object({
    donem: z.union([z.literal('guncel'), z.string().regex(/^\d{4}-\d{2}$/)]),
    karsilastir: z.enum(['yok', 'onceki_gun', 'onceki_ay'])
  }),
  'rapor:ayiKapat': z.object({ donem: z.string().regex(/^\d{4}-\d{2}$/) }),
  'rapor:yil': z.object({ yil: z.number().int().min(2000).max(2100) }),
  'rapor:pdf': z.object({ dosyaAdi: z.string().trim().min(1).max(120) }),
  'rapor:excel': z.object({
    donem: z.union([z.literal('guncel'), donemSema]),
    karsilastir: z.enum(['yok', 'onceki_gun', 'onceki_ay']),
    secenekler: raporSecenekSema,
    // Grafiklerin arayüzde çizilmiş PNG görüntüleri (base64, data: öneki olmadan)
    grafikler: z.array(z.object({ baslik: z.string().max(120), png: z.string().max(6_000_000).regex(/^[A-Za-z0-9+/=]+$/) })).max(10)
  }),
  'rapor:aySonlari': z.void(),
  'rapor:aySonuGeriAl': z.object({ donem: donemSema }),
  'tanim:danismanlar': z.void(),
  'tanim:danismanKaydet': z.object({ id: z.number().int().positive().nullable(), ad: z.string().trim().min(1).max(60), aktif: z.boolean() }),
  'tanim:raporListesi': z.object({ idler: z.array(z.number().int().positive()).max(50) }),
  'tanim:modeller': z.void(),
  'tanim:modelGrubuKaydet': z.object({ sira: z.number().int().min(0).nullable(), ad: z.string().trim().min(1).max(60) }),
  'tanim:kuralOnizle': z.object({ kurallar: kuralSema }),
  'tanim:kurallarKaydet': z.object({ kurallar: kuralSema, uygula: z.boolean() }),
  'tanim:primler': z.void(),
  'tanim:primAdDegistir': z.object({ id: z.number().int().positive(), ad: z.string().trim().min(1).max(120) }),
  'ayar:uygulama': z.void(),
  'ayar:uygulamaKaydet': z.object({
    firmaAdi: z.string().trim().min(1).max(80),
    yedekSaklama: z.number().int().min(5).max(365),
    kilitDakika: z.number().int().min(0).max(480)
  }),
  'ayar:maliyet': z.void(),
  'ayar:maliyetKaydet': maliyetAyarSema,
  'ayar:panel': z.void(),
  'ayar:panelKaydet': panelAyarSema,
  'ozet:panel': z.void(),
  'ayar:raporSecenekleri': z.void(),
  'ayar:raporSecenekleriKaydet': raporSecenekSema,
  'yedek:geriYukle': z.object({ dosya: z.string().max(80).regex(/^stok-\d{8}-\d{6}(-\d+)?\.db$/) }),
  'veri:klasorTasi': z.void(),
  'auth:kullaniciAdiDegistir': z.object({ kullaniciAdi, sifre: z.string().min(1) }),
  'excel:sablon': z.void(),
  'gorsel:liste': z.void(),
  'gorsel:yukle': z.object({ sira: z.number().int().min(0).max(999), renk: z.string().trim().min(1).max(80).optional() }),
  'gorsel:sil': z.object({ sira: z.number().int().min(0).max(999), renk: z.string().trim().min(1).max(80).optional() }),
  'bodrum:durum': z.void(),
  'bodrum:dosyaSec': z.void(),
  'bodrum:onizle': z.object({ sifre: z.string().max(256).optional(), sayfa: z.string().max(200).optional() }),
  'bodrum:uygula': z.object({ onizlemeId: z.string().uuid() })
} as const satisfies Record<Kanal, z.ZodType>

export interface UygulamaBilgi {
  ad: string
  surum: string
  gelistiren: string
  isKurallari: string
  veriKlasoru: string
}

export interface AuthDurum {
  kurulumGerekli: boolean
  oturum: { kullaniciAdi: string } | null
}

export interface YedekBilgi {
  dosya: string
  tarih: string
  boyut: number
}

export interface SecilenDosya {
  dosyaId: string
  ad: string
  sifreli: boolean
}

export interface ExcelOnizleme {
  onizlemeId: string
  dosya: string
  sayfa: string
  stokSayfalari: string[]
  aracSayisi: number
  yeni: number
  guncellenecek: number
  /** Veritabanında olup bu dosyada bulunmayan Altunizade araçları (dokunulmaz) */
  dosyadaOlmayan: number
  durumlar: Record<Durum, number>
  danismanListesi: string[] | null
  /** Dosyadaki danışman listesi uygulamadaki rapor listesinden farklı mı */
  danismanListesiFarkli: boolean
  /** Uygulamada henüz rapor danışman listesi yok (ilk yükleme) */
  raporListesiBos: boolean
  atlananlar: AtlananKayit[]
  primKalemleri: string[]
}

export type ExcelOnizlemeSonucu =
  | { durum: 'hazir'; onizleme: ExcelOnizleme }
  | { durum: 'sifreGerekli' | 'sifreHatali'; mesaj: string }

export interface AktarimSonucu {
  eklenen: number
  guncellenen: number
  durumuDegisen: number
  /** Bodrum okumasında dosyada artık olmayan, stoktan çıkarılan araçlar */
  cikarilan: number
}

export interface BodrumSonOkuma {
  zaman: string
  dosya: string
  sayfa: string
  aracSayisi: number
  durumlar: Record<Durum, number>
  atlanan: number
}

export interface BodrumDurumu {
  /** Ayarlı Bodrum dosyası (yol ana süreçte tutulur; burada yalnızca gösterim için) */
  dosya: { ad: string; klasor: string; erisilebilir: boolean } | null
  sonOkuma: BodrumSonOkuma | null
}

export interface BodrumOnizleme {
  onizlemeId: string
  dosya: string
  sayfa: string
  aySayfalari: string[]
  aracSayisi: number
  durumlar: Record<Durum, number>
  yeni: number
  guncellenecek: number
  /** Uygulamada olup dosyada artık bulunmayan Bodrum araçları (stoktan çıkarılacak) */
  cikarilacak: number
  atlananlar: AtlananKayit[]
}

export type BodrumOnizlemeSonucu =
  | { durum: 'hazir'; onizleme: BodrumOnizleme }
  | { durum: 'sifreGerekli' | 'sifreHatali'; mesaj: string }

export type Karsilastirma = 'yok' | 'onceki_gun' | 'onceki_ay'

export interface RaporGorunumu extends RaporAnligi {
  /** 'guncel' ya da 'YYYY-MM' */
  donem: string
  baslik: string
  /** Ay sonu kaydının zamanı (güncel raporda null) */
  zaman: string | null
  onceki: (RaporAnligi & { etiket: string; zaman: string }) | null
  /** Kapatılmış aylar, yeniden eskiye */
  kapaliAylar: string[]
  /** İçinde bulunulan ay 'YYYY-MM' */
  buAy: string
}

/** Kaydedilen dosyanın yalnızca adı (yol arayüze verilmez) */
export interface DosyaKaydi {
  ad: string
}

export interface AySonuKaydi {
  donem: string
  zaman: string
}

export interface DanismanTanimi {
  id: number
  ad: string
  /** Altunizade rapor sütun sırası; null = raporda sütunu yok */
  raporSirasi: number | null
  aktif: boolean
  /** Satış + opsiyon araç sayısı */
  araclar: { altunizade: number; bodrum: number }
  /** Yeniden adlandırmadan kalan eski adlar (dosyalarda bu adlar da tanınır) */
  eskiAdlar: string[]
}

export interface ModelGrubuTanimi {
  sira: number
  ad: string
  aracSayisi: number
}

export interface KuralOnizleme {
  degisen: { sasi: string; sube: 'ALTUNIZADE' | 'BODRUM'; model: string; eski: number; yeni: number }[]
  /** Yeni kurallarla hiçbir gruba uymayan araçlar (kaydedilirse eski gruplarında kalır) */
  eslesmeyen: { sasi: string; sube: 'ALTUNIZADE' | 'BODRUM'; model: string; eski: number }[]
}

export interface PrimKalemiTanimi {
  id: number
  ad: string
  aracSayisi: number
  toplamKurus: number
  eskiAdlar: string[]
}

export interface UygulamaAyarlari {
  /** Rapor künyesinde görünen ad */
  firmaAdi: string
  yedekSaklama: number
  /** Hareketsiz kalınca oturumun kapanacağı dakika; 0 = kapalı */
  kilitDakika: number
}

export interface ModelGorseli {
  sira: number
  ad: string
  /** data:image/jpeg;base64,... ya da yoksa null */
  veriUrl: string | null
  /** Bu modeldeki renkler (stoktakiler + görseli yüklenmiş olanlar) */
  renkler: { anahtar: string; ad: string; aracSayisi: number; veriUrl: string | null }[]
}

export interface Ciktilar {
  'uygulama:bilgi': UygulamaBilgi
  'auth:durum': AuthDurum
  'auth:kurulum': AuthDurum
  'auth:giris': AuthDurum
  'auth:cikis': AuthDurum
  'auth:sifreDegistir': true
  'auth:sifirlamaTalebi': { talepKodu: string; bitis: string }
  'auth:sifirla': { kullaniciAdi: string }
  'ayar:temaGetir': 'acik' | 'koyu'
  'ayar:temaKaydet': true
  'yedek:al': YedekBilgi
  'yedek:liste': YedekBilgi[]
  'excel:dosyaSec': SecilenDosya | null
  'excel:onizle': ExcelOnizlemeSonucu
  'excel:aktar': AktarimSonucu
  'arac:liste': AracOzeti[]
  'arac:detay': AracDetayi
  'arac:durumDegistir': AracOzeti
  'arac:form': AracFormVerisi & { sube: 'ALTUNIZADE' | 'BODRUM'; modelGrubuElle: boolean }
  'arac:kaydet': AracDetayi
  'arac:stoktanCikar': AracDetayi
  'arac:stogaGeriAl': AracDetayi
  'arac:toplu': { guncellenen: number }
  'danisman:liste': Danisman[]
  'ozet:genel': GenelOzet
  'rapor:gorunum': RaporGorunumu
  'rapor:ayiKapat': { donem: string; uzerineYazildi: boolean }
  'rapor:yil': YilOzeti
  'rapor:pdf': DosyaKaydi | null
  'rapor:excel': DosyaKaydi | null
  'excel:sablon': DosyaKaydi | null
  'rapor:aySonlari': AySonuKaydi[]
  'rapor:aySonuGeriAl': AySonuKaydi[]
  'tanim:danismanlar': DanismanTanimi[]
  'tanim:danismanKaydet': DanismanTanimi[]
  'tanim:raporListesi': DanismanTanimi[]
  'tanim:modeller': { gruplar: ModelGrubuTanimi[]; kurallar: ModelKurali[] }
  'tanim:modelGrubuKaydet': ModelGrubuTanimi[]
  'tanim:kuralOnizle': KuralOnizleme
  'tanim:kurallarKaydet': { guncellenen: number }
  'tanim:primler': PrimKalemiTanimi[]
  'tanim:primAdDegistir': PrimKalemiTanimi[]
  'ayar:uygulama': UygulamaAyarlari
  'ayar:uygulamaKaydet': UygulamaAyarlari
  'ayar:maliyet': MaliyetAyarlari
  'ayar:maliyetKaydet': MaliyetAyarlari
  'ayar:panel': PanelAyarlari
  'ayar:panelKaydet': PanelAyarlari
  'ozet:panel': { panel: StokPaneli; ayarlar: PanelAyarlari; maliyet: { hesaplanan: number; eksik: number; uyarili: number; toplam: number } }
  'ayar:raporSecenekleri': RaporSecenekleri
  'ayar:raporSecenekleriKaydet': RaporSecenekleri
  'yedek:geriYukle': true
  'veri:klasorTasi': { klasor: string } | null
  'auth:kullaniciAdiDegistir': AuthDurum
  'gorsel:liste': ModelGorseli[]
  'gorsel:yukle': ModelGorseli[]
  'gorsel:sil': ModelGorseli[]
  'bodrum:durum': BodrumDurumu
  'bodrum:dosyaSec': BodrumDurumu
  'bodrum:onizle': BodrumOnizlemeSonucu
  'bodrum:uygula': AktarimSonucu & { durum: BodrumDurumu }
}

export type Girdi<K extends Kanal> = z.input<(typeof semalar)[K]>

/** Arayüzün gördüğü API: window.api.cagir('auth:giris', {...}) */
export interface Api {
  cagir<K extends Kanal>(
    kanal: K,
    ...girdi: Girdi<K> extends void ? [] : [Girdi<K>]
  ): Promise<Sonuc<Ciktilar[K]>>
}

/** Oturum açmadan çağrılabilen kanallar. */
export const ACIK_KANALLAR: ReadonlySet<Kanal> = new Set<Kanal>([
  'uygulama:bilgi',
  'auth:durum',
  'auth:kurulum',
  'auth:giris',
  'auth:sifirlamaTalebi',
  'auth:sifirla',
  'ayar:temaGetir',
  'ayar:temaKaydet'
])
