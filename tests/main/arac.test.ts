import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { veritabaniAc } from '../../src/main/db/baglanti'
import { migrate, MIGRATIONS } from '../../src/main/db/migrations'
import {
  aracDetayi,
  aracListesi,
  araclariAktar,
  aylikRapor,
  danismanListesi,
  durumDegistir,
  genelOzet,
  tanimlariHazirla
} from '../../src/main/services/arac'
import { ExcelAktarimServisi } from '../../src/main/services/excelAktarim'
import { KullaniciHatasi } from '../../src/main/hatalar'
import type { AracGirdisi } from '../../src/shared/arac'
import type { Hucre, Izgara } from '../../src/domain/excelStok'

vi.mock('../../src/main/log', () => ({ log: vi.fn(), logKlasoru: vi.fn() }))

function db() {
  const d = veritabaniAc(':memory:')
  migrate(d)
  tanimlariHazirla(d)
  return d
}

function arac(p: Partial<AracGirdisi> & Pick<AracGirdisi, 'sasi'>): AracGirdisi {
  return {
    satir: 3, bolum: 2, sube: 'ALTUNIZADE', kanal: 'AB', durum: 'BOSTA', modelMetni: 'JUKE TEKNA PLUS', modelGrubuSira: 0,
    modelYili: 2026, renk: 'BEYAZ', danismanAdi: null, musteriAdi: null, odemeTuru: null, tahsis: null, animasyonDonemi: null,
    dusumAyi: null, faturaTarihi: null, faturaTutariKurus: null, fiyat1: null, fiyat2: null, fiyat3: null, kredi: null,
    poTutariKurus: null, tahminiKatilimKurus: null, notlar: null, yapilacakUygulama: null, islemBaslamaTarihi: null,
    odemeTutariKurus: null, lokasyon: null, marjYuzde: null, anahtarTeslimKurus: null, kaskoDegeriKurus: null,
    otvOraniElle: null, aracMaliyetiKurus: null, primler: [], ...p
  }
}

describe('tanımlar', () => {
  it('model grupları bir kez eklenir', () => {
    const d = db()
    tanimlariHazirla(d)
    const { n } = d.prepare('SELECT COUNT(*) AS n FROM model_grubu').get() as { n: number }
    expect(n).toBe(11)
  })
})

describe('araç aktarma ve durum değişikliği', () => {
  it('ekler, ikinci aktarımda günceller ve geçmişe yazar', () => {
    const d = db()
    const ilk = araclariAktar(
      d,
      [
        arac({ sasi: 'S1', durum: 'OPSIYON', danismanAdi: 'Sevda', primler: [{ kalem: 'Kampanya', tutarKurus: 100 }] }),
        arac({ sasi: 'S2' })
      ],
      ['SÜLEYMAN', 'SEVDA'],
      null
    )
    expect(ilk).toEqual({ eklenen: 2, guncellenen: 0, durumuDegisen: 0, cikarilan: 0 })
    expect(danismanListesi(d).map((x) => [x.ad, x.raporSirasi])).toEqual([['SÜLEYMAN', 1], ['SEVDA', 2]])

    const ikinci = araclariAktar(d, [arac({ sasi: 'S1', durum: 'SATIS', danismanAdi: 'SEVDA' }), arac({ sasi: 'S2' })], null, null)
    expect(ikinci).toEqual({ eklenen: 0, guncellenen: 2, durumuDegisen: 1, cikarilan: 0 })

    const s1 = aracListesi(d).find((a) => a.sasi === 'S1')!
    const detay = aracDetayi(d, s1.id)
    expect(detay.durum).toBe('SATIS')
    expect(detay.danisman).toBe('SEVDA')
    expect(detay.primler).toEqual([])
    expect(detay.gecmis.map((g) => [g.eskiDurum, g.yeniDurum, g.kaynak])).toEqual([
      ['OPSIYON', 'SATIS', 'excel'],
      [null, 'OPSIYON', 'excel']
    ])
  })

  it('aktarım hata verirse hiçbir şey yazılmaz', () => {
    const d = db()
    expect(() =>
      araclariAktar(d, [arac({ sasi: 'S1' }), arac({ sasi: 'S2', kanal: 'X' as never })], null, null)
    ).toThrow()
    expect(aracListesi(d)).toHaveLength(0)
  })

  it('elle durum değişikliği geçmişe kullanıcıyla yazılır', () => {
    const d = db()
    d.prepare("INSERT INTO kullanici (kullanici_adi, anahtar, sifre_hash) VALUES ('Yonetici', 'yonetici', 'x')").run()
    araclariAktar(d, [arac({ sasi: 'S1' })], ['SEVDA'], null)
    const id = aracListesi(d)[0]!.id
    const sevda = danismanListesi(d)[0]!.id
    const sonuc = durumDegistir(d, id, 'OPSIYON', sevda, 1)
    expect(sonuc).toMatchObject({ durum: 'OPSIYON', danisman: 'SEVDA' })
    expect(aracDetayi(d, id).gecmis[0]).toMatchObject({ eskiDurum: 'BOSTA', yeniDurum: 'OPSIYON', kullanici: 'Yonetici', kaynak: 'elle' })
    expect(() => durumDegistir(d, 999, 'SATIS', null, 1)).toThrow(KullaniciHatasi)
    expect(() => durumDegistir(d, id, 'SATIS', 999, 1)).toThrow('Danışman')
  })

  it('genel özet ve aylık rapor veritabanından hesaplanır', () => {
    const d = db()
    araclariAktar(
      d,
      [
        arac({ sasi: 'S1', durum: 'SATIS', danismanAdi: 'SEVDA' }),
        arac({ sasi: 'S2', durum: 'OPSIYON', danismanAdi: 'SEVDA', kanal: 'PORTAL', modelGrubuSira: 2 }),
        arac({ sasi: 'S3' })
      ],
      ['SEVDA'],
      null
    )
    const o = genelOzet(d)
    expect(o.toplamArac).toBe(3)
    expect(o.durum.SATIS.altunizade).toBe(1)
    expect(o.modeller[0]).toMatchObject({ ad: 'JUKE TEKNA PLUS', satis: 1, bosta: 1 })
    const r = aylikRapor(d)
    expect(r.danismanlar).toEqual(['SEVDA'])
    expect(r.genel.toplam.danisman).toEqual([{ fatura: 1, opsiyon: 1 }])
    expect(r.genelStok.netStok.altunizade).toBe(2)
  })
})

