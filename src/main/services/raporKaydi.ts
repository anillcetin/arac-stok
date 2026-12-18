import type { Db } from '../db/baglanti'
import { KullaniciHatasi } from '../hatalar'
import { aylikRapor, modelGrupAdlari, stoktakiMaliyetler } from './arac'
import { islemKaydet } from './islemKaydi'
import { maliyetOzetiHesapla } from '../../domain/maliyet'
import { donemAdi, donemAnahtari, donemAyristir, oncekiDonem, yilOzetiHesapla, type RaporAnligi, type YilOzeti } from '../../domain/donem'
import type { Karsilastirma, RaporGorunumu } from '@shared/ipc'

/**
 * Rapor kayıtları (IS-KURALLARI §12):
 * - Günlük: güncel rapor her açıldığında o günün kaydı yenilenir; "önceki gün" karşılaştırması bununla yapılır.
 * - Ay sonu: "Ayı kapat" ile o dönemin raporu dondurulur; ay sonu ve yıl sonu raporları bunlardan çıkar.
 */

/** Yerel tarih: 'YYYY-MM-DD' */
export function yerelGun(t = new Date()): string {
  return `${donemAnahtari(t.getFullYear(), t.getMonth() + 1)}-${String(t.getDate()).padStart(2, '0')}`
}

function anlikGuncel(db: Db): RaporAnligi {
  return { rapor: aylikRapor(db), modeller: modelGrupAdlari(db), maliyet: maliyetOzetiHesapla(stoktakiMaliyetler(db)) }
}

function kaydiOku(db: Db, sql: string, ...p: string[]): { anahtar: string; zaman: string; anlik: RaporAnligi } | null {
  const s = db.prepare(sql).get(...p) as { anahtar: string; zaman: string; veri: string } | undefined
  return s ? { anahtar: s.anahtar, zaman: s.zaman, anlik: JSON.parse(s.veri) as RaporAnligi } : null
}

function kaydet(db: Db, tur: 'gunluk' | 'ay_sonu', anahtar: string, anlik: RaporAnligi): void {
  db.prepare(
    `INSERT INTO rapor_kaydi (tur, anahtar, veri) VALUES (?, ?, ?)
     ON CONFLICT(tur, anahtar) DO UPDATE SET veri = excluded.veri, zaman = datetime('now')`
  ).run(tur, anahtar, JSON.stringify(anlik))
}

export function kapaliAylar(db: Db): string[] {
  return (db.prepare("SELECT anahtar FROM rapor_kaydi WHERE tur = 'ay_sonu' ORDER BY anahtar DESC").all() as { anahtar: string }[]).map(
    (s) => s.anahtar
  )
}

export function raporGorunumu(db: Db, donem: string, karsilastir: Karsilastirma, bugun = yerelGun()): RaporGorunumu {
  const buAy = bugun.slice(0, 7)
  let anlik: RaporAnligi
  let baslik: string
  let zaman: string | null = null
  let referansAy: string

  if (donem === 'guncel') {
    anlik = anlikGuncel(db)
    kaydet(db, 'gunluk', bugun, anlik)
    baslik = `${donemAdi(buAy)} · güncel`
    referansAy = buAy
  } else {
    if (!donemAyristir(donem)) throw new KullaniciHatasi('Geçersiz dönem.')
    const k = kaydiOku(db, "SELECT anahtar, zaman, veri FROM rapor_kaydi WHERE tur = 'ay_sonu' AND anahtar = ?", donem)
    if (!k) throw new KullaniciHatasi(`${donemAdi(donem)} ayı kapatılmamış.`)
    anlik = k.anlik
    zaman = k.zaman
    baslik = `${donemAdi(donem)} · ay sonu`
    referansAy = donem
  }

  let onceki: RaporGorunumu['onceki'] = null
  if (karsilastir === 'onceki_gun' && donem === 'guncel') {
    const k = kaydiOku(db, "SELECT anahtar, zaman, veri FROM rapor_kaydi WHERE tur = 'gunluk' AND anahtar < ? ORDER BY anahtar DESC LIMIT 1", bugun)
    if (k) onceki = { etiket: `Önceki gün (${k.anahtar.split('-').reverse().join('.')})`, zaman: k.zaman, ...k.anlik }
  } else if (karsilastir === 'onceki_ay') {
    const ay = oncekiDonem(referansAy)
    const k = kaydiOku(db, "SELECT anahtar, zaman, veri FROM rapor_kaydi WHERE tur = 'ay_sonu' AND anahtar = ?", ay)
    if (k) onceki = { etiket: `${donemAdi(ay)} ay sonu`, zaman: k.zaman, ...k.anlik }
  }

  return { donem, baslik, zaman, ...anlik, onceki, kapaliAylar: kapaliAylar(db), buAy }
}

