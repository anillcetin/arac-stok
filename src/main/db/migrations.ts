import { islem, type Db } from './baglanti'

export interface Migration {
  surum: number
  ad: string
  sql: string
}

/**
 * Şema değişiklikleri yalnızca buraya yeni bir kayıt eklenerek yapılır.
 * Yayınlanmış bir migration'ın içeriği asla değiştirilmez.
 */
export const MIGRATIONS: readonly Migration[] = [
  {
    surum: 1,
    ad: 'temel tablolar',
    sql: `
      CREATE TABLE kullanici (
        id            INTEGER PRIMARY KEY,
        kullanici_adi TEXT    NOT NULL,
        anahtar       TEXT    NOT NULL UNIQUE,
        sifre_hash    TEXT    NOT NULL,
        olusturma     TEXT    NOT NULL DEFAULT (datetime('now')),
        son_giris     TEXT
      );

      CREATE TABLE ayar (
        anahtar TEXT PRIMARY KEY,
        deger   TEXT NOT NULL
      );

      CREATE TABLE islem_kaydi (
        id           INTEGER PRIMARY KEY,
        zaman        TEXT    NOT NULL DEFAULT (datetime('now')),
        kullanici_id INTEGER REFERENCES kullanici(id),
        islem        TEXT    NOT NULL,
        detay        TEXT
      );
      CREATE INDEX ix_islem_kaydi_zaman ON islem_kaydi(zaman);
    `
  },
  {
    surum: 2,
    ad: 'araç, danışman, model grubu, prim kalemi, durum geçmişi',
    sql: `
      CREATE TABLE model_grubu (
        id   INTEGER PRIMARY KEY,
        sira INTEGER NOT NULL UNIQUE,
        ad   TEXT    NOT NULL UNIQUE
      );

      CREATE TABLE model_kurali (
        id          INTEGER PRIMARY KEY,
        oncelik     INTEGER NOT NULL UNIQUE,
        hedef_sira  INTEGER NOT NULL,          -- model_grubu.sira; -1 = eşleşmedi say
        hepsi       TEXT    NOT NULL           -- JSON dizi: metin bunların hepsini içermeli
      );

      CREATE TABLE danisman (
        id           INTEGER PRIMARY KEY,
        ad           TEXT    NOT NULL,
        anahtar      TEXT    NOT NULL UNIQUE,
        rapor_sirasi INTEGER,                  -- Altunizade raporundaki sütun sırası; NULL = sütunu yok
        aktif        INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE arac (
        id                     INTEGER PRIMARY KEY,
        sasi                   TEXT    NOT NULL UNIQUE,
        sube                   TEXT    NOT NULL CHECK (sube IN ('ALTUNIZADE', 'BODRUM')),
        kanal                  TEXT    NOT NULL CHECK (kanal IN ('AB', 'PORTAL')),
        durum                  TEXT    NOT NULL CHECK (durum IN ('SATIS', 'OPSIYON', 'BOSTA')),
        bolum                  INTEGER NOT NULL DEFAULT 2 CHECK (bolum IN (1, 2)),
        model_metni            TEXT    NOT NULL,
        model_grubu_sira       INTEGER NOT NULL,
        model_yili             INTEGER,
        renk                   TEXT,
        danisman_id            INTEGER REFERENCES danisman(id),
        musteri_adi            TEXT,
        odeme_turu             TEXT,
        tahsis                 TEXT,
        animasyon_donemi       TEXT,
        dusum_ayi              TEXT,
        fatura_tarihi          TEXT,
        fatura_tutari_kurus    INTEGER,
        fiyat1                 REAL,
        fiyat2                 REAL,
        fiyat3                 REAL,
        kredi                  TEXT,
        po_tutari_kurus        INTEGER,
        tahmini_katilim_kurus  INTEGER,
        notlar                 TEXT,
        yapilacak_uygulama     TEXT,
        islem_baslama_tarihi   TEXT,
        odeme_tutari_kurus     INTEGER,
        lokasyon               TEXT,
        marj_yuzde             REAL,
        anahtar_teslim_kurus   INTEGER,
        kasko_degeri_kurus     INTEGER,
        otv_orani_elle         REAL,
        kaynak                 TEXT    NOT NULL DEFAULT 'elle',
        olusturma              TEXT    NOT NULL DEFAULT (datetime('now')),
        guncelleme             TEXT    NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX ix_arac_durum ON arac(sube, durum);

      CREATE TABLE prim_kalemi (
        id   INTEGER PRIMARY KEY,
        ad   TEXT NOT NULL UNIQUE
      );

      CREATE TABLE arac_prim (
        arac_id        INTEGER NOT NULL REFERENCES arac(id) ON DELETE CASCADE,
        prim_kalemi_id INTEGER NOT NULL REFERENCES prim_kalemi(id),
        tutar_kurus    INTEGER NOT NULL,
        PRIMARY KEY (arac_id, prim_kalemi_id)
      );

      CREATE TABLE durum_gecmisi (
        id           INTEGER PRIMARY KEY,
        arac_id      INTEGER NOT NULL REFERENCES arac(id) ON DELETE CASCADE,
        zaman        TEXT    NOT NULL DEFAULT (datetime('now')),
        eski_durum   TEXT,
        yeni_durum   TEXT    NOT NULL,
        danisman_id  INTEGER REFERENCES danisman(id),
        kullanici_id INTEGER REFERENCES kullanici(id),
        kaynak       TEXT    NOT NULL CHECK (kaynak IN ('elle', 'excel', 'bodrum'))
      );
      CREATE INDEX ix_durum_gecmisi_arac ON durum_gecmisi(arac_id, zaman);
    `
  },
  {
    surum: 3,
    ad: 'model görselleri',
    sql: `
      CREATE TABLE model_gorseli (
        model_grubu_sira INTEGER PRIMARY KEY,
        dosya            TEXT NOT NULL,
        guncelleme       TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `
  },
  {
    surum: 4,
    ad: 'rapor kayıtları (günlük, ay sonu)',
    sql: `
      CREATE TABLE rapor_kaydi (
        id      INTEGER PRIMARY KEY,
        tur     TEXT NOT NULL CHECK (tur IN ('gunluk', 'ay_sonu')),
        anahtar TEXT NOT NULL,
        zaman   TEXT NOT NULL DEFAULT (datetime('now')),
        veri    TEXT NOT NULL,
        UNIQUE (tur, anahtar)
      );
    `
  },
  {
    surum: 5,
    ad: 'eski adlar (danışman ve prim kalemi yeniden adlandırma)',
    sql: `
      -- Yeniden adlandırılan danışman / prim kaleminin eski adı: Excel ve Bodrum dosyaları eski adı
      -- kullanmaya devam etse de aynı kayda bağlanır.
      CREATE TABLE danisman_takma_ad (
        anahtar     TEXT    PRIMARY KEY,
        danisman_id INTEGER NOT NULL REFERENCES danisman(id)
      );
      CREATE TABLE prim_kalemi_takma_ad (
        ad             TEXT    PRIMARY KEY,
        prim_kalemi_id INTEGER NOT NULL REFERENCES prim_kalemi(id)
      );
    `
  },
  {
    surum: 6,
    ad: 'araç kaydı: elle model grubu, stok dışı, alan geçmişi, renk görseli',
    sql: `
      -- Model grubu kural yerine elle seçildiyse 1: kural değişikliği ve aktarım bu grubu değiştirmez
      ALTER TABLE arac ADD COLUMN model_grubu_elle INTEGER NOT NULL DEFAULT 0;
      -- Stoktan çıkan araç silinmez; nedeni ve tarihi tutulur, liste ve raporlara girmez
      ALTER TABLE arac ADD COLUMN stok_disi TEXT CHECK (stok_disi IN ('TESLIM', 'IADE', 'BODRUMA_GITTI', 'DIGER'));
      ALTER TABLE arac ADD COLUMN stok_disi_tarih TEXT;
      ALTER TABLE arac ADD COLUMN stok_disi_not TEXT;
      CREATE INDEX ix_arac_stok_disi ON arac(stok_disi);

      CREATE TABLE arac_degisiklik (
        id           INTEGER PRIMARY KEY,
        arac_id      INTEGER NOT NULL REFERENCES arac(id) ON DELETE CASCADE,
        zaman        TEXT    NOT NULL DEFAULT (datetime('now')),
        kullanici_id INTEGER REFERENCES kullanici(id),
        kaynak       TEXT    NOT NULL CHECK (kaynak IN ('elle', 'toplu', 'excel', 'bodrum')),
        alan         TEXT    NOT NULL,
        eski         TEXT,
        yeni         TEXT
      );
      CREATE INDEX ix_arac_degisiklik_arac ON arac_degisiklik(arac_id, zaman);

      CREATE TABLE model_renk_gorseli (
        model_grubu_sira INTEGER NOT NULL,
        renk_anahtari    TEXT    NOT NULL,
        dosya            TEXT    NOT NULL,
        guncelleme       TEXT    NOT NULL DEFAULT (datetime('now')),
        PRIMARY KEY (model_grubu_sira, renk_anahtari)
      );
    `
  },
  {
    surum: 7,
    ad: 'maliyet girdileri (IS-KURALLARI §16)',
    sql: `
      ALTER TABLE arac ADD COLUMN alis_kurus INTEGER;
      ALTER TABLE arac ADD COLUMN katilim_kurus INTEGER;
      ALTER TABLE arac ADD COLUMN mtv_kurus INTEGER;
      ALTER TABLE arac ADD COLUMN ekp_kurus INTEGER;
      ALTER TABLE arac ADD COLUMN bandrol_kurus INTEGER;
    `
  },
  {
    surum: 8,
    ad: 'müşavirlik, araç bazında prim oranları, Bodrum araç maliyeti (IS-KURALLARI §16)',
    // Excel modelindeki "Bandrol" satırı aslında müşavirlik; alış fiyatı = Fatura Tutarı (G).
    // Mevcut Altunizade araçlarına o anki ayardaki oranlar ve müşavirlik yazılır; ayar sonradan değişse de kârları değişmez.
    sql: `
      ALTER TABLE arac RENAME COLUMN bandrol_kurus TO musavirlik_kurus;
      ALTER TABLE arac ADD COLUMN perakende_primi_yuzde REAL;
      ALTER TABLE arac ADD COLUMN bayi_kalite_primi_yuzde REAL;
      ALTER TABLE arac ADD COLUMN risturn_yuzde REAL;
      ALTER TABLE arac ADD COLUMN arac_maliyeti_kurus INTEGER;

      UPDATE arac SET fatura_tutari_kurus = alis_kurus WHERE fatura_tutari_kurus IS NULL AND alis_kurus IS NOT NULL;

      UPDATE arac SET
        perakende_primi_yuzde = COALESCE(perakende_primi_yuzde, ROUND(100 * COALESCE(
          (SELECT json_extract(deger, '$.perakendePrimi') FROM ayar WHERE anahtar = 'maliyet.ayarlar' AND json_valid(deger)), 0.03), 6)),
        bayi_kalite_primi_yuzde = COALESCE(bayi_kalite_primi_yuzde, ROUND(100 * COALESCE(
          (SELECT json_extract(deger, '$.bayiKalitePrimi') FROM ayar WHERE anahtar = 'maliyet.ayarlar' AND json_valid(deger)), 0.01), 6)),
        risturn_yuzde = COALESCE(risturn_yuzde, ROUND(100 * COALESCE(
          (SELECT json_extract(deger, '$.risturn') FROM ayar WHERE anahtar = 'maliyet.ayarlar' AND json_valid(deger)), 0.015), 6)),
        musavirlik_kurus = COALESCE(musavirlik_kurus,
          (SELECT json_extract(deger, '$.varsayilanBandrolKurus') FROM ayar WHERE anahtar = 'maliyet.ayarlar' AND json_valid(deger)), 515000)
      WHERE sube = 'ALTUNIZADE';
    `
  }
]