describe('Excel aktarım servisi', () => {
  const izgara: Izgara = {
    1: { 4: { v: 'Ab-Portal' }, 9: { v: 'Araç Modeli' }, 10: { v: 'Şasi No' }, 25: { v: 'Satıcı' } },
    3: { 4: { v: 'AB' }, 9: { v: 'JUKE TEKNA PLUS', renk: 'FFFF00' }, 10: { v: 'S1' }, 25: { v: 'SEVDA' } },
    4: { 4: { v: 'AB' }, 9: { v: 'BILINMEYEN', renk: 'FFFF00' }, 10: { v: 'S2' } },
    5: { 1: { v: 'STOK BİTİŞİ' } }
  }

  function dosya(): string {
    const k = mkdtempSync(join(tmpdir(), 'excel-'))
    const yol = join(k, 'stok.xlsx')
    writeFileSync(yol, 'PK sahte')
    return yol
  }

  it('şifre ister, önizler ve onaylayınca aktarır', async () => {
    const d = db()
    const oku = vi.fn(async (_y: string, sifre?: string) =>
      sifre === 'dogru'
        ? { ok: true as const, sayfa: '2026 ARALIK STOK', sayfalar: ['2026 ARALIK STOK', 'X'], izgara, danismanListesi: ['SEVDA'] }
        : { ok: false as const, tur: sifre ? ('sifreHatali' as const) : ('sifreGerekli' as const), mesaj: 'şifre' }
    )
    const s = new ExcelAktarimServisi(d, oku)
    const secim = s.dosyaKaydet(dosya())
    expect(secim.sifreli).toBe(false)

    expect(await s.onizle(secim.dosyaId)).toMatchObject({ durum: 'sifreGerekli' })
    expect(await s.onizle(secim.dosyaId, 'yanlis')).toMatchObject({ durum: 'sifreHatali' })
    const o = await s.onizle(secim.dosyaId, 'dogru')
    if (o.durum !== 'hazir') throw new Error('önizleme bekleniyordu')
    expect(o.onizleme).toMatchObject({ aracSayisi: 1, yeni: 1, guncellenecek: 0, stokSayfalari: ['2026 ARALIK STOK'] })
    expect(o.onizleme.atlananlar).toEqual([expect.objectContaining({ satir: 4, neden: 'Model eşleşmedi' })])

    expect(() => s.aktar('00000000-0000-4000-8000-000000000000', null)).toThrow(KullaniciHatasi)
    expect(s.aktar(o.onizleme.onizlemeId, null)).toEqual({ eklenen: 1, guncellenen: 0, durumuDegisen: 0, cikarilan: 0 })
    expect(() => s.aktar(o.onizleme.onizlemeId, null)).toThrow('Önizleme bulunamadı')
    expect(aracListesi(d)[0]).toMatchObject({ sasi: 'S1', durum: 'OPSIYON', danisman: 'SEVDA' })
  })

  it('bilinmeyen dosya kimliğini reddeder', async () => {
    const s = new ExcelAktarimServisi(db(), vi.fn())
    await expect(s.onizle('yok')).rejects.toThrow(KullaniciHatasi)
  })
})

