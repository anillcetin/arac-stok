import type { Db } from '../db/baglanti'
import { islem } from '../db/baglanti'
import { KullaniciHatasi } from '../hatalar'
import type { AktarimSonucu } from '@shared/ipc'
import { adAnahtari } from '../../domain/metin'
import { aylikRaporHesapla, genelOzetHesapla, type AylikRapor, type GenelOzet, type RaporAraci } from '../../domain/rapor'
import {
  VARSAYILAN_MODEL_GRUPLARI,
  VARSAYILAN_MODEL_KURALLARI,
  type AracDetayi,
  type AracGirdisi,
  type AracOzeti,
  type Danisman,
  type Durum,
  type DurumGecmisiKaydi,
  type AracDegisikligi,
  type ModelKurali,
  type Sube
} from '@shared/arac'
import { farklariYaz, primleriYaz } from './aracGecmisi'
import { maliyetAyarlari, panelAyarlari } from './ayar'
import { katilimSiniriDurumu, maliyetHesapla, type MaliyetGirdisi, type MaliyetSonucu } from '../../domain/maliyet'
import { stokPaneliHesapla } from '../../domain/panel'

/** Model grupları ve eşleştirme kuralları boşsa varsayılanlarla doldurur (her açılışta güvenle çağrılır). */
export function tanimlariHazirla(db: Db): void {
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM model_grubu').get() as { n: number }
  if (n > 0) return
  islem(db, () => {
    const g = db.prepare('INSERT INTO model_grubu (sira, ad) VALUES (?, ?)')
    for (const m of VARSAYILAN_MODEL_GRUPLARI) g.run(m.sira, m.ad)
    const k = db.prepare('INSERT INTO model_kurali (oncelik, hedef_sira, hepsi) VALUES (?, ?, ?)')
    VARSAYILAN_MODEL_KURALLARI.forEach((r, i) => k.run(i + 1, r.sira, JSON.stringify(r.hepsi)))
  })
}

export function modelKurallari(db: Db): ModelKurali[] {
  const satirlar = db.prepare('SELECT hedef_sira, hepsi FROM model_kurali ORDER BY oncelik').all() as {
    hedef_sira: number
    hepsi: string
  }[]
  return satirlar.map((s) => ({ sira: s.hedef_sira, hepsi: JSON.parse(s.hepsi) as string[] }))
}

export function modelGrupAdlari(db: Db): string[] {
  return (db.prepare('SELECT ad FROM model_grubu ORDER BY sira').all() as { ad: string }[]).map((s) => s.ad)
}

export function danismanListesi(db: Db): Danisman[] {
  const satirlar = db
    .prepare('SELECT id, ad, rapor_sirasi FROM danisman WHERE aktif = 1 ORDER BY rapor_sirasi IS NULL, rapor_sirasi, ad')
    .all() as { id: number; ad: string; rapor_sirasi: number | null }[]
  return satirlar.map((s) => ({ id: s.id, ad: s.ad, raporSirasi: s.rapor_sirasi }))
}

/** Danışmanı adına göre bulur, yoksa ekler; id döner. */
export function danismanId(db: Db, ad: string): number {
  const anahtar = adAnahtari(ad)
  const var_ = (db.prepare('SELECT id FROM danisman WHERE anahtar = ?').get(anahtar) ??
    db.prepare('SELECT danisman_id AS id FROM danisman_takma_ad WHERE anahtar = ?').get(anahtar)) as { id: number } | undefined
  if (var_) return var_.id
  return Number(db.prepare('INSERT INTO danisman (ad, anahtar) VALUES (?, ?)').run(ad.trim(), anahtar).lastInsertRowid)
}

const OZET_SQL = `
  SELECT a.id, a.sasi, a.sube, a.kanal, a.durum, a.model_metni, mg.ad AS model_grubu, a.model_yili, a.renk,
         d.ad AS danisman, a.danisman_id, a.musteri_adi, a.lokasyon, a.dusum_ayi, a.guncelleme,
         a.stok_disi, a.stok_disi_tarih
  FROM arac a
  LEFT JOIN model_grubu mg ON mg.sira = a.model_grubu_sira
  LEFT JOIN danisman d ON d.id = a.danisman_id`

