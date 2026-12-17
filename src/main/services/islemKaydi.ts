import type { Db } from '../db/baglanti'

/** Kim, ne zaman, ne yaptı. Detay JSON olarak saklanır; şifre gibi gizli bilgi asla yazılmaz. */
export function islemKaydet(
  db: Db,
  kullaniciId: number | null,
  islem: string,
  detay?: Record<string, unknown>
): void {
  db.prepare('INSERT INTO islem_kaydi (kullanici_id, islem, detay) VALUES (?, ?, ?)').run(
    kullaniciId,
    islem,
    detay ? JSON.stringify(detay) : null
  )
}
