import type { Db } from '../db/baglanti'
import { ARAC_ALANLARI, DURUM_ADI, KANAL_ADI, STOK_DISI_ADI, type Durum, type StokDisiNedeni } from '@shared/arac'

/** Alan bazında değişiklik kaydı (IS-KURALLARI §15). Değerler okunur biçimde (ad, TL) saklanır. */

export type GecmisKaynagi = 'elle' | 'toplu' | 'excel' | 'bodrum'
type Deger = string | number | null | undefined

const tl = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 2 })

function okunur(db: Db, kolon: string, d: Deger): string | null {
  if (d === null || d === undefined || d === '') return null
  switch (kolon) {
    case 'durum':
      return DURUM_ADI[d as Durum] ?? String(d)
    case 'kanal':
      return KANAL_ADI[d as 'AB' | 'PORTAL'] ?? String(d)
    case 'stok_disi':
      return STOK_DISI_ADI[d as StokDisiNedeni] ?? String(d)
    case 'danisman_id':
      return (db.prepare('SELECT ad FROM danisman WHERE id = ?').get(d) as { ad: string } | undefined)?.ad ?? `#${d}`
    case 'model_grubu_sira':
      return (db.prepare('SELECT ad FROM model_grubu WHERE sira = ?').get(d) as { ad: string } | undefined)?.ad ?? String(d)
  }
  const alan = ARAC_ALANLARI.find((a) => a.kolon === kolon)
  if (alan?.tur === 'kurus') return tl.format(Number(d) / 100)
  return String(d)
}

const ALAN_ADI: Record<string, string> = {
  ...Object.fromEntries(ARAC_ALANLARI.map((a) => [a.kolon, a.ad])),
  stok_disi: 'Stok durumu',
  primler: 'Prim kalemleri',
  kayit: 'Kayıt'
}

/** `eski` satırla `yeni` değerleri karşılaştırır; farklı olan her alan için bir kayıt yazar. */
export function farklariYaz(
  db: Db,
  aracId: number,
  eski: Record<string, Deger>,
  yeni: Record<string, Deger>,
  kaynak: GecmisKaynagi,
  kullaniciId: number | null
): number {
  const yaz = db.prepare('INSERT INTO arac_degisiklik (arac_id, kullanici_id, kaynak, alan, eski, yeni) VALUES (?, ?, ?, ?, ?, ?)')
  let n = 0
  for (const [kolon, y] of Object.entries(yeni)) {
    const e = eski[kolon]
    const norm = (v: Deger) => (v === undefined || v === '' ? null : v)
    if (norm(e) === norm(y)) continue
    // Sayısal alanlarda 1 ile 1.0 aynıdır
    if (typeof e === 'number' && typeof y === 'number' && Math.abs(e - y) < 1e-9) continue
    const eo = kolon === 'stok_disi' && e === null ? 'Stokta' : okunur(db, kolon, e)
    const yo = kolon === 'stok_disi' && y === null ? 'Stokta' : okunur(db, kolon, y)
    if (eo === yo) continue
    yaz.run(aracId, kullaniciId, kaynak, ALAN_ADI[kolon] ?? kolon, eo, yo)
    n++
  }
  return n
}

export function notYaz(db: Db, aracId: number, alan: string, metin: string, kaynak: GecmisKaynagi, kullaniciId: number | null): void {
  db.prepare('INSERT INTO arac_degisiklik (arac_id, kullanici_id, kaynak, alan, eski, yeni) VALUES (?, ?, ?, ?, NULL, ?)').run(
    aracId,
    kullaniciId,
    kaynak,
    ALAN_ADI[alan] ?? alan,
    metin
  )
}

const primOzeti = (p: { kalem: string; tutarKurus: number }[]) =>
  p.length ? p.map((x) => `${x.kalem}: ${tl.format(x.tutarKurus / 100)}`).join(', ') : null

/**
 * Aracın prim kalemlerini yeniden yazar. Eski (yeniden adlandırılmış) başlıklar takma adla aynı kaleme gider.
 * `kaynak` verilirse önceki halden farklıysa geçmişe tek satır yazılır.
 */
export function primleriYaz(
  db: Db,
  aracId: number,
  primler: { kalem: string; tutarKurus: number }[],
  kaynak: GecmisKaynagi | null,
  kullaniciId: number | null
): void {
  const oku = () =>
    db
      .prepare(
        `SELECT pk.ad AS kalem, ap.tutar_kurus AS tutarKurus FROM arac_prim ap JOIN prim_kalemi pk ON pk.id = ap.prim_kalemi_id
         WHERE ap.arac_id = ? ORDER BY pk.ad`
      )
      .all(aracId) as { kalem: string; tutarKurus: number }[]
  const once = kaynak ? primOzeti(oku()) : null
  db.prepare('DELETE FROM arac_prim WHERE arac_id = ?').run(aracId)
  const takma = db.prepare('SELECT prim_kalemi_id AS id FROM prim_kalemi_takma_ad WHERE ad = ?')
  const kalemEkle = db.prepare('INSERT INTO prim_kalemi (ad) VALUES (?) ON CONFLICT(ad) DO NOTHING')
  const kalemBul = db.prepare('SELECT id FROM prim_kalemi WHERE ad = ?')
  const ekle = db.prepare(
    `INSERT INTO arac_prim (arac_id, prim_kalemi_id, tutar_kurus) VALUES (?, ?, ?)
     ON CONFLICT(arac_id, prim_kalemi_id) DO UPDATE SET tutar_kurus = tutar_kurus + excluded.tutar_kurus`
  )
  for (const p of primler) {
    if (!p.kalem.trim() || p.tutarKurus === 0) continue
    let k = takma.get(p.kalem.trim()) as { id: number } | undefined
    if (!k) {
      kalemEkle.run(p.kalem.trim())
      k = kalemBul.get(p.kalem.trim()) as { id: number }
    }
    ekle.run(aracId, k.id, p.tutarKurus)
  }
  if (kaynak) {
    const sonra = primOzeti(oku())
    if (once !== sonra) farklariYaz(db, aracId, { primler: once }, { primler: sonra }, kaynak, kullaniciId)
  }
}
