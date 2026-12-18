import type { Db } from '../db/baglanti'
import { islem } from '../db/baglanti'
import { KullaniciHatasi } from '../hatalar'
import { aracDetayi, modelKurallari } from './arac'
import { farklariYaz, notYaz, primleriYaz } from './aracGecmisi'
import { modelGrubuBul } from '../../domain/modelGrubu'
import { bosluklariSadelestir, modelAnahtari } from '../../domain/metin'
import { STOK_DISI_ADI, type AracDetayi, type AracFormVerisi, type Durum, type StokDisiNedeni } from '@shared/arac'

/**
 * Araç kaydı (IS-KURALLARI §15): yalnızca Altunizade araçları uygulamada eklenir ve düzenlenir;
 * Bodrum araçları Bodrum dosyasından gelir. Silme yok: stoktan çıkarılır ve geri alınabilir.
 */

type Satir = Record<string, string | number | null>

const KOLON: Record<Exclude<keyof AracFormVerisi, 'primler' | 'danismanId' | 'modelGrubuSira'>, string> = {
  sasi: 'sasi',
  kanal: 'kanal',
  durum: 'durum',
  bolum: 'bolum',
  modelMetni: 'model_metni',
  modelYili: 'model_yili',
  renk: 'renk',
  musteriAdi: 'musteri_adi',
  odemeTuru: 'odeme_turu',
  tahsis: 'tahsis',
  animasyonDonemi: 'animasyon_donemi',
  dusumAyi: 'dusum_ayi',
  faturaTarihi: 'fatura_tarihi',
  faturaTutariKurus: 'fatura_tutari_kurus',
  fiyat1: 'fiyat1',
  fiyat2: 'fiyat2',
  fiyat3: 'fiyat3',
  kredi: 'kredi',
  poTutariKurus: 'po_tutari_kurus',
  tahminiKatilimKurus: 'tahmini_katilim_kurus',
  notlar: 'notlar',
  yapilacakUygulama: 'yapilacak_uygulama',
  islemBaslamaTarihi: 'islem_baslama_tarihi',
  odemeTutariKurus: 'odeme_tutari_kurus',
  lokasyon: 'lokasyon',
  marjYuzde: 'marj_yuzde',
  anahtarTeslimKurus: 'anahtar_teslim_kurus',
  kaskoDegeriKurus: 'kasko_degeri_kurus',
  otvOraniElle: 'otv_orani_elle',
  mtvKurus: 'mtv_kurus',
  musavirlikKurus: 'musavirlik_kurus',
  perakendePrimiYuzde: 'perakende_primi_yuzde',
  bayiKalitePrimiYuzde: 'bayi_kalite_primi_yuzde',
  risturnYuzde: 'risturn_yuzde'
}

function satirOku(db: Db, id: number): Satir {
  const s = db.prepare('SELECT * FROM arac WHERE id = ?').get(id) as Satir | undefined
  if (!s) throw new KullaniciHatasi('Araç bulunamadı.')
  return s
}

function altunizadeMi(s: Satir): void {
  if (s['sube'] !== 'ALTUNIZADE') {
    throw new KullaniciHatasi('Bodrum araçları Bodrum dosyasından okunur; uygulamada düzenlenemez.')
  }
}

export function aracFormu(db: Db, id: number): AracFormVerisi & { sube: 'ALTUNIZADE' | 'BODRUM'; modelGrubuElle: boolean } {
  const s = satirOku(db, id)
  const v = Object.fromEntries(Object.entries(KOLON).map(([k, kolon]) => [k, s[kolon] ?? null])) as Omit<AracFormVerisi, 'primler' | 'danismanId' | 'modelGrubuSira'>
  return {
    ...v,
    bolum: s['bolum'] === 1 ? 1 : 2,
    sube: s['sube'] as 'ALTUNIZADE' | 'BODRUM',
    danismanId: (s['danisman_id'] as number | null) ?? null,
    modelGrubuSira: s['model_grubu_sira'] as number,
    modelGrubuElle: s['model_grubu_elle'] === 1,
    primler: aracDetayi(db, id).primler
  }
}

