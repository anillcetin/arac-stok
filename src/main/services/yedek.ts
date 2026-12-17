import { existsSync, mkdirSync, readdirSync, statSync, unlinkSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { join } from 'node:path'
import type { Db } from '../db/baglanti'
import type { YedekBilgi } from '@shared/ipc'

const DESEN = /^stok-(\d{8})-(\d{6})(?:-\d+)?\.db$/

function ikiHane(n: number): string {
  return String(n).padStart(2, '0')
}

export function yedekDosyaAdi(t: Date): string {
  const gun = `${t.getFullYear()}${ikiHane(t.getMonth() + 1)}${ikiHane(t.getDate())}`
  const saat = `${ikiHane(t.getHours())}${ikiHane(t.getMinutes())}${ikiHane(t.getSeconds())}`
  return `stok-${gun}-${saat}.db`
}

function bilgi(klasor: string, dosya: string): YedekBilgi {
  const s = statSync(join(klasor, dosya))
  return { dosya, tarih: s.mtime.toISOString(), boyut: s.size }
}

/** Veritabanının tutarlı bir kopyasını alır (VACUUM INTO; açık işlemlerden etkilenmez). */
export function yedekAl(db: Db, klasor: string, simdi: Date = new Date()): YedekBilgi {
  mkdirSync(klasor, { recursive: true })
  const temel = yedekDosyaAdi(simdi)
  let dosya = temel
  for (let i = 2; existsSync(join(klasor, dosya)); i++) {
    dosya = temel.replace(/\.db$/, `-${i}.db`)
  }
  db.prepare('VACUUM INTO ?').run(join(klasor, dosya))
  return bilgi(klasor, dosya)
}

/** Yeniden eskiye sıralı yedek listesi. Yalnızca uygulamanın adlandırdığı dosyalar sayılır. */
export function yedekleriListele(klasor: string): YedekBilgi[] {
  if (!existsSync(klasor)) return []
  const sira = (d: string): string => {
    const m = /^stok-(\d{8})-(\d{6})(?:-(\d+))?\.db$/.exec(d)!
    return `${m[1]}${m[2]}${(m[3] ?? '1').padStart(4, '0')}`
  }
  return readdirSync(klasor)
    .filter((d) => DESEN.test(d))
    .sort((a, b) => (sira(a) < sira(b) ? 1 : sira(a) > sira(b) ? -1 : 0))
    .map((d) => bilgi(klasor, d))
}

/** En yeni `saklama` adedi dışındaki yedekleri siler; silinenleri döner. */
export function eskiYedekleriTemizle(klasor: string, saklama: number): string[] {
  const silinecek = yedekleriListele(klasor).slice(saklama)
  for (const y of silinecek) unlinkSync(join(klasor, y.dosya))
  return silinecek.map((y) => y.dosya)
}

/** Yedek adı uygulamanın verdiği biçimde mi (yol karakteri içeremez)? */
export function yedekAdiGecerli(dosya: string): boolean {
  return DESEN.test(dosya)
}

/**
 * Geri yüklemeden önce yedeği denetler: açılabiliyor, bütünlüğü sağlam ve şeması bu sürümden yeni değil.
 * Sorun varsa açıklamasını döner; sağlamsa null.
 */
export function yedekDenetle(yol: string, enYuksekSurum: number): string | null {
  let d: DatabaseSync | null = null
  try {
    d = new DatabaseSync(yol, { readOnly: true })
    const butunluk = (d.prepare('PRAGMA integrity_check').get() as { integrity_check: string }).integrity_check
    if (butunluk !== 'ok') return 'Yedek dosyası bozuk.'
    const s = (d.prepare('SELECT MAX(surum) AS s FROM schema_surumu').get() as { s: number | null }).s ?? 0
    if (s > enYuksekSurum) return 'Yedek, uygulamanın daha yeni bir sürümüyle alınmış.'
    return null
  } catch {
    return 'Yedek dosyası açılamadı.'
  } finally {
    d?.close()
  }
}
