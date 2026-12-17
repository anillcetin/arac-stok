import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { adAnahtari, bosluklariSadelestir } from '../../domain/metin'
import type { Db } from '../db/baglanti'
import { KullaniciHatasi } from '../hatalar'
import type { ModelGorseli } from '@shared/ipc'

/** Görseli JPEG olarak yeniden boyutlandıran işlev (uygulamada Electron nativeImage, testte sahte). */
export type GorselIsleyici = (kaynakYol: string) => Buffer

const dosyaAdi = (sira: number) => `model-${sira}.jpg`

const renkDosyasi = (sira: number, anahtar: string) =>
  `model-${sira}-${createHash('sha1').update(anahtar).digest('hex').slice(0, 10)}.jpg`

function veriUrl(klasor: string, dosya: string | undefined): string | null {
  const yol = dosya ? join(klasor, dosya) : null
  return yol && existsSync(yol) ? `data:image/jpeg;base64,${readFileSync(yol).toString('base64')}` : null
}

/**
 * Model grubu görselleri ve her grubun renkleri (stoktaki araçların renkleri + görseli yüklenmiş renkler).
 * Görsel önceliği: model + renk görseli, yoksa model görseli (IS-KURALLARI §15).
 */
export function modelGorselleri(db: Db, klasor: string): ModelGorseli[] {
  const gruplar = db.prepare('SELECT sira, ad FROM model_grubu ORDER BY sira').all() as { sira: number; ad: string }[]
  const kayitlar = new Map(
    (db.prepare('SELECT model_grubu_sira AS sira, dosya FROM model_gorseli').all() as { sira: number; dosya: string }[]).map((k) => [k.sira, k.dosya])
  )
  const renkKayitlari = db.prepare('SELECT model_grubu_sira AS sira, renk_anahtari AS anahtar, dosya FROM model_renk_gorseli').all() as {
    sira: number
    anahtar: string
    dosya: string
  }[]
  const renkler = db
    .prepare("SELECT model_grubu_sira AS sira, renk FROM arac WHERE stok_disi IS NULL AND renk IS NOT NULL AND renk <> ''")
    .all() as { sira: number; renk: string }[]
  return gruplar.map((g) => {
    const harita = new Map<string, { anahtar: string; ad: string; aracSayisi: number; veriUrl: string | null }>()
    for (const r of renkler.filter((x) => x.sira === g.sira)) {
      const anahtar = adAnahtari(r.renk)
      const k = harita.get(anahtar) ?? { anahtar, ad: bosluklariSadelestir(r.renk), aracSayisi: 0, veriUrl: null }
      k.aracSayisi++
      harita.set(anahtar, k)
    }
    for (const k of renkKayitlari.filter((x) => x.sira === g.sira)) {
      const r = harita.get(k.anahtar) ?? { anahtar: k.anahtar, ad: k.anahtar, aracSayisi: 0, veriUrl: null }
      r.veriUrl = veriUrl(klasor, k.dosya)
      harita.set(k.anahtar, r)
    }
    return {
      sira: g.sira,
      ad: g.ad,
      veriUrl: veriUrl(klasor, kayitlar.get(g.sira)),
      renkler: [...harita.values()].sort((a, b) => b.aracSayisi - a.aracSayisi || a.ad.localeCompare(b.ad, 'tr'))
    }
  })
}

export function modelGorseliKaydet(db: Db, klasor: string, sira: number, kaynakYol: string, isle: GorselIsleyici, renk?: string): void {
  const grup = db.prepare('SELECT sira FROM model_grubu WHERE sira = ?').get(sira)
  if (!grup) throw new KullaniciHatasi('Model grubu bulunamadı.')
  const jpeg = isle(kaynakYol)
  if (renk) {
    const anahtar = adAnahtari(renk)
    if (!anahtar) throw new KullaniciHatasi('Renk boş olamaz.')
    const dosya = renkDosyasi(sira, anahtar)
    writeFileSync(join(klasor, dosya), jpeg)
    db.prepare(
      `INSERT INTO model_renk_gorseli (model_grubu_sira, renk_anahtari, dosya) VALUES (?, ?, ?)
       ON CONFLICT(model_grubu_sira, renk_anahtari) DO UPDATE SET dosya = excluded.dosya, guncelleme = datetime('now')`
    ).run(sira, anahtar, dosya)
    return
  }
  writeFileSync(join(klasor, dosyaAdi(sira)), jpeg)
  db.prepare(
    `INSERT INTO model_gorseli (model_grubu_sira, dosya) VALUES (?, ?)
     ON CONFLICT(model_grubu_sira) DO UPDATE SET dosya = excluded.dosya, guncelleme = datetime('now')`
  ).run(sira, dosyaAdi(sira))
}

export function modelGorseliSil(db: Db, klasor: string, sira: number, renk?: string): void {
  const k = (
    renk
      ? db.prepare('SELECT dosya FROM model_renk_gorseli WHERE model_grubu_sira = ? AND renk_anahtari = ?').get(sira, adAnahtari(renk))
      : db.prepare('SELECT dosya FROM model_gorseli WHERE model_grubu_sira = ?').get(sira)
  ) as { dosya: string } | undefined
  if (!k) return
  const yol = join(klasor, k.dosya)
  if (existsSync(yol)) unlinkSync(yol)
  if (renk) db.prepare('DELETE FROM model_renk_gorseli WHERE model_grubu_sira = ? AND renk_anahtari = ?').run(sira, adAnahtari(renk))
  else db.prepare('DELETE FROM model_gorseli WHERE model_grubu_sira = ?').run(sira)
}
