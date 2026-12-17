import { mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { veritabaniAc } from '../../src/main/db/baglanti'
import { migrate, MigrationHatasi, MIGRATIONS } from '../../src/main/db/migrations'
import { AuthServisi, kullaniciAnahtari } from '../../src/main/services/auth'
import { ayarGetir, ayarKaydet, temaGetir } from '../../src/main/services/ayar'
import { eskiYedekleriTemizle, yedekAl, yedekDosyaAdi, yedekleriListele } from '../../src/main/services/yedek'
import { cagriIsle, type Isleyiciler } from '../../src/main/ipc/dagitici'
import { KullaniciHatasi } from '../../src/main/hatalar'

vi.mock('../../src/main/log', () => ({ log: vi.fn(), logKlasoru: vi.fn() }))

function yeniDb() {
  const db = veritabaniAc(':memory:')
  migrate(db)
  return db
}

describe('migrate', () => {
  it('boş veritabanına tüm migrationları uygular ve tekrar çalıştırınca bir şey yapmaz', () => {
    const db = veritabaniAc(':memory:')
    expect(migrate(db)).toBe(MIGRATIONS.length)
    expect(migrate(db)).toBe(MIGRATIONS.length)
    const n = db.prepare('SELECT COUNT(*) AS n FROM schema_surumu').get() as { n: number }
    expect(n.n).toBe(MIGRATIONS.length)
  })

  it('uygulamadan yeni bir veritabanını reddeder', () => {
    const db = veritabaniAc(':memory:')
    migrate(db)
    db.prepare('INSERT INTO schema_surumu (surum, ad) VALUES (?, ?)').run(99, 'gelecek')
    expect(() => migrate(db)).toThrow(MigrationHatasi)
  })

  it('hatalı migration yarım kalmaz (işlem geri alınır)', () => {
    const db = veritabaniAc(':memory:')
    const liste = [...MIGRATIONS, { surum: MIGRATIONS.length + 1, ad: 'bozuk', sql: 'CREATE TABLE x(a); BOZUK SQL;' }]
    expect(() => migrate(db, liste)).toThrow()
    const tablo = db.prepare("SELECT name FROM sqlite_master WHERE name = 'x'").get()
    expect(tablo).toBeUndefined()
  })

  it('sırası bozuk migration listesini reddeder', () => {
    const db = veritabaniAc(':memory:')
    expect(() => migrate(db, [{ surum: 2, ad: 'a', sql: '' }])).toThrow(MigrationHatasi)
  })
})

describe('ayar', () => {
  it('kaydeder, günceller ve tema varsayılanı açıktır', () => {
    const db = yeniDb()
    expect(temaGetir(db)).toBe('acik')
    ayarKaydet(db, 'tema', 'koyu')
    expect(temaGetir(db)).toBe('koyu')
    ayarKaydet(db, 'tema', 'acik')
    expect(ayarGetir(db, 'tema')).toBe('acik')
  })
})

describe('AuthServisi', () => {
  it('kullanıcı adını Türkçe kurallara göre eşler', () => {
    expect(kullaniciAnahtari(' İSMAİL ')).toBe('ismail')
    expect(kullaniciAnahtari('IŞIK')).toBe('işik')
    expect(kullaniciAnahtari('YONETICI')).toBe(kullaniciAnahtari('yönetici'.replace('ö', 'o')))
  })

  it('ilk kurulum, giriş, çıkış ve şifre değişikliği', async () => {
    const db = yeniDb()
    const auth = new AuthServisi(db)
    expect(auth.durum()).toEqual({ kurulumGerekli: true, oturum: null })

    const d = await auth.kurulum('Yonetici', 'gizli-sifre-1')
    expect(d.oturum?.kullaniciAdi).toBe('Yonetici')
    await expect(auth.kurulum('ikinci', 'gizli-sifre-2')).rejects.toThrow(KullaniciHatasi)

    auth.cikis()
    expect(auth.aktifKullaniciId()).toBeNull()

    await expect(auth.giris('yonetici', 'yanlis-sifre')).rejects.toThrow('hatalı')
    const g = await auth.giris('YONETICI', 'gizli-sifre-1')
    expect(g.oturum?.kullaniciAdi).toBe('Yonetici')

    await expect(auth.sifreDegistir('yanlis', 'yeni-sifre-123')).rejects.toThrow('Mevcut şifre')
    await auth.sifreDegistir('gizli-sifre-1', 'yeni-sifre-123')
    auth.cikis()
    await expect(auth.giris('yonetici', 'gizli-sifre-1')).rejects.toThrow()
    await expect(auth.giris('yonetici', 'yeni-sifre-123')).resolves.toBeTruthy()
  })

  it('art arda 5 hatalı denemeden sonra 30 sn bekletir', async () => {
    const db = yeniDb()
    let zaman = 1_000_000
    const auth = new AuthServisi(db, () => zaman)
    await auth.kurulum('yonetici', 'gizli-sifre-1')
    auth.cikis()
    for (let i = 0; i < 5; i++) {
      await expect(auth.giris('yonetici', 'yanlis')).rejects.toThrow('hatalı')
    }
    await expect(auth.giris('yonetici', 'gizli-sifre-1')).rejects.toThrow('saniye sonra')
    zaman += 30_001
    await expect(auth.giris('yonetici', 'gizli-sifre-1')).resolves.toBeTruthy()
  })

  it('şifreyi düz metin olarak saklamaz ve işlem kaydına yazmaz', async () => {
    const db = yeniDb()
    const auth = new AuthServisi(db)
    await auth.kurulum('yonetici', 'gizli-sifre-1')
    const k = db.prepare('SELECT sifre_hash FROM kullanici').get() as { sifre_hash: string }
    expect(k.sifre_hash.startsWith('$argon2')).toBe(true)
    const kayitlar = JSON.stringify(db.prepare('SELECT * FROM islem_kaydi').all())
    expect(kayitlar).not.toContain('gizli-sifre-1')
  })
})

describe('yedek', () => {
  it('dosya adını tarihten üretir', () => {
    expect(yedekDosyaAdi(new Date(2026, 11, 16, 9, 5, 3))).toBe('stok-20261216-090503.db')
  })

  it('yedek alır, aynı saniyede çakışmaz, eskileri temizler', () => {
    const klasor = mkdtempSync(join(tmpdir(), 'yedek-'))
    const db = yeniDb()
    ayarKaydet(db, 'deneme', '1')
    const t = new Date(2026, 11, 16, 10, 0, 0)
    const a = yedekAl(db, klasor, t)
    const b = yedekAl(db, klasor, t)
    expect(a.dosya).toBe('stok-20261216-100000.db')
    expect(b.dosya).toBe('stok-20261216-100000-2.db')
    expect(yedekleriListele(klasor).map((y) => y.dosya)).toEqual([b.dosya, a.dosya])

    const kopya = veritabaniAc(join(klasor, a.dosya))
    expect(ayarGetir(kopya, 'deneme')).toBe('1')
    kopya.close()

    for (let i = 1; i <= 4; i++) yedekAl(db, klasor, new Date(2026, 11, 17, 10, 0, i))
    writeFileSync(join(klasor, 'baska-dosya.txt'), 'x')
    const silinen = eskiYedekleriTemizle(klasor, 3)
    expect(silinen).toEqual(['stok-20261217-100001.db', b.dosya, a.dosya])
    expect(readdirSync(klasor)).toContain('baska-dosya.txt')
    expect(yedekleriListele(klasor)).toHaveLength(3)
  })
})

describe('IPC dağıtıcı', () => {
  const isleyiciler = {
    'uygulama:bilgi': () => ({ ad: 'a', surum: '1', gelistiren: 'g', isKurallari: 'i', veriKlasoru: 'v' }),
    'auth:giris': (g: { kullaniciAdi: string }) => {
      if (g.kullaniciAdi === 'hata') throw new KullaniciHatasi('Kullanıcı adı veya şifre hatalı.')
      if (g.kullaniciAdi === 'patla') throw new Error('iç detay')
      return { kurulumGerekli: false, oturum: { kullaniciAdi: g.kullaniciAdi } }
    },
    'yedek:liste': () => []
  } as unknown as Isleyiciler

  it('girdiyi doğrular', async () => {
    const r = await cagriIsle('auth:giris', { kullaniciAdi: '', sifre: '' }, isleyiciler, () => false)
    expect(r.ok).toBe(false)
  })

  it('oturum gerektiren kanalı oturumsuz reddeder', async () => {
    const r = await cagriIsle('yedek:liste', undefined, isleyiciler, () => false)
    expect(r).toEqual({ ok: false, hata: expect.stringContaining('Oturum') })
    const r2 = await cagriIsle('yedek:liste', undefined, isleyiciler, () => true)
    expect(r2).toEqual({ ok: true, veri: [] })
  })

  it('kullanıcı hatasını gösterir, iç hatayı gizler', async () => {
    const a = await cagriIsle('auth:giris', { kullaniciAdi: 'hata', sifre: 'x' }, isleyiciler, () => false)
    expect(a).toEqual({ ok: false, hata: 'Kullanıcı adı veya şifre hatalı.' })
    const b = await cagriIsle('auth:giris', { kullaniciAdi: 'patla', sifre: 'x' }, isleyiciler, () => false)
    expect(b.ok).toBe(false)
    expect(JSON.stringify(b)).not.toContain('iç detay')
  })

  it('bilinmeyen kanalı reddeder', async () => {
    const r = await cagriIsle('yok:kanal' as never, undefined, isleyiciler, () => true)
    expect(r.ok).toBe(false)
  })
})
