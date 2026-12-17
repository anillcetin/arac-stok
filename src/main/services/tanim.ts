import type { Db } from '../db/baglanti'
import { islem } from '../db/baglanti'
import { KullaniciHatasi } from '../hatalar'
import { islemKaydet } from './islemKaydi'
import { modelKurallari } from './arac'
import { adAnahtari, bosluklariSadelestir, modelAnahtari } from '../../domain/metin'
import { modelGrubuBul } from '../../domain/modelGrubu'
import type { ModelKurali } from '@shared/arac'
import type { DanismanTanimi, KuralOnizleme, ModelGrubuTanimi, PrimKalemiTanimi } from '@shared/ipc'

/**
 * Tanımlar (IS-KURALLARI §13): danışmanlar, model grupları, eşleştirme kuralları, prim kalemleri.
 * Hiçbir şey silinmez: danışman pasife alınır; yeniden adlandırmada eski ad "takma ad" olarak kalır.
 */

// ---------- Danışmanlar ----------

export function danismanTanimlari(db: Db): DanismanTanimi[] {
  const satirlar = db
    .prepare(
      `SELECT d.id, d.ad, d.rapor_sirasi AS raporSirasi, d.aktif,
              SUM(CASE WHEN a.sube = 'ALTUNIZADE' AND a.durum <> 'BOSTA' THEN 1 ELSE 0 END) AS altunizade,
              SUM(CASE WHEN a.sube = 'BODRUM' AND a.durum <> 'BOSTA' THEN 1 ELSE 0 END) AS bodrum
       FROM danisman d LEFT JOIN arac a ON a.danisman_id = d.id AND a.stok_disi IS NULL
       GROUP BY d.id ORDER BY d.aktif DESC, d.rapor_sirasi IS NULL, d.rapor_sirasi, d.ad`
    )
    .all() as { id: number; ad: string; raporSirasi: number | null; aktif: number; altunizade: number; bodrum: number }[]
  const takma = db.prepare('SELECT anahtar FROM danisman_takma_ad WHERE danisman_id = ? ORDER BY anahtar')
  return satirlar.map((s) => ({
    id: s.id,
    ad: s.ad,
    raporSirasi: s.raporSirasi,
    aktif: s.aktif === 1,
    araclar: { altunizade: s.altunizade ?? 0, bodrum: s.bodrum ?? 0 },
    eskiAdlar: (takma.all(s.id) as { anahtar: string }[]).map((t) => t.anahtar)
  }))
}

/** Ad başka bir danışmanda (asıl ya da eski ad olarak) kayıtlı mı? */
function adCakisiyor(db: Db, anahtar: string, haric: number | null): boolean {
  const asil = db.prepare('SELECT id FROM danisman WHERE anahtar = ?').get(anahtar) as { id: number } | undefined
  const eski = db.prepare('SELECT danisman_id AS id FROM danisman_takma_ad WHERE anahtar = ?').get(anahtar) as { id: number } | undefined
  return (!!asil && asil.id !== haric) || (!!eski && eski.id !== haric)
}

