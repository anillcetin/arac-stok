import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { veritabaniAc } from '../../src/main/db/baglanti'
import { migrate } from '../../src/main/db/migrations'
import { aracListesi, araclariAktar, durumDegistir, tanimlariHazirla } from '../../src/main/services/arac'
import { ayiKapat, raporGorunumu, yerelGun, yilOzeti } from '../../src/main/services/raporKaydi'
import { raporKitabi, sablonKitabi, SABLON_SATIR_ADEDI } from '../../src/main/services/excelYaz'
import { excelOku } from '../../src/main/excel/okuyucu'
import { stokSayfasiniAyristir } from '../../src/domain/excelStok'
import type { AracGirdisi } from '../../src/shared/arac'

vi.mock('../../src/main/log', () => ({ log: vi.fn(), logKlasoru: vi.fn() }))

function db() {
  const d = veritabaniAc(':memory:')
  migrate(d)
  tanimlariHazirla(d)
  return d
}

const arac = (sasi: string, p: Partial<AracGirdisi> = {}): AracGirdisi => ({
  satir: 3, bolum: 2, sasi, sube: 'ALTUNIZADE', kanal: 'AB', durum: 'BOSTA', modelMetni: 'JUKE TEKNA PLUS', modelGrubuSira: 0,
  modelYili: 2026, renk: null, danismanAdi: null, musteriAdi: null, odemeTuru: null, tahsis: null, animasyonDonemi: null,
  dusumAyi: null, faturaTarihi: null, faturaTutariKurus: null, fiyat1: null, fiyat2: null, fiyat3: null, kredi: null,
  poTutariKurus: null, tahminiKatilimKurus: null, notlar: null, yapilacakUygulama: null, islemBaslamaTarihi: null,
  odemeTutariKurus: null, lokasyon: null, marjYuzde: null, anahtarTeslimKurus: null, kaskoDegeriKurus: null,
  otvOraniElle: null, aracMaliyetiKurus: null, primler: [], ...p
})

describe('rapor kayıtları', () => {
  it('yerel gün biçimi', () => {
    expect(yerelGun(new Date(2026, 11, 5, 23, 30))).toBe('2026-12-05')
  })

  it('günlük kayıtla önceki gün karşılaştırması', () => {
    const d = db()
    araclariAktar(d, [arac('S1', { durum: 'SATIS', danismanAdi: 'SEVDA' }), arac('S2')], ['SEVDA'], null)
    const ilk = raporGorunumu(d, 'guncel', 'onceki_gun', '2026-12-15')
    expect(ilk.onceki).toBeNull()
    expect(ilk.buAy).toBe('2026-12')
    expect(ilk.baslik).toBe('2026 ARALIK · güncel')

    const s2 = aracListesi(d).find((a) => a.sasi === 'S2')!
    durumDegistir(d, s2.id, 'SATIS', null, null)
    const ikinci = raporGorunumu(d, 'guncel', 'onceki_gun', '2026-12-16')
    expect(ikinci.onceki?.etiket).toBe('Önceki gün (15.12.2026)')
    expect(ikinci.onceki?.rapor.genelStok.toplamSatis.toplam).toBe(1)
    expect(ikinci.rapor.genelStok.toplamSatis.toplam).toBe(2)
    // Aynı gün tekrar açılınca o günün kaydı güncellenir, önceki gün değişmez
    expect(raporGorunumu(d, 'guncel', 'onceki_gun', '2026-12-16').onceki?.etiket).toBe('Önceki gün (15.12.2026)')
  })

  it('ay sonu kapanışı, kapanmış ayı görüntüleme ve yıl özeti', () => {
    const d = db()
    araclariAktar(d, [arac('S1', { durum: 'SATIS', danismanAdi: 'SEVDA' })], ['SEVDA'], null)
    expect(() => ayiKapat(d, '2026-10', null, '2026-12-16')).toThrow('Yalnızca')
    expect(ayiKapat(d, '2026-11', null, '2026-12-16')).toEqual({ donem: '2026-11', uzerineYazildi: false })

    araclariAktar(d, [arac('S2', { durum: 'SATIS', danismanAdi: 'SEVDA', modelGrubuSira: 1 })], null, null)
    const kasim = raporGorunumu(d, '2026-11', 'yok', '2026-12-16')
    expect(kasim.rapor.genelStok.toplamSatis.toplam).toBe(1)
    expect(kasim.zaman).not.toBeNull()
    expect(() => raporGorunumu(d, '2026-09', 'yok', '2026-12-16')).toThrow('kapatılmamış')

    const guncel = raporGorunumu(d, 'guncel', 'onceki_ay', '2026-12-16')
    expect(guncel.onceki?.etiket).toBe('2026 KASIM ay sonu')
    expect(guncel.kapaliAylar).toEqual(['2026-11'])

    const y = yilOzeti(d, 2026, '2026-12-16')
    expect(y.aylar[10]!.kaynak).toBe('kapanis')
    expect(y.aylar[11]!.kaynak).toBe('guncel')
    expect(y.satis.toplam).toBe(3)

    expect(ayiKapat(d, '2026-12', null, '2026-12-16').uzerineYazildi).toBe(false)
    expect(ayiKapat(d, '2026-12', null, '2026-12-16').uzerineYazildi).toBe(true)
    expect(yilOzeti(d, 2026, '2026-12-16').aylar[11]!.kaynak).toBe('kapanis')
  })
})