describe('model görselleri', () => {
  it('kaydeder, listeler, değiştirir ve siler', async () => {
    const { modelGorselleri, modelGorseliKaydet, modelGorseliSil } = await import('../../src/main/services/gorsel')
    const d = db()
    const klasor = mkdtempSync(join(tmpdir(), 'gorsel-'))
    expect(modelGorselleri(d, klasor).every((g) => g.veriUrl === null)).toBe(true)
    modelGorseliKaydet(d, klasor, 2, '/yok', () => Buffer.from('jpeg-1'))
    const liste = modelGorselleri(d, klasor)
    expect(liste[2]).toMatchObject({ ad: 'QASHQAI DESIGNPACK', veriUrl: `data:image/jpeg;base64,${Buffer.from('jpeg-1').toString('base64')}` })
    modelGorseliKaydet(d, klasor, 2, '/yok', () => Buffer.from('jpeg-2'))
    expect(modelGorselleri(d, klasor)[2]!.veriUrl).toContain(Buffer.from('jpeg-2').toString('base64'))
    expect(() => modelGorseliKaydet(d, klasor, 99, '/yok', () => Buffer.from('x'))).toThrow('Model grubu')
    modelGorseliSil(d, klasor, 2)
    expect(modelGorselleri(d, klasor)[2]!.veriUrl).toBeNull()
  })
})