export function danismanKaydet(db: Db, g: { id: number | null; ad: string; aktif: boolean }, kullaniciId: number | null): DanismanTanimi[] {
  const ad = bosluklariSadelestir(g.ad)
  if (!ad) throw new KullaniciHatasi('Danışman adı boş olamaz.')
  const anahtar = adAnahtari(ad)
  islem(db, () => {
    if (adCakisiyor(db, anahtar, g.id)) throw new KullaniciHatasi(`"${ad}" adı başka bir danışmanda kayıtlı.`)
    if (g.id === null) {
      db.prepare('INSERT INTO danisman (ad, anahtar, aktif) VALUES (?, ?, ?)').run(ad, anahtar, g.aktif ? 1 : 0)
      islemKaydet(db, kullaniciId, 'danisman.eklendi', { ad })
      return
    }
    const mevcut = db.prepare('SELECT ad, anahtar, aktif FROM danisman WHERE id = ?').get(g.id) as
      | { ad: string; anahtar: string; aktif: number }
      | undefined
    if (!mevcut) throw new KullaniciHatasi('Danışman bulunamadı.')
    if (mevcut.anahtar !== anahtar) {
      // Eski ad dosyalarda geçmeye devam eder; aynı kayda bağlansın
      db.prepare('INSERT OR REPLACE INTO danisman_takma_ad (anahtar, danisman_id) VALUES (?, ?)').run(mevcut.anahtar, g.id)
      db.prepare('DELETE FROM danisman_takma_ad WHERE anahtar = ? AND danisman_id = ?').run(anahtar, g.id)
    }
    db.prepare('UPDATE danisman SET ad = ?, anahtar = ?, aktif = ? WHERE id = ?').run(ad, anahtar, g.aktif ? 1 : 0, g.id)
    // Pasif danışman rapor sütunlarından çıkar
    if (!g.aktif) db.prepare('UPDATE danisman SET rapor_sirasi = NULL WHERE id = ?').run(g.id)
    islemKaydet(db, kullaniciId, 'danisman.guncellendi', { id: g.id, eskiAd: mevcut.ad, ad, aktif: g.aktif })
  })
  return danismanTanimlari(db)
}

/** Altunizade rapor sütunları: verilen sırayla; listede olmayanların sütunu kalkar. */
export function raporListesiKaydet(db: Db, idler: number[], kullaniciId: number | null): DanismanTanimi[] {
  if (new Set(idler).size !== idler.length) throw new KullaniciHatasi('Listede aynı danışman iki kez var.')
  islem(db, () => {
    const aktif = db.prepare('SELECT aktif FROM danisman WHERE id = ?')
    for (const id of idler) {
      const d = aktif.get(id) as { aktif: number } | undefined
      if (!d) throw new KullaniciHatasi('Danışman bulunamadı.')
      if (d.aktif !== 1) throw new KullaniciHatasi('Pasif danışman rapor listesine eklenemez.')
    }
    db.prepare('UPDATE danisman SET rapor_sirasi = NULL').run()
    const sira = db.prepare('UPDATE danisman SET rapor_sirasi = ? WHERE id = ?')
    idler.forEach((id, i) => sira.run(i + 1, id))
    islemKaydet(db, kullaniciId, 'danisman.raporListesi', { idler })
  })
  return danismanTanimlari(db)
}

// ---------- Model grupları ve kurallar ----------

export function modelGrubuTanimlari(db: Db): ModelGrubuTanimi[] {
  return (
    db
      .prepare(
        `SELECT g.sira, g.ad, COUNT(a.id) AS aracSayisi FROM model_grubu g
         LEFT JOIN arac a ON a.model_grubu_sira = g.sira AND a.stok_disi IS NULL GROUP BY g.sira ORDER BY g.sira`
      )
      .all() as { sira: number; ad: string; aracSayisi: number }[]
  ).map((s) => ({ ...s }))
}

export function modelGrubuKaydet(db: Db, g: { sira: number | null; ad: string }, kullaniciId: number | null): ModelGrubuTanimi[] {
  // Model adları Türkçe olmayan büyük harfle (model metni eşleştirmesiyle aynı; "Trail" → "TRAIL")
  const ad = modelAnahtari(g.ad).replace(/E-POWER/g, 'e-POWER')
  if (!ad) throw new KullaniciHatasi('Model grubu adı boş olamaz.')
  islem(db, () => {
    const ayni = (db.prepare('SELECT sira, ad FROM model_grubu').all() as { sira: number; ad: string }[]).find(
      (m) => modelAnahtari(m.ad) === modelAnahtari(ad) && m.sira !== g.sira
    )
    if (ayni) throw new KullaniciHatasi(`"${ad}" adında bir model grubu zaten var.`)
    if (g.sira === null) {
      const { s } = db.prepare('SELECT COALESCE(MAX(sira), -1) + 1 AS s FROM model_grubu').get() as { s: number }
      db.prepare('INSERT INTO model_grubu (sira, ad) VALUES (?, ?)').run(s, ad)
      islemKaydet(db, kullaniciId, 'modelGrubu.eklendi', { sira: s, ad })
    } else {
      const eski = db.prepare('SELECT ad FROM model_grubu WHERE sira = ?').get(g.sira) as { ad: string } | undefined
      if (!eski) throw new KullaniciHatasi('Model grubu bulunamadı.')
      db.prepare('UPDATE model_grubu SET ad = ? WHERE sira = ?').run(ad, g.sira)
      islemKaydet(db, kullaniciId, 'modelGrubu.adDegisti', { sira: g.sira, eskiAd: eski.ad, ad })
    }
  })
  return modelGrubuTanimlari(db)
}

