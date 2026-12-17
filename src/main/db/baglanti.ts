import { DatabaseSync } from 'node:sqlite'

/**
 * Electron'un içindeki Node'un yerleşik SQLite'ı kullanılır.
 * Derleme gerektiren (native) modül yoktur; kurulumda Python / C++ araçları gerekmez.
 */
export type Db = DatabaseSync

/** Veritabanını uygulamanın standart ayarlarıyla açar. ':memory:' testler içindir. */
export function veritabaniAc(dosya: string): Db {
  const db = new DatabaseSync(dosya)
  if (dosya !== ':memory:') db.exec('PRAGMA journal_mode = WAL')
  db.exec('PRAGMA foreign_keys = ON')
  db.exec('PRAGMA busy_timeout = 5000')
  db.exec('PRAGMA synchronous = NORMAL')
  return db
}

/** fn'i tek işlem (transaction) içinde çalıştırır; hata olursa hiçbir değişiklik kalmaz. */
export function islem<T>(db: Db, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE')
  try {
    const sonuc = fn()
    db.exec('COMMIT')
    return sonuc
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}

/** Tek satır sorgusu; satır yoksa undefined. */
export function tekSatir<T>(db: Db, sql: string, ...params: (string | number | null)[]): T | undefined {
  return db.prepare(sql).get(...params) as T | undefined
}