describe('Bodrum okuma', () => {
  const baslik = { 8: { v: 'ARAÇ MODELİ' }, 9: { v: 'ŞASİ NO' }, 15: { v: 'PORTAL' }, 16: { v: 'DANIŞMAN ADI' } }
  const s = (model: string, sasi: string, renk: string, danisman?: string): Record<number, Hucre> => {
    const r: Record<number, Hucre> = { 8: { v: model, renk }, 9: { v: sasi }, 15: { v: 'AB' } }
    if (danisman) r[16] = { v: danisman }
    return r
  }
  const ilkIzgara: Izgara = {
    1: baslik,
    2: s('JUKE TEKNA PLUS', 'B1', 'FF0000', 'İBRAHİM'),
    3: s('QASHQAI SKYPACK', 'B2', '00B050'),
    4: s('QASHQAI SKYPACK', 'A1', 'FFFF00', 'ŞEYDA'),
    5: { 1: { v: 'STOK BİTİŞİ' } }
  }
  const ikinciIzgara: Izgara = {
    1: baslik,
    2: s('JUKE TEKNA PLUS', 'B1', 'FFFF00'),
    3: s('X-TRAIL', 'B3', '00B050'),
    4: { 1: { v: 'STOK BİTİŞİ' } }
  }

  function kur() {
    const d = db()
    const k = mkdtempSync(join(tmpdir(), 'bodrum-'))
    const yol = join(k, '2-YENİ BODRUM STOK.xlsm')
    writeFileSync(yol, 'PK sahte')
    let izgara = ilkIzgara
    const oku = vi.fn(async () => ({ ok: true as const, sayfa: 'ARALIK-2026', sayfalar: ['KASIM-2026', 'ARALIK-2026', 'BİLGİ'], izgara, danismanListesi: null }))
    return { d, yol, oku, izgaraDegistir: (y: Izgara) => (izgara = y) }
  }

  it('dosya seçilmeden okumaz; erişilemeyen dosyayı bildirir', async () => {
    const { BodrumServisi } = await import('../../src/main/services/bodrum')
    const { d, oku } = kur()
    const b = new BodrumServisi(d, oku)
    expect(b.durum()).toEqual({ dosya: null, sonOkuma: null })
    await expect(b.onizle()).rejects.toThrow('Önce Bodrum dosyasını seçin')
    b.dosyaAyarla('/yok/2-YENİ BODRUM STOK.xlsm')
    expect(b.durum().dosya).toMatchObject({ ad: '2-YENİ BODRUM STOK.xlsm', erisilebilir: false })
    await expect(b.onizle()).rejects.toThrow('ulaşılamadı')
  })

  it('önizler, eşitler, Altunizade aracına dokunmaz ve Bodrum aracını salt okunur tutar', async () => {
    const { BodrumServisi } = await import('../../src/main/services/bodrum')
    const { d, yol, oku, izgaraDegistir } = kur()
    araclariAktar(d, [arac({ sasi: 'A1', durum: 'BOSTA' })], ['ŞEYDA'], null)
    const b = new BodrumServisi(d, oku)
    b.dosyaAyarla(yol)

    const o = await b.onizle()
    if (o.durum !== 'hazir') throw new Error('önizleme bekleniyordu')
    expect(oku).toHaveBeenCalledWith(yol, undefined, undefined, 'bodrum')
    expect(o.onizleme).toMatchObject({ aracSayisi: 2, yeni: 2, cikarilacak: 0, aySayfalari: ['ARALIK-2026', 'KASIM-2026'] })
    expect(o.onizleme.atlananlar).toEqual([expect.objectContaining({ satir: 4, neden: 'Şasi Altunizade stokunda kayıtlı' })])

    const yedek = vi.fn()
    const r = b.uygula(o.onizleme.onizlemeId, null, yedek)
    expect(yedek).toHaveBeenCalledOnce()
    expect(r).toMatchObject({ eklenen: 2, guncellenen: 0, cikarilan: 0 })
    expect(r.durum.sonOkuma).toMatchObject({ sayfa: 'ARALIK-2026', aracSayisi: 2, durumlar: { SATIS: 1, OPSIYON: 0, BOSTA: 1 } })

    const liste = aracListesi(d)
    expect(liste.find((a) => a.sasi === 'A1')).toMatchObject({ sube: 'ALTUNIZADE', durum: 'BOSTA' })
    const b1 = liste.find((a) => a.sasi === 'B1')!
    expect(b1).toMatchObject({ sube: 'BODRUM', durum: 'SATIS', danisman: 'İBRAHİM' })
    expect(() => durumDegistir(d, b1.id, 'BOSTA', null, null)).toThrow('Bodrum dosyasında')
    expect(aracDetayi(d, b1.id).gecmis[0]).toMatchObject({ kaynak: 'bodrum', yeniDurum: 'SATIS' })

    // İkinci okuma: B2 dosyadan çıktı, B3 geldi, B1 opsiyona döndü
    izgaraDegistir(ikinciIzgara)
    const o2 = await b.onizle()
    if (o2.durum !== 'hazir') throw new Error('önizleme bekleniyordu')
    expect(o2.onizleme).toMatchObject({ yeni: 1, guncellenecek: 1, cikarilacak: 1 })
    expect(b.uygula(o2.onizleme.onizlemeId, null, () => {})).toMatchObject({ eklenen: 1, guncellenen: 1, durumuDegisen: 1, cikarilan: 1 })
    expect(aracListesi(d).map((a) => `${a.sube}:${a.sasi}:${a.durum}`).sort()).toEqual([
      'ALTUNIZADE:A1:BOSTA',
      'BODRUM:B1:OPSIYON',
      'BODRUM:B3:BOSTA'
    ])
  })

  it('yedek alınamazsa hiçbir şey değişmez', async () => {
    const { BodrumServisi } = await import('../../src/main/services/bodrum')
    const { d, yol, oku } = kur()
    const b = new BodrumServisi(d, oku)
    b.dosyaAyarla(yol)
    const o = await b.onizle()
    if (o.durum !== 'hazir') throw new Error('önizleme bekleniyordu')
    expect(() =>
      b.uygula(o.onizleme.onizlemeId, null, () => {
        throw new Error('disk dolu')
      })
    ).toThrow('disk dolu')
    expect(aracListesi(d)).toHaveLength(0)
  })

  it('Altunizade Excel aktarımı Bodrum şasisini atlar; raporda Bodrum danışman özeti çıkar', () => {
    const d = db()
    araclariAktar(
      d,
      [
        arac({ sasi: 'B1', sube: 'BODRUM', durum: 'SATIS', danismanAdi: 'İbrahim' }),
        arac({ sasi: 'B2', sube: 'BODRUM', durum: 'OPSIYON', danismanAdi: null }),
        arac({ sasi: 'B3', sube: 'BODRUM', durum: 'OPSIYON', danismanAdi: 'İBRAHİM' }),
        arac({ sasi: 'A1', durum: 'SATIS', danismanAdi: 'İBRAHİM' })
      ],
      ['İBRAHİM'],
      null,
      { kaynak: 'bodrum' }
    )
    const r = aylikRapor(d)
    expect(r.bodrumDanismanlari).toEqual([
      { ad: 'İBRAHİM', fatura: 1, opsiyon: 1, toplam: 2 },
      { ad: 'DANIŞMAN BELİRSİZ', fatura: 0, opsiyon: 1, toplam: 1 }
    ])
    expect(r.bodrumDanismanToplam).toEqual({ fatura: 1, opsiyon: 2, toplam: 3 })
    // Genel bakışta aynı ad iki şubede ayrı satır
    expect(genelOzet(d).danismanlar.map((x) => `${x.sube}:${x.ad}:${x.toplam}`)).toEqual([
      'BODRUM:İBRAHİM:2',
      'ALTUNIZADE:İBRAHİM:1'
    ])
  })
})