/** Ekler (id null) ya da günceller; kaydedilen aracın detayını döner. */
export function aracKaydet(db: Db, id: number | null, v: AracFormVerisi, kullaniciId: number | null): AracDetayi {
  const sasi = modelAnahtari(v.sasi)
  const modelMetni = bosluklariSadelestir(v.modelMetni)
  if (!sasi) throw new KullaniciHatasi('Şasi numarası zorunlu.')
  if (!modelMetni) throw new KullaniciHatasi('Araç modeli zorunlu.')
  const metin = (x: string | null) => (x === null ? null : bosluklariSadelestir(x) || null)

  const yeniId = islem(db, () => {
    const eski = id === null ? null : satirOku(db, id)
    if (eski) altunizadeMi(eski)
    const ayni = db.prepare('SELECT id, sube FROM arac WHERE sasi = ? AND id IS NOT ?').get(sasi, id) as { id: number; sube: string } | undefined
    if (ayni) throw new KullaniciHatasi(`Bu şasi (${sasi}) ${ayni.sube === 'BODRUM' ? 'Bodrum' : 'Altunizade'} stokunda zaten kayıtlı.`)

    let grup: number
    let elle = 0
    if (v.modelGrubuSira !== null) {
      if (!db.prepare('SELECT 1 FROM model_grubu WHERE sira = ?').get(v.modelGrubuSira)) throw new KullaniciHatasi('Model grubu bulunamadı.')
      grup = v.modelGrubuSira
      elle = 1
    } else {
      grup = modelGrubuBul(modelMetni, modelKurallari(db))
      if (grup < 0) throw new KullaniciHatasi('Araç modeli hiçbir model grubuna uymuyor. Grubu elle seçin ya da kurallara ekleyin.')
    }
    if (v.danismanId !== null && !db.prepare('SELECT 1 FROM danisman WHERE id = ?').get(v.danismanId)) {
      throw new KullaniciHatasi('Danışman bulunamadı.')
    }
    const danisman = v.durum === 'BOSTA' ? null : v.danismanId

    const degerler: Record<string, string | number | null> = {
      ...Object.fromEntries(
        Object.entries(KOLON).map(([k, kolon]) => {
          const d = v[k as keyof typeof KOLON]
          return [kolon, typeof d === 'string' ? metin(d) : d]
        })
      ),
      sasi,
      model_metni: modelMetni,
      model_grubu_sira: grup,
      danisman_id: danisman
    }
    const kolonlar = [...Object.keys(degerler), 'model_grubu_elle']
    const liste = [...Object.values(degerler), elle]

    let aracId: number
    if (eski) {
      aracId = id!
      db.prepare(`UPDATE arac SET ${kolonlar.map((k) => `${k} = ?`).join(', ')}, guncelleme = datetime('now') WHERE id = ?`).run(...liste, aracId)
      farklariYaz(db, aracId, eski, degerler, 'elle', kullaniciId)
      if (eski['durum'] !== v.durum || eski['danisman_id'] !== danisman) {
        db.prepare("INSERT INTO durum_gecmisi (arac_id, eski_durum, yeni_durum, danisman_id, kullanici_id, kaynak) VALUES (?, ?, ?, ?, ?, 'elle')").run(
          aracId,
          eski['durum'] as string,
          v.durum,
          danisman,
          kullaniciId
        )
      }
    } else {
      aracId = Number(
        db
          .prepare(`INSERT INTO arac (sube, kaynak, ${kolonlar.join(', ')}) VALUES ('ALTUNIZADE', 'elle', ${kolonlar.map(() => '?').join(', ')})`)
          .run(...liste).lastInsertRowid
      )
      notYaz(db, aracId, 'kayit', 'Uygulamada eklendi', 'elle', kullaniciId)
      db.prepare("INSERT INTO durum_gecmisi (arac_id, eski_durum, yeni_durum, danisman_id, kullanici_id, kaynak) VALUES (?, NULL, ?, ?, ?, 'elle')").run(
        aracId,
        v.durum,
        danisman,
        kullaniciId
      )
    }
    primleriYaz(db, aracId, v.primler, eski ? 'elle' : null, kullaniciId)
    return aracId
  })
  return aracDetayi(db, yeniId)
}