describe('Excel çıktıları', () => {
  it('rapor kitabı tabloları ve stok listesini içerir', async () => {
    const d = db()
    araclariAktar(d, [arac('S1', { durum: 'SATIS', danismanAdi: 'SEVDA' }), arac('B1', { sube: 'BODRUM', durum: 'OPSIYON' })], ['SEVDA'], null)
    raporGorunumu(d, 'guncel', 'yok', '2026-12-15')
    const s1 = aracListesi(d).find((a) => a.sasi === 'S1')!
    durumDegistir(d, s1.id, 'OPSIYON', s1.danismanId, null)
    const g = raporGorunumu(d, 'guncel', 'onceki_gun', '2026-12-16')
    const png = 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEklEQVR4nGP4z8DAwMDAxMDAAAAeAwH/kqY5xgAAAABJRU5ErkJggg=='
    const tum = { yoneticiOzeti: true, grafikler: true, genel: true, ab: true, portal: true, bosta: true, genelStok: true, danisman: true, maliyet: true, stokListesi: true, degisimRenkleri: true }
    const k = raporKitabi(g, aracListesi(d), { secenekler: tum, grafikler: [{ baslik: 'Durum', png }], firma: 'Test Nissan', kullanici: 'yonetici' })
    const ws = k.getWorksheet('Aylık Rapor')!
    const degerler = ws.getSheetValues().flat().filter((v) => typeof v === 'string')
    for (const b of ['Test Nissan', 'YÖNETİCİ ÖZETİ', 'GENEL RAPOR', 'AB RAPORU', 'PORTAL RAPORU', 'GENEL STOK ÖZETİ', 'DANIŞMAN SATIŞ ÖZETİ', 'DANIŞMAN BELİRSİZ', 'MALİYET ÖZETİ (STOKTAKİ ARAÇLAR)']) {
      expect(degerler).toContain(b)
    }
    expect(degerler.some((v) => String(v).startsWith('Hazırlanma:') && String(v).includes('yonetici'))).toBe(true)
    expect(k.company).toBe('Test Nissan')
    // Satış 1 → 0: GENEL toplam satırında Altunizade satış hücresi kırmızı
    let kirmizi = false
    ws.eachRow((r) => r.eachCell((c) => {
      if ((c.fill as { fgColor?: { argb?: string } } | undefined)?.fgColor?.argb === 'FFFFC7CE') kirmizi = true
    }))
    expect(kirmizi).toBe(true)
    expect(k.getWorksheet('Grafikler')!.getImages()).toHaveLength(1)
    expect(k.getWorksheet('Stok Listesi')!.rowCount).toBe(7)

    const az = raporKitabi(g, aracListesi(d), {
      secenekler: { ...tum, danisman: false, maliyet: false, ab: false, portal: false, stokListesi: false, grafikler: false, degisimRenkleri: false },
      grafikler: [],
      firma: 'F',
      kullanici: 'u'
    })
    const azDeger = az.getWorksheet('Aylık Rapor')!.getSheetValues().flat().filter((v) => typeof v === 'string')
    expect(azDeger).not.toContain('DANIŞMAN SATIŞ ÖZETİ')
    expect(azDeger).not.toContain('AB RAPORU')
    expect(azDeger).not.toContain('MALİYET ÖZETİ (STOKTAKİ ARAÇLAR)')
    expect(az.getWorksheet('Stok Listesi')).toBeUndefined()
    expect(az.getWorksheet('Grafikler')).toBeUndefined()
  })

  it('boş şablon içe aktarmayla birebir okunur', async () => {
    const k = sablonKitabi('2026-12', ['SEVDA', 'BURCU'])
    const ws = k.getWorksheet('2026 ARALIK STOK')!
    // Bir araç doldurulur: model hücresi sarı = opsiyon
    const baslik = ws.getRow(1).values as string[]
    const s = (ad: string) => baslik.indexOf(ad)
    ws.getCell(3, s('Ab-Portal')).value = 'AB'
    ws.getCell(3, s('Araç Modeli')).value = 'J12 QASHQAI SKYPACK'
    ws.getCell(3, s('Araç Modeli')).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFF00' } }
    ws.getCell(3, s('Şasi No')).value = 'sjn123'
    ws.getCell(3, s('Satıcı')).value = 'SEVDA'
    ws.getCell(3, s('Fatura Tutarı')).value = 1000
    ws.getCell(3, s('Ötv Oranı')).value = 80
    ws.getCell(3, s('Fiyat 1')).value = 1765
    ws.getCell(3, s('Kampanya Katılımı')).value = 15000
    const yol = join(mkdtempSync(join(tmpdir(), 'sablon-')), 'sablon.xlsx')
    await k.xlsx.writeFile(yol)

    const okuma = await excelOku(yol)
    if (!okuma.ok) throw new Error(okuma.mesaj)
    expect(okuma.sayfa).toBe('2026 ARALIK STOK')
    expect(okuma.danismanListesi).toEqual(['SEVDA', 'BURCU'])
    const r = stokSayfasiniAyristir(okuma.izgara)
    expect(r.stokBitisSatiri).toBe(3 + SABLON_SATIR_ADEDI)
    expect(r.atlananlar).toEqual([])
    expect(r.araclar).toHaveLength(1)
    expect(r.araclar[0]).toMatchObject({
      sasi: 'SJN123', durum: 'OPSIYON', kanal: 'AB', modelGrubuSira: 3, danismanAdi: 'SEVDA', faturaTutariKurus: 100000,
      otvOraniElle: 80, fiyat1: 1765, primler: [{ kalem: 'Kampanya Katılımı', tutarKurus: 1500000 }]
    })
    expect(r.primKalemleri).toEqual(['Kampanya Katılımı', 'Ek Katılım'])
  })
})

