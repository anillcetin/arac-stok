import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { isEncrypted } from 'officecrypto-tool'
import type { Db } from '../db/baglanti'
import { KullaniciHatasi } from '../hatalar'
import type { DosyaTuru, OkumaSonucu } from '../excel/okuyucu'
import { AyristirmaHatasi, stokSayfasiniAyristir } from '../../domain/excelStok'
import { araclariAktar, danismanListesi as danismanlariGetir, digerSubeSasileri, modelKurallari } from './arac'
import { adAnahtari } from '../../domain/metin'
import { islemKaydet } from './islemKaydi'
import type { AracGirdisi, Durum } from '@shared/arac'
import type { AktarimSonucu, ExcelOnizleme, ExcelOnizlemeSonucu, SecilenDosya } from '@shared/ipc'

export type Okuyucu = (yol: string, sifre?: string, sayfa?: string, tur?: DosyaTuru) => Promise<OkumaSonucu>

interface Bekleyen {
  araclar: AracGirdisi[]
  danismanListesi: string[] | null
  dosya: string
  sayfa: string
}

/**
 * Excel içe aktarma akışı: dosya seç → önizle (şifre gerekirse sorulur) → onaylayınca aktar.
 * Arayüz dosya yolunu hiç görmez; yalnızca ana sürecin verdiği kimliklerle çalışır.
 */
export class ExcelAktarimServisi {
  private dosyalar = new Map<string, string>()
  private bekleyen: { id: string; veri: Bekleyen } | null = null

  constructor(
    private readonly db: Db,
    private readonly oku: Okuyucu
  ) {}

  dosyaKaydet(yol: string): SecilenDosya {
    const id = randomUUID()
    this.dosyalar.set(id, yol)
    let sifreli = false
    try {
      sifreli = isEncrypted(readFileSync(yol))
    } catch {
      throw new KullaniciHatasi('Dosya okunamadı.')
    }
    return { dosyaId: id, ad: basename(yol), sifreli }
  }

  async onizle(dosyaId: string, sifre?: string, sayfa?: string): Promise<ExcelOnizlemeSonucu> {
    const yol = this.dosyalar.get(dosyaId)
    if (!yol) throw new KullaniciHatasi('Dosya seçimi geçersiz. Lütfen dosyayı yeniden seçin.')

    const okuma = await this.oku(yol, sifre, sayfa)
    if (!okuma.ok) {
      if (okuma.tur === 'sifreGerekli' || okuma.tur === 'sifreHatali') return { durum: okuma.tur, mesaj: okuma.mesaj }
      throw new KullaniciHatasi(okuma.mesaj)
    }

    let ayristirma
    try {
      ayristirma = stokSayfasiniAyristir(okuma.izgara, 'ALTUNIZADE', modelKurallari(this.db))
    } catch (e) {
      if (e instanceof AyristirmaHatasi) throw new KullaniciHatasi(e.message)
      throw e
    }

    // Bodrum stokunda kayıtlı bir şasi Altunizade'ye taşınmaz; o satır atlanır.
    const bodrumdaki = digerSubeSasileri(this.db, 'ALTUNIZADE')
    ayristirma = {
      ...ayristirma,
      araclar: ayristirma.araclar.filter((a) => !bodrumdaki.has(a.sasi)),
      atlananlar: [
        ...ayristirma.atlananlar,
        ...ayristirma.araclar
          .filter((a) => bodrumdaki.has(a.sasi))
          .map((a) => ({ satir: a.satir, model: a.modelMetni, kanal: a.kanal, danisman: a.danismanAdi ?? '', neden: 'Şasi Bodrum stokunda kayıtlı' }))
      ].sort((x, y) => x.satir - y.satir)
    }

    const mevcutListe = danismanlariGetir(this.db)
      .filter((d) => d.raporSirasi !== null)
      .map((d) => d.ad)
    const mevcut = new Set(
      (this.db.prepare("SELECT sasi FROM arac WHERE sube = 'ALTUNIZADE'").all() as { sasi: string }[]).map((s) => s.sasi)
    )
    const dosyadaki = new Set(ayristirma.araclar.map((a) => a.sasi))
    const durumlar: Record<Durum, number> = { SATIS: 0, OPSIYON: 0, BOSTA: 0 }
    for (const a of ayristirma.araclar) durumlar[a.durum]++

    const id = randomUUID()
    this.bekleyen = {
      id,
      veri: { araclar: ayristirma.araclar, danismanListesi: okuma.danismanListesi, dosya: basename(yol), sayfa: okuma.sayfa }
    }

    const onizleme: ExcelOnizleme = {
      onizlemeId: id,
      dosya: basename(yol),
      sayfa: okuma.sayfa,
      stokSayfalari: okuma.sayfalar.filter((s) => /^\d{4}\s.+\sSTOK\s*$/u.test(s)),
      aracSayisi: ayristirma.araclar.length,
      yeni: ayristirma.araclar.filter((a) => !mevcut.has(a.sasi)).length,
      guncellenecek: ayristirma.araclar.filter((a) => mevcut.has(a.sasi)).length,
      dosyadaOlmayan: [...mevcut].filter((s) => !dosyadaki.has(s)).length,
      durumlar,
      danismanListesi: okuma.danismanListesi,
      danismanListesiFarkli: !!okuma.danismanListesi && okuma.danismanListesi.map(adAnahtari).join('|') !== mevcutListe.map(adAnahtari).join('|'),
      raporListesiBos: mevcutListe.length === 0,
      atlananlar: ayristirma.atlananlar,
      primKalemleri: ayristirma.primKalemleri
    }
    return { durum: 'hazir', onizleme }
  }

  /**
   * @param danismanListesiGuncelle Dosyadaki "DANIŞMAN LİSTESİ" rapor sütunlarının yerini alsın mı.
   *   Verilmezse yalnızca uygulamada henüz liste yoksa alınır (elle düzenlenen liste korunur).
   */
  aktar(onizlemeId: string, kullaniciId: number | null, danismanListesiGuncelle?: boolean): AktarimSonucu {
    if (!this.bekleyen || this.bekleyen.id !== onizlemeId) {
      throw new KullaniciHatasi('Önizleme bulunamadı. Lütfen dosyayı yeniden okuyun.')
    }
    const { araclar, danismanListesi, dosya, sayfa } = this.bekleyen.veri
    const listeBos = !danismanlariGetir(this.db).some((d) => d.raporSirasi !== null)
    const listeyiAl = danismanListesiGuncelle ?? listeBos
    const sonuc = araclariAktar(this.db, araclar, listeyiAl ? danismanListesi : null, kullaniciId)
    islemKaydet(this.db, kullaniciId, 'excel.aktarildi', { dosya, sayfa, ...sonuc })
    this.bekleyen = null
    return sonuc
  }
}
