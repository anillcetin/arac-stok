import { hash, verify } from "@node-rs/argon2";
import type { Db } from "../db/baglanti";
import { KullaniciHatasi } from "../hatalar";
import { islemKaydet } from "./islemKaydi";
import type { AuthDurum } from "@shared/ipc";
import { GIRIS_BEKLEME_SN, GIRIS_HATA_LIMITI } from "@shared/sabitler";
import { ayarGetir, ayarKaydet } from "./ayar";
import { SIFIRLAMA_ACIK_ANAHTARI } from "../sifirlamaAnahtari";
import {
  SIFIRLAMA_GECERLILIK_SAAT,
  sifirlamaKoduDogrula,
  talepKoduUret,
} from "../sifirlama";

const TALEP_AYARI = "sifirlama.talep";

interface SifirlamaTalebi {
  kod: string;
  bitis: number;
}

interface KullaniciSatiri {
  id: number;
  kullanici_adi: string;
  sifre_hash: string;
}

/**
 * Kullanıcı adları büyük/küçük harf gözetmeden eşleşir. I, İ, ı ve i aynı sayılır;
 * böylece klavye dili ne olursa olsun "YONETICI" ile "yönetici" değil ama "yonetici" eşleşir.
 */
export function kullaniciAnahtari(kullaniciAdi: string): string {
  return kullaniciAdi.trim().toLocaleLowerCase("tr-TR").replace(/ı/g, "i");
}

/**
 * Tek kullanıcılı yerel oturum. Oturum yalnızca ana süreç belleğinde tutulur;
 * uygulama kapanınca biter.
 */
export class AuthServisi {
  private oturum: { id: number; kullaniciAdi: string } | null = null;
  private hataSayisi = 0;
  private kilitBitis = 0;
  private sahteHash: Promise<string> | null = null;

  constructor(
    private readonly db: Db,
    private readonly simdi: () => number = Date.now,
    private readonly acikAnahtar: string | null = SIFIRLAMA_ACIK_ANAHTARI,
  ) {}

  kurulumGerekli(): boolean {
    const { n } = this.db
      .prepare("SELECT COUNT(*) AS n FROM kullanici")
      .get() as { n: number };
    return n === 0;
  }

  durum(): AuthDurum {
    return {
      kurulumGerekli: this.kurulumGerekli(),
      oturum: this.oturum ? { kullaniciAdi: this.oturum.kullaniciAdi } : null,
    };
  }

  aktifKullaniciId(): number | null {
    return this.oturum?.id ?? null;
  }

  async kurulum(kullaniciAdi: string, sifre: string): Promise<AuthDurum> {
    if (!this.kurulumGerekli())
      throw new KullaniciHatasi("Kurulum zaten yapılmış.");
    const sifreHash = await hash(sifre);
    const sonuc = this.db
      .prepare(
        "INSERT INTO kullanici (kullanici_adi, anahtar, sifre_hash) VALUES (?, ?, ?)",
      )
      .run(kullaniciAdi.trim(), kullaniciAnahtari(kullaniciAdi), sifreHash);
    const id = Number(sonuc.lastInsertRowid);
    this.oturum = { id, kullaniciAdi: kullaniciAdi.trim() };
    islemKaydet(this.db, id, "kullanici.olusturuldu");
    return this.durum();
  }

  async giris(kullaniciAdi: string, sifre: string): Promise<AuthDurum> {
    this.kilitDenetle();

    const satir = this.db
      .prepare(
        "SELECT id, kullanici_adi, sifre_hash FROM kullanici WHERE anahtar = ?",
      )
      .get(kullaniciAnahtari(kullaniciAdi)) as KullaniciSatiri | undefined;

    // Kullanıcı yoksa da doğrulama yapılır; böylece süre farkından kullanıcı adı anlaşılmaz.
    const dogru = satir
      ? await verify(satir.sifre_hash, sifre)
      : (await verify(await this.sahte(), sifre), false);

    if (!satir || !dogru) {
      islemKaydet(this.db, null, "giris.hatali", {
        kullaniciAdi: kullaniciAdi.trim(),
      });
      this.hataSay();
      throw new KullaniciHatasi("Kullanıcı adı veya şifre hatalı.");
    }

    this.hataSayisi = 0;
    this.oturum = { id: satir.id, kullaniciAdi: satir.kullanici_adi };
    this.db
      .prepare("UPDATE kullanici SET son_giris = datetime('now') WHERE id = ?")
      .run(satir.id);
    islemKaydet(this.db, satir.id, "giris");
    return this.durum();
  }

  cikis(): AuthDurum {
    if (this.oturum) islemKaydet(this.db, this.oturum.id, "cikis");
    this.oturum = null;
    return this.durum();
  }

  async sifreDegistir(eskiSifre: string, yeniSifre: string): Promise<true> {
    if (!this.oturum) throw new KullaniciHatasi("Oturum açık değil.");
    const satir = this.db
      .prepare("SELECT sifre_hash FROM kullanici WHERE id = ?")
      .get(this.oturum.id) as Pick<KullaniciSatiri, "sifre_hash"> | undefined;
    if (!satir || !(await verify(satir.sifre_hash, eskiSifre))) {
      throw new KullaniciHatasi("Mevcut şifre hatalı.");
    }
    if (eskiSifre === yeniSifre)
      throw new KullaniciHatasi("Yeni şifre eskisiyle aynı olamaz.");
    this.db
      .prepare("UPDATE kullanici SET sifre_hash = ? WHERE id = ?")
      .run(await hash(yeniSifre), this.oturum.id);
    islemKaydet(this.db, this.oturum.id, "sifre.degistirildi");
    return true;
  }