interface OzetSatiri {
  id: number
  sasi: string
  sube: AracOzeti['sube']
  kanal: AracOzeti['kanal']
  durum: Durum
  model_metni: string
  model_grubu: string | null
  model_yili: number | null
  renk: string | null
  danisman: string | null
  danisman_id: number | null
  musteri_adi: string | null
  lokasyon: string | null
  dusum_ayi: string | null
  guncelleme: string
  stok_disi: AracOzeti['stokDisi']
  stok_disi_tarih: string | null
}

function ozete(s: OzetSatiri): AracOzeti {
  return {
    id: s.id,
    sasi: s.sasi,
    sube: s.sube,
    kanal: s.kanal,
    durum: s.durum,
    modelMetni: s.model_metni,
    modelGrubu: s.model_grubu,
    modelYili: s.model_yili,
    renk: s.renk,
    danisman: s.danisman,
    danismanId: s.danisman_id,
    musteriAdi: s.musteri_adi,
    lokasyon: s.lokasyon,
    dusumAyi: s.dusum_ayi,
    guncelleme: s.guncelleme,
    stokDisi: s.stok_disi,
    stokDisiTarih: s.stok_disi_tarih,
    maliyetKurus: null
  }
}

/** Stoktaki araçlar; `stokDisi` ise stoktan çıkmış olanlar (en yeni çıkış önce). */
export function aracListesi(db: Db, stokDisi = false): AracOzeti[] {
  const sql = stokDisi
    ? `${OZET_SQL} WHERE a.stok_disi IS NOT NULL ORDER BY a.stok_disi_tarih DESC, a.model_metni`
    : `${OZET_SQL} WHERE a.stok_disi IS NULL ORDER BY a.model_grubu_sira, a.model_metni, a.sasi`
  const maliyetler = maliyetKurusHaritasi(db)
  return (db.prepare(sql).all() as unknown as OzetSatiri[]).map((s) => ({ ...ozete(s), maliyetKurus: maliyetler.get(s.id) ?? null }))
}

export function aracDetayi(db: Db, id: number): AracDetayi {
  const s = db.prepare(`${OZET_SQL} WHERE a.id = ?`).get(id) as unknown as OzetSatiri | undefined
  if (!s) throw new KullaniciHatasi('Araç bulunamadı.')
  const ek = db
    .prepare(
      `SELECT odeme_turu, tahsis, animasyon_donemi, fatura_tarihi, fatura_tutari_kurus, kredi, notlar, yapilacak_uygulama,
              model_grubu_elle, stok_disi_not, ${MALIYET_KOLONLARI}
       FROM arac a WHERE id = ?`
    )
    .get(id) as Record<string, string | number | null>
  const primler = db
    .prepare(
      `SELECT pk.ad AS kalem, ap.tutar_kurus AS tutarKurus FROM arac_prim ap
       JOIN prim_kalemi pk ON pk.id = ap.prim_kalemi_id WHERE ap.arac_id = ? ORDER BY pk.id`
    )
    .all(id) as { kalem: string; tutarKurus: number }[]
  const gecmis = db
    .prepare(
      `SELECT g.zaman, g.eski_durum AS eskiDurum, g.yeni_durum AS yeniDurum, d.ad AS danisman,
              k.kullanici_adi AS kullanici, g.kaynak
       FROM durum_gecmisi g
       LEFT JOIN danisman d ON d.id = g.danisman_id
       LEFT JOIN kullanici k ON k.id = g.kullanici_id
       WHERE g.arac_id = ? ORDER BY g.zaman DESC, g.id DESC`
    )
    .all(id) as unknown as DurumGecmisiKaydi[]
  return {
    ...ozete(s),
    maliyetKurus: maliyetKurusHaritasi(db).get(id) ?? null,
    odemeTuru: ek['odeme_turu'] as string | null,
    tahsis: ek['tahsis'] as string | null,
    animasyonDonemi: ek['animasyon_donemi'] as string | null,
    faturaTarihi: ek['fatura_tarihi'] as string | null,
    faturaTutariKurus: ek['fatura_tutari_kurus'] as number | null,
    kredi: ek['kredi'] as string | null,
    notlar: ek['notlar'] as string | null,
    yapilacakUygulama: ek['yapilacak_uygulama'] as string | null,
    primler: primler.map((p) => ({ kalem: p.kalem, tutarKurus: p.tutarKurus })),
    gecmis: gecmis.map((g) => ({ ...g })),
    modelGrubuElle: ek['model_grubu_elle'] === 1,
    ...(() => {
      const ma = maliyetAyarlari(db)
      const maliyetGirdisi = maliyetGirdisiOku(ek)
      return {
        maliyetGirdisi,
        maliyet: maliyetHesapla(maliyetGirdisi, ma),
        katilimDurumu: katilimSiniriDurumu(maliyetGirdisi.alisKurus, maliyetGirdisi.katilimKurus ?? 0, ma),
        aracMaliyetiKurus: ek['arac_maliyeti_kurus'] as number | null
      }
    })(),
    stokDisiNot: ek['stok_disi_not'] as string | null,
    degisiklikler: (
      db
        .prepare(
          `SELECT g.zaman, k.kullanici_adi AS kullanici, g.kaynak, g.alan, g.eski, g.yeni
           FROM arac_degisiklik g LEFT JOIN kullanici k ON k.id = g.kullanici_id
           WHERE g.arac_id = ? ORDER BY g.zaman DESC, g.id DESC LIMIT 200`
        )
        .all(id) as unknown as AracDegisikligi[]
    ).map((d) => ({ ...d }))
  }
}