/** Kuralları doğrular ve sadeleştirir (anahtar kelimeler büyük harf, boşlar atılır). */
export function kurallariDogrula(db: Db, kurallar: ModelKurali[]): ModelKurali[] {
  if (kurallar.length === 0) throw new KullaniciHatasi('En az bir kural olmalı.')
  const siralar = new Set((db.prepare('SELECT sira FROM model_grubu').all() as { sira: number }[]).map((s) => s.sira))
  return kurallar.map((k, i) => {
    const hepsi = [...new Set(k.hepsi.map((h) => modelAnahtari(h)).filter((h) => h !== ''))]
    if (hepsi.length === 0) throw new KullaniciHatasi(`${i + 1}. kuralda anahtar kelime yok.`)
    if (k.sira !== -1 && !siralar.has(k.sira)) throw new KullaniciHatasi(`${i + 1}. kuralın model grubu bulunamadı.`)
    return { sira: k.sira, hepsi }
  })
}

/** Yeni kurallarla mevcut araçların hangilerinin grubu değişir? */
export function kuralOnizle(db: Db, kurallar: ModelKurali[]): KuralOnizleme {
  const temiz = kurallariDogrula(db, kurallar)
  const araclar = db.prepare('SELECT id, sasi, sube, model_metni, model_grubu_sira FROM arac WHERE model_grubu_elle = 0 ORDER BY model_metni').all() as {
    id: number
    sasi: string
    sube: 'ALTUNIZADE' | 'BODRUM'
    model_metni: string
    model_grubu_sira: number
  }[]
  const degisen: KuralOnizleme['degisen'] = []
  const eslesmeyen: KuralOnizleme['eslesmeyen'] = []
  for (const a of araclar) {
    const yeni = modelGrubuBul(a.model_metni, temiz)
    if (yeni < 0) eslesmeyen.push({ sasi: a.sasi, sube: a.sube, model: a.model_metni, eski: a.model_grubu_sira })
    else if (yeni !== a.model_grubu_sira) degisen.push({ sasi: a.sasi, sube: a.sube, model: a.model_metni, eski: a.model_grubu_sira, yeni })
  }
  return { degisen, eslesmeyen }
}

/**
 * Kuralları kaydeder. `uygula` ise grubu değişen araçlar güncellenir; yeni kurallarla hiçbir gruba
 * uymayacak araçlar eski grubunda kalır (raporda kaybolmasın).
 */
export function kurallariKaydet(db: Db, kurallar: ModelKurali[], uygula: boolean, kullaniciId: number | null): { guncellenen: number } {
  const temiz = kurallariDogrula(db, kurallar)
  return islem(db, () => {
    db.prepare('DELETE FROM model_kurali').run()
    const ekle = db.prepare('INSERT INTO model_kurali (oncelik, hedef_sira, hepsi) VALUES (?, ?, ?)')
    temiz.forEach((k, i) => ekle.run(i + 1, k.sira, JSON.stringify(k.hepsi)))
    let guncellenen = 0
    if (uygula) {
      const araclar = db.prepare('SELECT id, model_metni, model_grubu_sira FROM arac WHERE model_grubu_elle = 0').all() as { id: number; model_metni: string; model_grubu_sira: number }[]
      const guncelle = db.prepare("UPDATE arac SET model_grubu_sira = ?, guncelleme = datetime('now') WHERE id = ?")
      for (const a of araclar) {
        const yeni = modelGrubuBul(a.model_metni, temiz)
        if (yeni >= 0 && yeni !== a.model_grubu_sira) {
          guncelle.run(yeni, a.id)
          guncellenen++
        }
      }
    }
    islemKaydet(db, kullaniciId, 'modelKurali.kaydedildi', { kuralSayisi: temiz.length, guncellenen })
    return { guncellenen }
  })
}

