import type { Db } from '../db/baglanti'
import { YEDEK_SAKLAMA_ADEDI, type Tema } from '@shared/sabitler'
import type { RaporSecenekleri, UygulamaAyarlari } from '@shared/ipc'
import { VARSAYILAN_RAPOR_SECENEKLERI } from '@shared/ipc'
import { maliyetAyarlariniOku, type MaliyetAyarlari } from '../../domain/maliyet'
import { VARSAYILAN_PANEL_AYARLARI, type PanelAyarlari } from '../../domain/panel'

export function ayarGetir(db: Db, anahtar: string): string | null {
  const satir = db.prepare('SELECT deger FROM ayar WHERE anahtar = ?').get(anahtar) as
    | { deger: string }
    | undefined
  return satir?.deger ?? null
}

export function ayarKaydet(db: Db, anahtar: string, deger: string): void {
  db.prepare(
    'INSERT INTO ayar (anahtar, deger) VALUES (?, ?) ON CONFLICT(anahtar) DO UPDATE SET deger = excluded.deger'
  ).run(anahtar, deger)
}

export function temaGetir(db: Db): Tema {
  return ayarGetir(db, 'tema') === 'koyu' ? 'koyu' : 'acik'
}

export const VARSAYILAN_FIRMA_ADI = 'Altunizade Nissan'

export function uygulamaAyarlari(db: Db): UygulamaAyarlari {
  const sayi = (k: string, v: number) => {
    const d = Number(ayarGetir(db, k))
    return Number.isInteger(d) && ayarGetir(db, k) !== null ? d : v
  }
  return {
    firmaAdi: ayarGetir(db, 'firma.adi') ?? VARSAYILAN_FIRMA_ADI,
    yedekSaklama: sayi('yedek.saklama', YEDEK_SAKLAMA_ADEDI),
    kilitDakika: sayi('oturum.kilitDakika', 0)
  }
}

export function uygulamaAyarlariKaydet(db: Db, a: UygulamaAyarlari): UygulamaAyarlari {
  ayarKaydet(db, 'firma.adi', a.firmaAdi.trim())
  ayarKaydet(db, 'yedek.saklama', String(a.yedekSaklama))
  ayarKaydet(db, 'oturum.kilitDakika', String(a.kilitDakika))
  return uygulamaAyarlari(db)
}

export function raporSecenekleri(db: Db): RaporSecenekleri {
  try {
    const kayit = JSON.parse(ayarGetir(db, 'rapor.secenekler') ?? '{}') as Partial<RaporSecenekleri>
    return { ...VARSAYILAN_RAPOR_SECENEKLERI, ...kayit }
  } catch {
    return { ...VARSAYILAN_RAPOR_SECENEKLERI }
  }
}

function jsonAyar<T extends object>(db: Db, anahtar: string, varsayilan: T): T {
  try {
    return { ...varsayilan, ...(JSON.parse(ayarGetir(db, anahtar) ?? '{}') as Partial<T>) }
  } catch {
    return { ...varsayilan }
  }
}

/** ÖTV dilimleri, sabit masraflar ve yeni araca hazır gelen oranlar (IS-KURALLARI §16) */
export function maliyetAyarlari(db: Db): MaliyetAyarlari {
  try {
    return maliyetAyarlariniOku(JSON.parse(ayarGetir(db, 'maliyet.ayarlar') ?? '{}') as Record<string, unknown>)
  } catch {
    return maliyetAyarlariniOku({})
  }
}
export function maliyetAyarlariKaydet(db: Db, a: MaliyetAyarlari): MaliyetAyarlari {
  ayarKaydet(db, 'maliyet.ayarlar', JSON.stringify(a))
  return maliyetAyarlari(db)
}

/** Stok yönetim paneli hedefleri (IS-KURALLARI §9) */
export const panelAyarlari = (db: Db): PanelAyarlari => jsonAyar(db, 'panel.ayarlar', VARSAYILAN_PANEL_AYARLARI)
export function panelAyarlariKaydet(db: Db, a: PanelAyarlari): PanelAyarlari {
  ayarKaydet(db, 'panel.ayarlar', JSON.stringify(a))
  return panelAyarlari(db)
}