export function durumDegistir(
  db: Db,
  id: number,
  durum: Durum,
  danismanIdYeni: number | null,
  kullaniciId: number | null
): AracOzeti {
  return islem(db, () => {
    const mevcut = db.prepare('SELECT sube, durum, danisman_id, stok_disi FROM arac WHERE id = ?').get(id) as
      | { sube: Sube; durum: Durum; danisman_id: number | null; stok_disi: string | null }
      | undefined
    if (!mevcut) throw new KullaniciHatasi('Araç bulunamadı.')
    if (mevcut.sube === 'BODRUM') {
      throw new KullaniciHatasi('Bodrum araçlarının durumu Bodrum dosyasında değiştirilir; uygulama dosyayı okuyarak günceller.')
    }
    if (mevcut.stok_disi !== null) throw new KullaniciHatasi('Araç stok dışında; önce stoğa geri alın.')
    if (danismanIdYeni !== null) {
      const d = db.prepare('SELECT id FROM danisman WHERE id = ? AND aktif = 1').get(danismanIdYeni)
      if (!d) throw new KullaniciHatasi('Danışman bulunamadı.')
    }
    if (mevcut.durum !== durum || mevcut.danisman_id !== danismanIdYeni) {
      db.prepare("UPDATE arac SET durum = ?, danisman_id = ?, guncelleme = datetime('now') WHERE id = ?").run(
        durum,
        danismanIdYeni,
        id
      )
      db.prepare(
        "INSERT INTO durum_gecmisi (arac_id, eski_durum, yeni_durum, danisman_id, kullanici_id, kaynak) VALUES (?, ?, ?, ?, ?, 'elle')"
      ).run(id, mevcut.durum, durum, danismanIdYeni, kullaniciId)
      farklariYaz(db, id, mevcut, { durum, danisman_id: danismanIdYeni }, 'elle', kullaniciId)
    }
    const s = db.prepare(`${OZET_SQL} WHERE a.id = ?`).get(id) as unknown as OzetSatiri
    return { ...ozete(s), maliyetKurus: maliyetKurusHaritasi(db).get(s.id) ?? null }
  })
}


/**
 * İçe aktarma: şasiye göre ekler ya da günceller. Tek işlemdir; bir hata olursa hiçbir değişiklik kalmaz.
 * Altunizade Excel'inde dosyada olmayan araçlara dokunulmaz. Bodrum okumasında (`esitle`) Bodrum dosyası
 * esas kayıttır: dosyada artık olmayan Bodrum araçları stoktan çıkarılır.
 */