  async kullaniciAdiDegistir(
    yeniAd: string,
    sifre: string,
  ): Promise<AuthDurum> {
    if (!this.oturum) throw new KullaniciHatasi("Oturum açık değil.");
    const satir = this.db
      .prepare("SELECT sifre_hash FROM kullanici WHERE id = ?")
      .get(this.oturum.id) as Pick<KullaniciSatiri, "sifre_hash"> | undefined;
    if (!satir || !(await verify(satir.sifre_hash, sifre)))
      throw new KullaniciHatasi("Şifre hatalı.");
    const anahtar = kullaniciAnahtari(yeniAd);
    const baska = this.db
      .prepare("SELECT id FROM kullanici WHERE anahtar = ? AND id <> ?")
      .get(anahtar, this.oturum.id);
    if (baska) throw new KullaniciHatasi("Bu kullanıcı adı kullanılıyor.");
    this.db
      .prepare(
        "UPDATE kullanici SET kullanici_adi = ?, anahtar = ? WHERE id = ?",
      )
      .run(yeniAd.trim(), anahtar, this.oturum.id);
    islemKaydet(this.db, this.oturum.id, "kullaniciAdi.degistirildi", {
      eski: this.oturum.kullaniciAdi,
      yeni: yeniAd.trim(),
    });
    this.oturum = { ...this.oturum, kullaniciAdi: yeniAd.trim() };
    return this.durum();
  }

  /**
   * Unutulan şifre için talep kodu. Süresi dolmamış talep varsa aynısı döner;
   * böylece ekran yeniden açılınca geliştiriciye gönderilmiş kod geçersizleşmez.
   */
  sifirlamaTalebi(): { talepKodu: string; bitis: string } {
    if (this.kurulumGerekli())
      throw new KullaniciHatasi("Henüz kullanıcı oluşturulmamış.");
    if (!this.acikAnahtar) {
      throw new KullaniciHatasi(
        "Bu kurulumda şifre sıfırlama tanımlı değil. Geliştiriciye başvurun.",
      );
    }
    let talep = this.talepOku();
    if (!talep) {
      talep = {
        kod: talepKoduUret(),
        bitis: this.simdi() + SIFIRLAMA_GECERLILIK_SAAT * 3600_000,
      };
      ayarKaydet(this.db, TALEP_AYARI, JSON.stringify(talep));
      islemKaydet(this.db, null, "sifre.sifirlamaTalebi");
    }
    return { talepKodu: talep.kod, bitis: new Date(talep.bitis).toISOString() };
  }

  /** Geliştiricinin verdiği sıfırlama kodu doğruysa tek kullanıcının şifresini değiştirir. */
  async sifirla(
    sifirlamaKodu: string,
    yeniSifre: string,
  ): Promise<{ kullaniciAdi: string }> {
    this.kilitDenetle();
    const talep = this.talepOku();
    if (!this.acikAnahtar || !talep) {
      throw new KullaniciHatasi(
        "Talep kodunun süresi dolmuş. Yeni bir talep kodu alın.",
      );
    }
    if (!sifirlamaKoduDogrula(this.acikAnahtar, talep.kod, sifirlamaKodu)) {
      islemKaydet(this.db, null, "sifre.sifirlamaHatali");
      this.hataSay();
      throw new KullaniciHatasi(
        "Sıfırlama kodu hatalı. Kodu eksiksiz kopyaladığınızdan emin olun.",
      );
    }
    const satir = this.db
      .prepare("SELECT id, kullanici_adi FROM kullanici ORDER BY id LIMIT 1")
      .get() as Pick<KullaniciSatiri, "id" | "kullanici_adi"> | undefined;
    if (!satir) throw new KullaniciHatasi("Kullanıcı bulunamadı.");
    this.db
      .prepare("UPDATE kullanici SET sifre_hash = ? WHERE id = ?")
      .run(await hash(yeniSifre), satir.id);
    this.db.prepare("DELETE FROM ayar WHERE anahtar = ?").run(TALEP_AYARI);
    this.hataSayisi = 0;
    this.kilitBitis = 0;
    islemKaydet(this.db, satir.id, "sifre.sifirlandi");
    return { kullaniciAdi: satir.kullanici_adi };
  }

  private talepOku(): SifirlamaTalebi | null {
    const ham = ayarGetir(this.db, TALEP_AYARI);
    if (!ham) return null;
    try {
      const t = JSON.parse(ham) as SifirlamaTalebi;
      if (
        typeof t.kod === "string" &&
        typeof t.bitis === "number" &&
        t.bitis > this.simdi()
      )
        return t;
    } catch {
      // bozuk kayıt: yok say, yenisi üretilir
    }
    this.db.prepare("DELETE FROM ayar WHERE anahtar = ?").run(TALEP_AYARI);
    return null;
  }

  private kilitDenetle(): void {
    const kalan = Math.ceil((this.kilitBitis - this.simdi()) / 1000);
    if (kalan > 0) {
      throw new KullaniciHatasi(
        `Çok fazla hatalı deneme. ${kalan} saniye sonra tekrar deneyin.`,
      );
    }
  }

  private hataSay(): void {
    this.hataSayisi++;
    if (this.hataSayisi >= GIRIS_HATA_LIMITI) {
      this.kilitBitis = this.simdi() + GIRIS_BEKLEME_SN * 1000;
      this.hataSayisi = 0;
    }
  }

  private sahte(): Promise<string> {
    this.sahteHash ??= hash("kullanici-yok-dogrulama");
    return this.sahteHash;
  }
}