/** Güncel raporu verilen dönemin ay sonu olarak kaydeder (yeniden kapatmak üzerine yazar). */
export function ayiKapat(db: Db, donem: string, kullaniciId: number | null, bugun = yerelGun()): { donem: string; uzerineYazildi: boolean } {
  if (!donemAyristir(donem)) throw new KullaniciHatasi('Geçersiz dönem.')
  const buAy = bugun.slice(0, 7)
  if (donem !== buAy && donem !== oncekiDonem(buAy)) {
    throw new KullaniciHatasi('Yalnızca içinde bulunulan ay ya da bir önceki ay kapatılabilir.')
  }
  const vardi = !!db.prepare("SELECT 1 FROM rapor_kaydi WHERE tur = 'ay_sonu' AND anahtar = ?").get(donem)
  kaydet(db, 'ay_sonu', donem, anlikGuncel(db))
  islemKaydet(db, kullaniciId, 'rapor.ayKapatildi', { donem, uzerineYazildi: vardi })
  return { donem, uzerineYazildi: vardi }
}

export function yilOzeti(db: Db, yil: number, bugun = yerelGun()): YilOzeti {
  const satirlar = db
    .prepare("SELECT anahtar, veri FROM rapor_kaydi WHERE tur = 'ay_sonu' AND anahtar LIKE ? ORDER BY anahtar")
    .all(`${yil}-%`) as { anahtar: string; veri: string }[]
  const aylar: { ay: number; kaynak: 'kapanis' | 'guncel'; anlik: RaporAnligi }[] = satirlar.map((s) => ({
    ay: Number(s.anahtar.slice(5, 7)),
    kaynak: 'kapanis',
    anlik: JSON.parse(s.veri) as RaporAnligi
  }))
  const buAy = bugun.slice(0, 7)
  if (buAy.startsWith(`${yil}-`) && !aylar.some((a) => a.ay === Number(buAy.slice(5, 7)))) {
    aylar.push({ ay: Number(buAy.slice(5, 7)), kaynak: 'guncel', anlik: anlikGuncel(db) })
  }
  return yilOzetiHesapla(yil, aylar)
}

export function aySonlari(db: Db): { donem: string; zaman: string }[] {
  return db
    .prepare("SELECT anahtar AS donem, zaman FROM rapor_kaydi WHERE tur = 'ay_sonu' ORDER BY anahtar DESC")
    .all() as { donem: string; zaman: string }[]
}

/** Yanlış kapatılan ayı geri alır. Kaydın içeriği işlem kaydında saklanır (gerekirse geri getirilebilir). */
export function aySonuGeriAl(db: Db, donem: string, kullaniciId: number | null): { donem: string; zaman: string }[] {
  const k = db.prepare("SELECT veri, zaman FROM rapor_kaydi WHERE tur = 'ay_sonu' AND anahtar = ?").get(donem) as
    | { veri: string; zaman: string }
    | undefined
  if (!k) throw new KullaniciHatasi(`${donemAdi(donem)} ay sonu kaydı yok.`)
  islemKaydet(db, kullaniciId, 'rapor.aySonuGeriAlindi', { donem, zaman: k.zaman, veri: k.veri })
  db.prepare("DELETE FROM rapor_kaydi WHERE tur = 'ay_sonu' AND anahtar = ?").run(donem)
  return aySonlari(db)
}