export function araclariAktar(
  db: Db,
  araclar: readonly AracGirdisi[],
  raporDanismanlari: readonly string[] | null,
  kullaniciId: number | null,
  secenek: { kaynak: 'excel' | 'bodrum'; esitle?: Sube } = { kaynak: 'excel' }
): AktarimSonucu {
  return islem(db, () => {
    if (raporDanismanlari) {
      db.prepare('UPDATE danisman SET rapor_sirasi = NULL').run()
      const sira = db.prepare('UPDATE danisman SET rapor_sirasi = ?, aktif = 1 WHERE id = ?')
      raporDanismanlari.forEach((ad, i) => sira.run(i + 1, danismanId(db, ad)))
    }

    const bul = db.prepare('SELECT * FROM arac WHERE sasi = ?')
    const alanlar = `sube, kanal, durum, bolum, model_metni, model_grubu_sira, model_yili, renk, danisman_id, musteri_adi,
      odeme_turu, tahsis, animasyon_donemi, dusum_ayi, fatura_tarihi, fatura_tutari_kurus, fiyat1, fiyat2, fiyat3,
      kredi, po_tutari_kurus, tahmini_katilim_kurus, notlar, yapilacak_uygulama, islem_baslama_tarihi,
      odeme_tutari_kurus, lokasyon, marj_yuzde, anahtar_teslim_kurus, kasko_degeri_kurus, otv_orani_elle, arac_maliyeti_kurus`
    const kolonlar = alanlar.split(',').map((a) => a.trim())
    const ekle = db.prepare(
      `INSERT INTO arac (sasi, ${alanlar}, kaynak) VALUES (?, ${kolonlar.map(() => '?').join(', ')}, '${secenek.kaynak}')`
    )
    // Uygulamada elle girilen maliyet bilgileri, dosyada boşsa silinmez
    const korunan = new Set(['anahtar_teslim_kurus', 'kasko_degeri_kurus', 'otv_orani_elle', 'marj_yuzde'])
    const guncelle = db.prepare(
      `UPDATE arac SET ${kolonlar.map((a) => (korunan.has(a) ? `${a} = COALESCE(?, ${a})` : `${a} = ?`)).join(', ')},
         stok_disi = NULL, stok_disi_tarih = NULL, stok_disi_not = NULL, guncelleme = datetime('now') WHERE id = ?`
    )
    const gecmis = db.prepare(
      `INSERT INTO durum_gecmisi (arac_id, eski_durum, yeni_durum, danisman_id, kullanici_id, kaynak) VALUES (?, ?, ?, ?, ?, '${secenek.kaynak}')`
    )

    const sonuc: AktarimSonucu = { eklenen: 0, guncellenen: 0, durumuDegisen: 0, cikarilan: 0 }
    for (const a of araclar) {
      if (secenek.esitle && a.sube !== secenek.esitle) throw new Error('Eşitlenen şube dışında araç aktarılamaz.')
      const dId = a.danismanAdi ? danismanId(db, a.danismanAdi) : null
      const mevcut = bul.get(a.sasi) as Record<string, string | number | null> | undefined
      // Elle seçilmiş model grubu aktarımda korunur
      const grup = mevcut && mevcut['model_grubu_elle'] === 1 ? (mevcut['model_grubu_sira'] as number) : a.modelGrubuSira
      const degerler = [
        a.sube, a.kanal, a.durum, a.bolum, a.modelMetni, grup, a.modelYili, a.renk, dId, a.musteriAdi,
        a.odemeTuru, a.tahsis, a.animasyonDonemi, a.dusumAyi, a.faturaTarihi, a.faturaTutariKurus, a.fiyat1, a.fiyat2,
        a.fiyat3, a.kredi, a.poTutariKurus, a.tahminiKatilimKurus, a.notlar, a.yapilacakUygulama, a.islemBaslamaTarihi,
        a.odemeTutariKurus, a.lokasyon, a.marjYuzde, a.anahtarTeslimKurus, a.kaskoDegeriKurus, a.otvOraniElle,
        a.aracMaliyetiKurus
      ]
      let id: number
      if (mevcut) {
        id = mevcut['id'] as number
        guncelle.run(...degerler, id)
        sonuc.guncellenen++
        farklariYaz(
          db,
          id,
          mevcut,
          Object.fromEntries(kolonlar.map((k, i) => [k, korunan.has(k) ? (degerler[i] ?? mevcut[k] ?? null) : (degerler[i] ?? null)])),
          secenek.kaynak,
          kullaniciId
        )
        if (mevcut['stok_disi'] !== null) farklariYaz(db, id, { stok_disi: mevcut['stok_disi'] }, { stok_disi: null }, secenek.kaynak, kullaniciId)
        if (mevcut['durum'] !== a.durum || mevcut['danisman_id'] !== dId) {
          gecmis.run(id, mevcut['durum'] as string, a.durum, dId, kullaniciId)
          sonuc.durumuDegisen++
        }
      } else {
        id = Number(ekle.run(a.sasi, ...degerler).lastInsertRowid)
        gecmis.run(id, null, a.durum, dId, kullaniciId)
        sonuc.eklenen++
      }
      primleriYaz(db, id, a.primler, mevcut ? secenek.kaynak : null, kullaniciId)
      if (a.sube === 'ALTUNIZADE') varsayilanMaliyetBilgileri(db, id)
    }
    if (secenek.esitle) {
      const dosyadaki = new Set(araclar.map((a) => a.sasi))
      const sil = db.prepare('DELETE FROM arac WHERE id = ?')
      const subedeki = db.prepare('SELECT id, sasi FROM arac WHERE sube = ?').all(secenek.esitle) as { id: number; sasi: string }[]
      for (const s of subedeki) {
        if (!dosyadaki.has(s.sasi)) {
          sil.run(s.id)
          sonuc.cikarilan++
        }
      }
    }
    return sonuc
  })
}

