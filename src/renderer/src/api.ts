import type { Ciktilar, Girdi, Kanal } from '@shared/ipc'

export class ApiHatasi extends Error {}

/** IPC çağrısı yapar; başarısızsa kullanıcıya gösterilebilir mesajla ApiHatasi fırlatır. */
export async function cagir<K extends Kanal>(
  kanal: K,
  ...girdi: Girdi<K> extends void ? [] : [Girdi<K>]
): Promise<Ciktilar[K]> {
  const sonuc = await window.api.cagir(kanal, ...girdi)
  if (!sonuc.ok) throw new ApiHatasi(sonuc.hata)
  return sonuc.veri
}

export function hataMesaji(e: unknown): string {
  return e instanceof ApiHatasi ? e.message : 'Beklenmeyen bir hata oluştu.'
}