describe('maliyet özeti', () => {
  it('Altunizade hesaplanan, Bodrum dosyadaki maliyet; eksikler toplama girmez; ay sonu kaydına girer', async () => {
    const { maliyetOzetiHesapla, maliyetHesapla } = await import('../../src/domain/maliyet')
    const tam = maliyetHesapla({
      alisKurus: 119_895_800, katilimKurus: 11_989_580, anahtarTeslimKurus: 234_960_000, kaskoKurus: 330_820_000,
      mtvKurus: 601_400, musavirlikKurus: 515_000, perakendePrimiYuzde: 3, bayiKalitePrimiYuzde: 1, risturnYuzde: 1.5, otvOraniElle: null
    })
    const eksik = maliyetHesapla({
      alisKurus: 1, katilimKurus: 0, anahtarTeslimKurus: null, kaskoKurus: null, mtvKurus: null, musavirlikKurus: null,
      perakendePrimiYuzde: null, bayiKalitePrimiYuzde: null, risturnYuzde: null, otvOraniElle: null
    })
    const o = maliyetOzetiHesapla([
      { sube: 'ALTUNIZADE', durum: 'BOSTA', sonuc: tam, bodrumMaliyetiKurus: null },
      { sube: 'ALTUNIZADE', durum: 'SATIS', sonuc: eksik, bodrumMaliyetiKurus: null },
      { sube: 'BODRUM', durum: 'BOSTA', sonuc: null, bodrumMaliyetiKurus: 176_400_000 },
      { sube: 'BODRUM', durum: 'OPSIYON', sonuc: null, bodrumMaliyetiKurus: 190_000_000 },
      { sube: 'BODRUM', durum: 'BOSTA', sonuc: null, bodrumMaliyetiKurus: null }
    ])
    expect(o.altunizade).toEqual({ arac: 2, maliyetli: 1, toplamMaliyetKurus: 234_934_575, bostaMaliyetKurus: 234_934_575, karKurus: 5_946_612, karli: 1 })
    expect(o.bodrum).toEqual({ arac: 3, maliyetli: 2, toplamMaliyetKurus: 366_400_000, bostaMaliyetKurus: 176_400_000, karKurus: null, karli: 0 })

    const d = db()
    araclariAktar(d, [arac('B1', { sube: 'BODRUM', aracMaliyetiKurus: 176_400_000 })], null, null)
    const g = raporGorunumu(d, 'guncel', 'yok', '2026-12-15')
    expect(g.maliyet?.bodrum.toplamMaliyetKurus).toBe(176_400_000)
  })
})