/**
 * Altunizade aracında boş olan müşavirlik ve prim oranlarını ayardaki değerlerle doldurur (Excel'de bu bilgiler yok).
 * Dolu olanlara dokunmaz; böylece ayar sonradan değişse de aracın değerleri değişmez.
 */
export function varsayilanMaliyetBilgileri(db: Db, id: number): void {
  const ma = maliyetAyarlari(db)
  db.prepare(
    `UPDATE arac SET musavirlik_kurus = COALESCE(musavirlik_kurus, ?), perakende_primi_yuzde = COALESCE(perakende_primi_yuzde, ?),
       bayi_kalite_primi_yuzde = COALESCE(bayi_kalite_primi_yuzde, ?), risturn_yuzde = COALESCE(risturn_yuzde, ?) WHERE id = ?`
  ).run(
    ma.varsayilanMusavirlikKurus,
    yuzdeYap(ma.varsayilanPerakendePrimi),
    yuzdeYap(ma.varsayilanBayiKalitePrimi),
    yuzdeYap(ma.varsayilanRisturn),
    id
  )
}

/** 0,015 → 1,5 (kayan nokta artığı olmadan) */
export const yuzdeYap = (oran: number): number => Number((oran * 100).toFixed(6))

function raporAraclari(db: Db): RaporAraci[] {
  return db
    .prepare(
      `SELECT a.sube, a.kanal, a.durum, a.model_grubu_sira AS modelGrubuSira, d.ad AS danisman
       FROM arac a LEFT JOIN danisman d ON d.id = a.danisman_id WHERE a.stok_disi IS NULL ORDER BY a.id`
    )
    .all() as unknown as RaporAraci[]
}

/**
 * Maliyet hesabının araç sütunları (`a` = arac). Alış = Fatura Tutarı; katılım = prim kalemleri + PO tutarı
 * (stok Excel'indeki Toplam Prim, AN).
 */
const MALIYET_KOLONLARI = `a.sube, a.durum, a.fatura_tutari_kurus, a.anahtar_teslim_kurus, a.kasko_degeri_kurus, a.mtv_kurus,
  a.musavirlik_kurus, a.perakende_primi_yuzde, a.bayi_kalite_primi_yuzde, a.risturn_yuzde, a.otv_orani_elle,
  a.arac_maliyeti_kurus,
  (SELECT COALESCE(SUM(p.tutar_kurus), 0) FROM arac_prim p WHERE p.arac_id = a.id) + COALESCE(a.po_tutari_kurus, 0) AS katilim_toplam`

function maliyetGirdisiOku(s: Record<string, string | number | null>): MaliyetGirdisi {
  const n = (k: string) => (s[k] === null || s[k] === undefined ? null : Number(s[k]))
  return {
    alisKurus: n('fatura_tutari_kurus'),
    katilimKurus: n('katilim_toplam') ?? 0,
    anahtarTeslimKurus: n('anahtar_teslim_kurus'),
    kaskoKurus: n('kasko_degeri_kurus'),
    mtvKurus: n('mtv_kurus'),
    musavirlikKurus: n('musavirlik_kurus'),
    perakendePrimiYuzde: n('perakende_primi_yuzde'),
    bayiKalitePrimiYuzde: n('bayi_kalite_primi_yuzde'),
    risturnYuzde: n('risturn_yuzde'),
    otvOraniElle: n('otv_orani_elle')
  }
}