export { modelKurallari }

// ---------- Prim kalemleri ----------

export function primKalemiTanimlari(db: Db): PrimKalemiTanimi[] {
  const satirlar = db
    .prepare(
      `SELECT k.id, k.ad, COUNT(p.arac_id) AS aracSayisi, COALESCE(SUM(p.tutar_kurus), 0) AS toplamKurus
       FROM prim_kalemi k LEFT JOIN arac_prim p ON p.prim_kalemi_id = k.id
       GROUP BY k.id ORDER BY k.id`
    )
    .all() as { id: number; ad: string; aracSayisi: number; toplamKurus: number }[]
  const takma = db.prepare('SELECT ad FROM prim_kalemi_takma_ad WHERE prim_kalemi_id = ? ORDER BY ad')
  return satirlar.map((s) => ({ ...s, eskiAdlar: (takma.all(s.id) as { ad: string }[]).map((t) => t.ad) }))
}

/**
 * Prim kalemini yeniden adlandırır. Yeni ad başka bir kalemdeyse ikisi birleşir:
 * aynı araçtaki tutarlar toplanır, eski kalemin adı takma ad olarak yeni kayda bağlanır.
 */
export function primKalemiAdDegistir(db: Db, id: number, yeniAd: string, kullaniciId: number | null): PrimKalemiTanimi[] {
  const ad = bosluklariSadelestir(yeniAd)
  if (!ad) throw new KullaniciHatasi('Prim kalemi adı boş olamaz.')
  islem(db, () => {
    const eski = db.prepare('SELECT ad FROM prim_kalemi WHERE id = ?').get(id) as { ad: string } | undefined
    if (!eski) throw new KullaniciHatasi('Prim kalemi bulunamadı.')
    if (eski.ad === ad) return
    const hedef = db.prepare('SELECT id FROM prim_kalemi WHERE ad = ?').get(ad) as { id: number } | undefined
    if (!hedef) {
      db.prepare('UPDATE prim_kalemi SET ad = ? WHERE id = ?').run(ad, id)
      db.prepare('DELETE FROM prim_kalemi_takma_ad WHERE ad = ?').run(ad)
      db.prepare('INSERT OR REPLACE INTO prim_kalemi_takma_ad (ad, prim_kalemi_id) VALUES (?, ?)').run(eski.ad, id)
      islemKaydet(db, kullaniciId, 'primKalemi.adDegisti', { id, eskiAd: eski.ad, ad })
      return
    }
    // Birleştir
    db.prepare(
      `INSERT INTO arac_prim (arac_id, prim_kalemi_id, tutar_kurus)
       SELECT arac_id, ?, tutar_kurus FROM arac_prim WHERE prim_kalemi_id = ?
       ON CONFLICT(arac_id, prim_kalemi_id) DO UPDATE SET tutar_kurus = tutar_kurus + excluded.tutar_kurus`
    ).run(hedef.id, id)
    db.prepare('DELETE FROM arac_prim WHERE prim_kalemi_id = ?').run(id)
    db.prepare('UPDATE prim_kalemi_takma_ad SET prim_kalemi_id = ? WHERE prim_kalemi_id = ?').run(hedef.id, id)
    db.prepare('INSERT OR REPLACE INTO prim_kalemi_takma_ad (ad, prim_kalemi_id) VALUES (?, ?)').run(eski.ad, hedef.id)
    db.prepare('DELETE FROM prim_kalemi WHERE id = ?').run(id)
    islemKaydet(db, kullaniciId, 'primKalemi.birlesti', { eskiAd: eski.ad, hedef: ad })
  })
  return primKalemiTanimlari(db)
}