describe('maliyet bilgileri (18.12.2026 kuralları)', () => {
  it('v8 migration: bandrol → müşavirlik, oranlar ayardan, alış → fatura tutarı', () => {
    const d = veritabaniAc(':memory:')
    migrate(d, MIGRATIONS.slice(0, 7))
    d.prepare("INSERT INTO ayar (anahtar, deger) VALUES ('maliyet.ayarlar', ?)").run(
      JSON.stringify({ perakendePrimi: 0.025, bayiKalitePrimi: 0.01, risturn: 0.015, varsayilanBandrolKurus: 400_000 })
    )
    const ekle = d.prepare(
      `INSERT INTO arac (sasi, sube, kanal, durum, model_metni, model_grubu_sira, fatura_tutari_kurus, alis_kurus, bandrol_kurus)
       VALUES (?, ?, 'AB', 'BOSTA', 'JUKE', 0, ?, ?, ?)`
    )
    ekle.run('A1', 'ALTUNIZADE', null, 100_000_000, 515_000)
    ekle.run('A2', 'ALTUNIZADE', 90_000_000, null, null)
    ekle.run('B1', 'BODRUM', null, null, null)
    migrate(d)
    const satir = (sasi: string) => d.prepare('SELECT * FROM arac WHERE sasi = ?').get(sasi) as Record<string, unknown>
    expect(satir('A1')).toMatchObject({ fatura_tutari_kurus: 100_000_000, musavirlik_kurus: 515_000, perakende_primi_yuzde: 2.5, bayi_kalite_primi_yuzde: 1, risturn_yuzde: 1.5 })
    expect(satir('A2')).toMatchObject({ fatura_tutari_kurus: 90_000_000, musavirlik_kurus: 400_000 })
    expect(satir('B1')).toMatchObject({ musavirlik_kurus: null, perakende_primi_yuzde: null })
  })

  it('Excel aktarımı: elle girilen maliyet bilgisi silinmez, eksik müşavirlik/oranlar ayardan dolar; Bodrum maliyeti okunur', () => {
    const d = db()
    araclariAktar(d, [arac({ sasi: 'S1', anahtarTeslimKurus: 200_000_000 })], null, null)
    d.prepare('UPDATE arac SET kasko_degeri_kurus = 250_000_000, mtv_kurus = 601_400, musavirlik_kurus = 600_000 WHERE sasi = ?').run('S1')
    araclariAktar(d, [arac({ sasi: 'S1', anahtarTeslimKurus: null, kaskoDegeriKurus: null })], null, null)
    const id = (d.prepare("SELECT id FROM arac WHERE sasi = 'S1'").get() as { id: number }).id
    const g = aracDetayi(d, id).maliyetGirdisi
    expect(g).toMatchObject({ anahtarTeslimKurus: 200_000_000, kaskoKurus: 250_000_000, mtvKurus: 601_400, musavirlikKurus: 600_000 })
    expect(g).toMatchObject({ perakendePrimiYuzde: 3, bayiKalitePrimiYuzde: 1, risturnYuzde: 1.5 })

    araclariAktar(d, [arac({ sasi: 'B1', sube: 'BODRUM', aracMaliyetiKurus: 176_400_000 })], null, null, { kaynak: 'bodrum', esitle: 'BODRUM' })
    const b = aracDetayi(d, (d.prepare("SELECT id FROM arac WHERE sasi = 'B1'").get() as { id: number }).id)
    expect(b.aracMaliyetiKurus).toBe(176_400_000)
    expect(b.maliyetGirdisi.musavirlikKurus).toBeNull()
  })
})