export function stoktanCikar(
  db: Db,
  id: number,
  neden: StokDisiNedeni,
  tarih: string,
  not: string | null,
  kullaniciId: number | null
): AracDetayi {
  islem(db, () => {
    const s = satirOku(db, id)
    altunizadeMi(s)
    if (s['stok_disi'] !== null) throw new KullaniciHatasi('Araç zaten stok dışında.')
    db.prepare("UPDATE arac SET stok_disi = ?, stok_disi_tarih = ?, stok_disi_not = ?, guncelleme = datetime('now') WHERE id = ?").run(
      neden,
      tarih,
      not ? bosluklariSadelestir(not) : null,
      id
    )
    farklariYaz(db, id, { stok_disi: null }, { stok_disi: neden }, 'elle', kullaniciId)
    if (not) notYaz(db, id, 'stok_disi', `${STOK_DISI_ADI[neden]} — ${not}`, 'elle', kullaniciId)
  })
  return aracDetayi(db, id)
}

export function stogaGeriAl(db: Db, id: number, kullaniciId: number | null): AracDetayi {
  islem(db, () => {
    const s = satirOku(db, id)
    altunizadeMi(s)
    if (s['stok_disi'] === null) throw new KullaniciHatasi('Araç zaten stokta.')
    db.prepare("UPDATE arac SET stok_disi = NULL, stok_disi_tarih = NULL, stok_disi_not = NULL, guncelleme = datetime('now') WHERE id = ?").run(id)
    farklariYaz(db, id, { stok_disi: s['stok_disi'] }, { stok_disi: null }, 'elle', kullaniciId)
  })
  return aracDetayi(db, id)
}

export interface TopluDegisim {
  durum?: Durum
  /** undefined: değişmez; null: danışmanı kaldır */
  danismanId?: number | null
  lokasyon?: string | null
}

/** Seçili Altunizade araçlarında durum / danışman / lokasyonu tek işlemde değiştirir. */
export function topluGuncelle(db: Db, idler: number[], d: TopluDegisim, kullaniciId: number | null): { guncellenen: number } {
  if (idler.length === 0) throw new KullaniciHatasi('Araç seçilmedi.')
  if (d.durum === undefined && d.danismanId === undefined && d.lokasyon === undefined) throw new KullaniciHatasi('Değiştirilecek alan seçilmedi.')
  if (d.danismanId && !db.prepare('SELECT 1 FROM danisman WHERE id = ? AND aktif = 1').get(d.danismanId)) throw new KullaniciHatasi('Danışman bulunamadı.')
  return islem(db, () => {
    let guncellenen = 0
    for (const id of new Set(idler)) {
      const s = satirOku(db, id)
      altunizadeMi(s)
      if (s['stok_disi'] !== null) throw new KullaniciHatasi('Stok dışındaki araç toplu değiştirilemez.')
      const durum = (d.durum ?? s['durum']) as Durum
      let danisman = d.danismanId === undefined ? (s['danisman_id'] as number | null) : d.danismanId
      if (durum === 'BOSTA') danisman = null
      const lokasyon = d.lokasyon === undefined ? (s['lokasyon'] as string | null) : d.lokasyon ? bosluklariSadelestir(d.lokasyon) : null
      const yeni = { durum, danisman_id: danisman, lokasyon }
      if (farklariYaz(db, id, s, yeni, 'toplu', kullaniciId) === 0) continue
      db.prepare("UPDATE arac SET durum = ?, danisman_id = ?, lokasyon = ?, guncelleme = datetime('now') WHERE id = ?").run(durum, danisman, lokasyon, id)
      if (s['durum'] !== durum || s['danisman_id'] !== danisman) {
        db.prepare("INSERT INTO durum_gecmisi (arac_id, eski_durum, yeni_durum, danisman_id, kullanici_id, kaynak) VALUES (?, ?, ?, ?, ?, 'elle')").run(
          id,
          s['durum'] as string,
          durum,
          danisman,
          kullaniciId
        )
      }
      guncellenen++
    }
    return { guncellenen }
  })
}