export class MigrationHatasi extends Error {}

/** Uygulamanın bildiği en yüksek şema sürümü (yedek denetimi için). */
export function enYuksekSurum(): number {
  return MIGRATIONS[MIGRATIONS.length - 1]!.surum
}

/** Bekleyen migration'ları sırayla, her birini ayrı işlemde uygular. Güncel sürümü döner. */
export function migrate(db: Db, liste: readonly Migration[] = MIGRATIONS): number {
  for (let i = 0; i < liste.length; i++) {
    if (liste[i]!.surum !== i + 1) {
      throw new MigrationHatasi(`Migration sırası bozuk: ${i + 1}. kayıt sürüm ${liste[i]!.surum}`)
    }
  }

  db.exec(`CREATE TABLE IF NOT EXISTS schema_surumu (
    surum    INTEGER PRIMARY KEY,
    ad       TEXT NOT NULL,
    uygulama TEXT NOT NULL DEFAULT (datetime('now'))
  )`)

  const mevcut =
    (db.prepare('SELECT MAX(surum) AS s FROM schema_surumu').get() as unknown as { s: number | null }).s ?? 0

  if (mevcut > liste.length) {
    throw new MigrationHatasi(
      `Veritabanı sürümü (${mevcut}) bu uygulamadan yeni (${liste.length}). Uygulamayı güncelleyin.`
    )
  }

  const kaydet = db.prepare('INSERT INTO schema_surumu (surum, ad) VALUES (?, ?)')
  for (const m of liste.slice(mevcut)) {
    islem(db, () => {
      db.exec(m.sql)
      kaydet.run(m.surum, m.ad)
    })
  }
  return liste.length
}
