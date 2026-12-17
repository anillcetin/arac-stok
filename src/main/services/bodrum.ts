import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { basename, dirname } from 'node:path'
import type { Db } from '../db/baglanti'
import { KullaniciHatasi } from '../hatalar'
import { AyristirmaHatasi } from '../../domain/excelStok'
import { bodrumAySayfalari, bodrumSayfasiniAyristir } from '../../domain/bodrumStok'
import { araclariAktar, digerSubeSasileri, modelKurallari } from './arac'
import { ayarGetir, ayarKaydet } from './ayar'
import { islemKaydet } from './islemKaydi'
import type { Okuyucu } from './excelAktarim'
import type { AracGirdisi, Durum } from '@shared/arac'
import type { AktarimSonucu, BodrumDurumu, BodrumOnizlemeSonucu, BodrumSonOkuma } from '@shared/ipc'

const AYAR_DOSYA = 'bodrum.dosya'
const AYAR_SON = 'bodrum.sonOkuma'

/**
 * Bodrum okuma (IS-KURALLARI §11): ayarlı Bodrum dosyasının ay sayfası okunur, önizlenir,
 * onaylanınca Bodrum stoku dosyayla eşitlenir. Dosya yolu yalnızca ana süreçte tutulur.
 */
export class BodrumServisi {
  private bekleyen: { id: string; araclar: AracGirdisi[]; ozet: BodrumSonOkuma } | null = null

  constructor(
    private readonly db: Db,
    private readonly oku: Okuyucu
  ) {}

  durum(): BodrumDurumu {
    const yol = ayarGetir(this.db, AYAR_DOSYA)
    const son = ayarGetir(this.db, AYAR_SON)
    let sonOkuma: BodrumSonOkuma | null = null
    try {
      sonOkuma = son ? (JSON.parse(son) as BodrumSonOkuma) : null
    } catch {
      sonOkuma = null
    }
    return {
      dosya: yol ? { ad: basename(yol), klasor: dirname(yol), erisilebilir: existsSync(yol) } : null,
      sonOkuma
    }
  }

  dosyaAyarla(yol: string): BodrumDurumu {
    ayarKaydet(this.db, AYAR_DOSYA, yol)
    this.bekleyen = null
    return this.durum()
  }

  async onizle(sifre?: string, sayfa?: string): Promise<BodrumOnizlemeSonucu> {
    const yol = ayarGetir(this.db, AYAR_DOSYA)
    if (!yol) throw new KullaniciHatasi('Önce Bodrum dosyasını seçin.')
    if (!existsSync(yol)) {
      throw new KullaniciHatasi(
        `Bodrum dosyasına ulaşılamadı:\n${yol}\nDosyanın yerinde olduğundan ve bu bilgisayarın erişim izni olduğundan emin olun.`
      )
    }

    const okuma = await this.oku(yol, sifre, sayfa, 'bodrum')
    if (!okuma.ok) {
      if (okuma.tur === 'sifreGerekli' || okuma.tur === 'sifreHatali') return { durum: okuma.tur, mesaj: okuma.mesaj }
      throw new KullaniciHatasi(okuma.mesaj)
    }

    let ayristirma
    try {
      ayristirma = bodrumSayfasiniAyristir(okuma.izgara, modelKurallari(this.db))
    } catch (e) {
      if (e instanceof AyristirmaHatasi) throw new KullaniciHatasi(e.message)
      throw e
    }

    // Altunizade stokundaki bir şasi Bodrum'a taşınmaz; o satır atlanır.
    const altunizadedeki = digerSubeSasileri(this.db, 'BODRUM')
    const araclar = ayristirma.araclar.filter((a) => !altunizadedeki.has(a.sasi))
    const atlananlar = [
      ...ayristirma.atlananlar,
      ...ayristirma.araclar
        .filter((a) => altunizadedeki.has(a.sasi))
        .map((a) => ({ satir: a.satir, model: a.modelMetni, kanal: a.kanal, danisman: a.danismanAdi ?? '', neden: 'Şasi Altunizade stokunda kayıtlı' }))
    ].sort((x, y) => x.satir - y.satir)

    const mevcut = new Set(
      (this.db.prepare("SELECT sasi FROM arac WHERE sube = 'BODRUM'").all() as { sasi: string }[]).map((s) => s.sasi)
    )
    const dosyadaki = new Set(araclar.map((a) => a.sasi))
    const durumlar: Record<Durum, number> = { SATIS: 0, OPSIYON: 0, BOSTA: 0 }
    for (const a of araclar) durumlar[a.durum]++

    const id = randomUUID()
    const ozet: BodrumSonOkuma = {
      zaman: '',
      dosya: basename(yol),
      sayfa: okuma.sayfa,
      aracSayisi: araclar.length,
      durumlar,
      atlanan: atlananlar.length
    }
    this.bekleyen = { id, araclar, ozet }

    return {
      durum: 'hazir',
      onizleme: {
        onizlemeId: id,
        dosya: basename(yol),
        sayfa: okuma.sayfa,
        aySayfalari: bodrumAySayfalari(okuma.sayfalar),
        aracSayisi: araclar.length,
        durumlar,
        yeni: araclar.filter((a) => !mevcut.has(a.sasi)).length,
        guncellenecek: araclar.filter((a) => mevcut.has(a.sasi)).length,
        cikarilacak: [...mevcut].filter((s) => !dosyadaki.has(s)).length,
        atlananlar
      }
    }
  }

  /** Bodrum stokunu dosyayla eşitler. `yedekAl` değişiklikten önce çağrılır. */
  uygula(onizlemeId: string, kullaniciId: number | null, yedekAl: () => void): AktarimSonucu & { durum: BodrumDurumu } {
    if (!this.bekleyen || this.bekleyen.id !== onizlemeId) {
      throw new KullaniciHatasi('Önizleme bulunamadı. Lütfen Bodrum dosyasını yeniden okuyun.')
    }
    const { araclar, ozet } = this.bekleyen
    yedekAl()
    const sonuc = araclariAktar(this.db, araclar, null, kullaniciId, { kaynak: 'bodrum', esitle: 'BODRUM' })
    ayarKaydet(this.db, AYAR_SON, JSON.stringify({ ...ozet, zaman: new Date().toISOString().slice(0, 19).replace('T', ' ') }))
    islemKaydet(this.db, kullaniciId, 'bodrum.okundu', { dosya: ozet.dosya, sayfa: ozet.sayfa, ...sonuc })
    this.bekleyen = null
    return { ...sonuc, durum: this.durum() }
  }
}
