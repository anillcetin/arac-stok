import { hash, verify } from '@node-rs/argon2'
import type { Db } from '../db/baglanti'
import { KullaniciHatasi } from '../hatalar'
import { islemKaydet } from './islemKaydi'
import type { AuthDurum } from '@shared/ipc'
import { GIRIS_BEKLEME_SN, GIRIS_HATA_LIMITI } from '@shared/sabitler'

interface KullaniciSatiri {
  id: number
  kullanici_adi: string
  sifre_hash: string
}

/**
 * Kullanıcı adları büyük/küçük harf gözetmeden eşleşir. I, İ, ı ve i aynı sayılır;
 * böylece klavye dili ne olursa olsun "YONETICI" ile "yönetici" değil ama "yonetici" eşleşir.
 */
export function kullaniciAnahtari(kullaniciAdi: string): string {
  return kullaniciAdi.trim().toLocaleLowerCase('tr-TR').replace(/ı/g, 'i')
}

/**
 * Tek kullanıcılı yerel oturum. Oturum yalnızca ana süreç belleğinde tutulur;
 * uygulama kapanınca biter.
 */
export class AuthServisi {
  private oturum: { id: number; kullaniciAdi: string } | null = null
  private hataSayisi = 0
  private kilitBitis = 0
  private sahteHash: Promise<string> | null = null

  constructor(
    private readonly db: Db,
    private readonly simdi: () => number = Date.now
  ) {}

  kurulumGerekli(): boolean {
    const { n } = this.db.prepare('SELECT COUNT(*) AS n FROM kullanici').get() as { n: number }
    return n === 0
  }

  durum(): AuthDurum {
    return {
      kurulumGerekli: this.kurulumGerekli(),
      oturum: this.oturum ? { kullaniciAdi: this.oturum.kullaniciAdi } : null
    }
  }

  aktifKullaniciId(): number | null {
    return this.oturum?.id ?? null
  }

  async kurulum(kullaniciAdi: string, sifre: string): Promise<AuthDurum> {
    if (!this.kurulumGerekli()) throw new KullaniciHatasi('Kurulum zaten yapılmış.')
    const sifreHash = await hash(sifre)
    const sonuc = this.db
      .prepare('INSERT INTO kullanici (kullanici_adi, anahtar, sifre_hash) VALUES (?, ?, ?)')
      .run(kullaniciAdi.trim(), kullaniciAnahtari(kullaniciAdi), sifreHash)
    const id = Number(sonuc.lastInsertRowid)
    this.oturum = { id, kullaniciAdi: kullaniciAdi.trim() }
    islemKaydet(this.db, id, 'kullanici.olusturuldu')
    return this.durum()
  }

  async giris(kullaniciAdi: string, sifre: string): Promise<AuthDurum> {
    const kalan = Math.ceil((this.kilitBitis - this.simdi()) / 1000)
    if (kalan > 0) {
      throw new KullaniciHatasi(`Çok fazla hatalı deneme. ${kalan} saniye sonra tekrar deneyin.`)
    }

    const satir = this.db
      .prepare('SELECT id, kullanici_adi, sifre_hash FROM kullanici WHERE anahtar = ?')
      .get(kullaniciAnahtari(kullaniciAdi)) as KullaniciSatiri | undefined

    // Kullanıcı yoksa da doğrulama yapılır; böylece süre farkından kullanıcı adı anlaşılmaz.
    const dogru = satir
      ? await verify(satir.sifre_hash, sifre)
      : (await verify(await this.sahte(), sifre), false)

    if (!satir || !dogru) {
      this.hataSayisi++
      islemKaydet(this.db, null, 'giris.hatali', { kullaniciAdi: kullaniciAdi.trim() })
      if (this.hataSayisi >= GIRIS_HATA_LIMITI) {
        this.kilitBitis = this.simdi() + GIRIS_BEKLEME_SN * 1000
        this.hataSayisi = 0
      }
      throw new KullaniciHatasi('Kullanıcı adı veya şifre hatalı.')
    }

    this.hataSayisi = 0
    this.oturum = { id: satir.id, kullaniciAdi: satir.kullanici_adi }
    this.db.prepare("UPDATE kullanici SET son_giris = datetime('now') WHERE id = ?").run(satir.id)
    islemKaydet(this.db, satir.id, 'giris')
    return this.durum()
  }

  cikis(): AuthDurum {
    if (this.oturum) islemKaydet(this.db, this.oturum.id, 'cikis')
    this.oturum = null
    return this.durum()
  }

  async sifreDegistir(eskiSifre: string, yeniSifre: string): Promise<true> {
    if (!this.oturum) throw new KullaniciHatasi('Oturum açık değil.')
    const satir = this.db
      .prepare('SELECT sifre_hash FROM kullanici WHERE id = ?')
      .get(this.oturum.id) as Pick<KullaniciSatiri, 'sifre_hash'> | undefined
    if (!satir || !(await verify(satir.sifre_hash, eskiSifre))) {
      throw new KullaniciHatasi('Mevcut şifre hatalı.')
    }
    if (eskiSifre === yeniSifre) throw new KullaniciHatasi('Yeni şifre eskisiyle aynı olamaz.')
    this.db
      .prepare('UPDATE kullanici SET sifre_hash = ? WHERE id = ?')
      .run(await hash(yeniSifre), this.oturum.id)
    islemKaydet(this.db, this.oturum.id, 'sifre.degistirildi')
    return true
  }

  async kullaniciAdiDegistir(yeniAd: string, sifre: string): Promise<AuthDurum> {
    if (!this.oturum) throw new KullaniciHatasi('Oturum açık değil.')
    const satir = this.db.prepare('SELECT sifre_hash FROM kullanici WHERE id = ?').get(this.oturum.id) as
      | Pick<KullaniciSatiri, 'sifre_hash'>
      | undefined
    if (!satir || !(await verify(satir.sifre_hash, sifre))) throw new KullaniciHatasi('Şifre hatalı.')
    const anahtar = kullaniciAnahtari(yeniAd)
    const baska = this.db.prepare('SELECT id FROM kullanici WHERE anahtar = ? AND id <> ?').get(anahtar, this.oturum.id)
    if (baska) throw new KullaniciHatasi('Bu kullanıcı adı kullanılıyor.')
    this.db.prepare('UPDATE kullanici SET kullanici_adi = ?, anahtar = ? WHERE id = ?').run(yeniAd.trim(), anahtar, this.oturum.id)
    islemKaydet(this.db, this.oturum.id, 'kullaniciAdi.degistirildi', { eski: this.oturum.kullaniciAdi, yeni: yeniAd.trim() })
    this.oturum = { ...this.oturum, kullaniciAdi: yeniAd.trim() }
    return this.durum()
  }

  private sahte(): Promise<string> {
    this.sahteHash ??= hash('kullanici-yok-dogrulama')
    return this.sahteHash
  }
}