export interface StoktakiMaliyet {
  sube: Sube
  durum: Durum
  /** Altunizade: hesaplanan; Bodrum: null */
  sonuc: MaliyetSonucu | null
  /** Bodrum: dosyadaki araç maliyeti */
  bodrumMaliyetiKurus: number | null
}

/** Liste için araç başına tek maliyet: Altunizade hesaplanan toplam maliyet, Bodrum dosyadaki maliyet. */
function maliyetKurusHaritasi(db: Db): Map<number, number | null> {
  const ma = maliyetAyarlari(db)
  const satirlar = db.prepare(`SELECT a.id, ${MALIYET_KOLONLARI} FROM arac a`).all() as Record<string, string | number | null>[]
  return new Map(
    satirlar.map((s) => [
      s['id'] as number,
      s['sube'] === 'BODRUM' ? ((s['arac_maliyeti_kurus'] as number | null) ?? null) : maliyetHesapla(maliyetGirdisiOku(s), ma).toplamMaliyet
    ])
  )
}

/** Stoktaki her aracın maliyeti: Altunizade hesaplanır, Bodrum dosyadan gelir. */
export function stoktakiMaliyetler(db: Db): StoktakiMaliyet[] {
  const ma = maliyetAyarlari(db)
  const satirlar = db.prepare(`SELECT ${MALIYET_KOLONLARI} FROM arac a WHERE a.stok_disi IS NULL`).all() as Record<string, string | number | null>[]
  return satirlar.map((s) => {
    const sube = s['sube'] as Sube
    return {
      sube,
      durum: s['durum'] as Durum,
      sonuc: sube === 'ALTUNIZADE' ? maliyetHesapla(maliyetGirdisiOku(s), ma) : null,
      bodrumMaliyetiKurus: sube === 'BODRUM' ? ((s['arac_maliyeti_kurus'] as number | null) ?? null) : null
    }
  })
}

/** Genel bakıştaki stok yönetim paneli ve maliyet hesabı durumu (stoktaki araçlar). */
export function panelOzeti(db: Db) {
  const satirlar = db
    .prepare(
      `SELECT sube, bolum, tahsis, animasyon_donemi, lokasyon FROM arac WHERE stok_disi IS NULL`
    )
    .all() as Record<string, string | number | null>[]
  const ayarlar = panelAyarlari(db)
  const panel = stokPaneliHesapla(
    satirlar.map((s) => ({
      sube: s['sube'] as Sube,
      bolum: s['bolum'] === 1 ? 1 : 2,
      tahsis: s['tahsis'] === null ? null : String(s['tahsis']),
      animasyonDonemi: s['animasyon_donemi'] as string | null,
      lokasyon: s['lokasyon'] as string | null
    })),
    ayarlar
  )
  // Maliyet hesabı yalnızca Altunizade araçlarında yapılır
  const altunizade = stoktakiMaliyetler(db).filter((m) => m.sonuc !== null)
  const maliyet = { hesaplanan: 0, eksik: 0, uyarili: 0, toplam: altunizade.length }
  for (const { sonuc: r } of altunizade) {
    if (r!.eksik.length) maliyet.eksik++
    else if (r!.uyarilar.length) maliyet.uyarili++
    else maliyet.hesaplanan++
  }
  return { panel, ayarlar, maliyet }
}

export function genelOzet(db: Db): GenelOzet {
  return genelOzetHesapla(raporAraclari(db), modelGrupAdlari(db))
}

export function aylikRapor(db: Db): AylikRapor {
  const raporDanismanlari = danismanListesi(db)
    .filter((d) => d.raporSirasi !== null)
    .map((d) => d.ad)
  return aylikRaporHesapla(raporAraclari(db), raporDanismanlari, modelGrupAdlari(db).length)
}

/** Şubesi verilen dışındaki araçların şasileri (iki şube arasında çakışma denetimi için). */
export function digerSubeSasileri(db: Db, sube: Sube): Map<string, Sube> {
  const satirlar = db.prepare('SELECT sasi, sube FROM arac WHERE sube <> ?').all(sube) as { sasi: string; sube: Sube }[]
  return new Map(satirlar.map((s) => [s.sasi, s.sube]))
}
