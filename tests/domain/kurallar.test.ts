import { describe, expect, it } from 'vitest'
import { modelGrubuBul } from '../../src/domain/modelGrubu'
import { adAnahtari, baslikAnahtari, modelAnahtari } from '../../src/domain/metin'
import {
  enYeniStokSayfasi,
  renktenDurum,
  stokSayfasiDonemi,
  stokSayfasiniAyristir,
  AyristirmaHatasi,
  type Izgara
} from '../../src/domain/excelStok'
import { aylikRaporHesapla, genelOzetHesapla, type RaporAraci } from '../../src/domain/rapor'

describe('metin', () => {
  it('başlıkları Türkçe harf ve boşluktan bağımsız eşler', () => {
    expect(baslikAnahtari('Ab-Portal')).toBe('ABPORTAL')
    expect(baslikAnahtari('Şasİ No')).toBe('SASINO')
    expect(baslikAnahtari('Satıcı')).toBe('SATICI')
    expect(baslikAnahtari('Ödeme  Türü')).toBe('ODEMETURU')
    expect(baslikAnahtari('SSI+BK+RİSTURN MARJI')).toBe('SSIBKRISTURNMARJI')
  })
  it('model anahtarı Türkçe büyük harf kullanmaz', () => {
    expect(modelAnahtari('X82B Primastar Combi')).toBe('X82B PRIMASTAR COMBI')
    expect(modelAnahtari('J12 MY26.5 QASHQAI  MHEV AT SKYPACK 2WD​ DT')).toBe('J12 MY26.5 QASHQAI MHEV AT SKYPACK 2WD DT')
  })
  it('kişi adı anahtarı Türkçe büyük harf kullanır', () => {
    expect(adAnahtari(' ibrahim ')).toBe('İBRAHİM')
    expect(adAnahtari('Şeyda')).toBe('ŞEYDA')
  })
})

describe('model grubu (§3)', () => {
  const ornekler: [string, number][] = [
    ['JUKE MC MY26.5 TEKNA PLUS  DCT DT', 0],
    ['F16B JUKE MC MY26 PLATINUM DCT (DUAL TONE)', 1],
    ['JUKE MC MY26.5 ENIGMA DCT', -1],
    ['J12 MY26,5 QASHQAI  MHEV AT DESIGNPACK 2WD​', 2],
    ['J12 MY26.5 QASHQAI  MHEV AT SKYPACK 2WD​ DT-DESTEK', 3],
    ['J12 MY25.5 QASHQAI 1.3 DIG-T MHEV AT PLATINUM 2WD (2Tone)', 4],
    ['J12 MY26.5 QASHQAI  MHEV AT PLATINUM PREMIUM 2WD​ DT', 5],
    ['J12 MY26 QASHQAI MHEV AT N-DESIGN 2WD DT', 6],
    ['J12 MY26,5 QASHQAI  e-POWER PLATINUM PREMIUM  DT', 7],
    ['MY25 T33 X-TRAIL 1.5 VC-T MHEV AT PLATINUM PREMIUM 2WD', 8],
    ['XFK TOWNSTAR 1.3 DIG-T 130PS 6MT VAN L2 VISIA ÇFTKAPI 1025', 9],
    ['X82B Primastar Combi 2.0 Blue dCi 170ps 9AT L2 Tekna', 10],
    ['J12 QASHQAI DESIGN PACK', -1],
    ['NAVARA 4X2 TEKNA', -1],
    ['', -1]
  ]
  it.each(ornekler)('%s → %i', (metin, beklenen) => {
    expect(modelGrubuBul(metin)).toBe(beklenen)
  })
})

describe('renk → durum (§1)', () => {
  it('iki şube için aynı toleransla eşler', () => {
    expect(renktenDurum('FF0000')).toBe('SATIS')
    expect(renktenDurum('c00000')).toBe('SATIS')
    expect(renktenDurum('FFFF00')).toBe('OPSIYON')
    expect(renktenDurum('00B050')).toBe('BOSTA')
    expect(renktenDurum('92D050')).toBe('BOSTA')
    expect(renktenDurum('FFC000')).toBeNull()
    expect(renktenDurum(undefined)).toBeNull()
  })
})

describe('stok sayfası dönemi', () => {
  it('sayfa adından dönemi çıkarır, sondaki boşluğa takılmaz', () => {
    expect(stokSayfasiDonemi('2026 ARALIK STOK')).toEqual({ yil: 2026, ay: 12 })
    expect(stokSayfasiDonemi('2025 MART STOK ')).toEqual({ yil: 2025, ay: 3 })
    expect(stokSayfasiDonemi('2026 ŞUBAT STOK')).toEqual({ yil: 2026, ay: 2 })
    expect(stokSayfasiDonemi('2026 ARALIK FİLO')).toBeNull()
    expect(enYeniStokSayfasi(['2025 ARALIK STOK', '2026 OCAK STOK', '2026 KASIM FİLO', 'DANIŞMAN LİSTESİ'])).toBe('2026 OCAK STOK')
  })
})

/** Küçük bir sahte stok sayfası: başlıklar, 1. bölüm, panel, 2. bölüm, STOK BİTİŞİ. */
function ornekIzgara(): Izgara {
  const bas = (ad: string) => ({ v: ad })
  return {
    1: {
      1: bas('Ödeme  Türü'), 2: bas('Tahsİs'), 4: bas('Ab-Portal'), 5: bas('Düşüm Ayı'), 6: bas('Fatura Tarİhİ'),
      7: bas('Fatura Tutari'), 8: bas('Yılı'), 9: bas('Araç Modeli'), 10: bas('Şasİ No'), 11: bas('Araç Rengİ'),
      12: bas('Ötv Orani'), 13: bas('Hemen Tescİl'), 14: bas('Kampanyalı'), 15: bas('Kredili'),
      24: bas('Müşteri Adı'), 25: bas('Satıcı'), 26: bas('Lokasyon'),
      27: bas('Kampanya Katilimi'), 28: bas('Aralık Performans'), 29: bas('Toplam Prİm')
    },
    2: { 30: { v: 'KASKO DEĞERİ' } },
    3: {
      1: { v: 'STF ÖRNEK' }, 2: { v: 'DEVİR' }, 4: { v: 'AB' }, 7: { v: 934439.5 }, 8: { v: 2026 },
      9: { v: 'JUKE MC MY26.5 TEKNA PLUS  DCT', renk: '00B050' }, 10: { v: 'SJNTEST0000000001' },
      11: { v: 'BULUT GRİ' }, 12: { v: 0.8, formul: true }, 13: { v: 1720 }, 14: { v: 1755 }, 15: { v: 1830, formul: true },
      27: { v: 23556 }, 28: { v: 0 }, 29: { v: 23556, formul: true }, 30: { v: 2351600 }
    },
    4: { 9: { v: 'J12 MY26.5 QASHQAI MHEV AT SKYPACK 2WD', renk: 'FF0000' }, 4: { v: 'portal ' }, 10: { v: 'SJN0000000000002' }, 25: { v: 'Sevda' }, 24: { v: 'ÖRNEK MÜŞTERİ A.Ş.' }, 12: { v: 0.15 } },
    5: { 9: { v: 'NAVARA 4X2', renk: 'FFFF00' }, 4: { v: 'AB' }, 10: { v: 'SJN0000000000003' } },
    6: { 9: { v: 'X-TRAIL', renk: 'FFC000' }, 4: { v: 'AB' }, 10: { v: 'SJN0000000000004' } },
    7: { 1: { v: 'AYLIK STOK YÖNETİM PANELİ' } },
    8: { 9: { v: 'TOWNSTAR VAN', renk: 'FFFF00' }, 4: { v: 'AB' }, 10: { v: 'sjn0000000000002' }, 6: { v: '2026-11-30T00:00:00.000Z', tarih: true } },
    9: { 9: { v: 'PRIMASTAR COMBI', renk: '92D050' }, 4: { v: 'AB' }, 10: { v: 'SJN0000000000005' }, 6: { v: '2026-11-30T00:00:00.000Z', tarih: true } },
    10: { 1: { v: 'STOK BİTİŞİ' } },
    11: { 9: { v: 'X-TRAIL STOK DIŞI', renk: '00B050' }, 4: { v: 'AB' }, 10: { v: 'SJN0000000000006' } }
  }
}

describe('stok sayfası ayrıştırma (§4, §7)', () => {
  it('araçları okur, hatalıları nedenleriyle atlar', () => {
    const s = stokSayfasiniAyristir(ornekIzgara())
    expect(s.stokBitisSatiri).toBe(10)
    expect(s.araclar.map((a) => a.satir)).toEqual([3, 4, 9])
    expect(s.atlananlar).toEqual([
      expect.objectContaining({ satir: 5, neden: 'Model eşleşmedi' }),
      expect.objectContaining({ satir: 6, neden: 'Renk eşleşmedi' }),
      expect.objectContaining({ satir: 8, neden: 'Tekrar eden şasi (satır 4)' })
    ])
    expect(s.primKalemleri).toEqual(['Kampanya Katilimi', 'Aralık Performans'])

    const [a, b, c] = s.araclar
    expect(a).toMatchObject({
      bolum: 1, kanal: 'AB', durum: 'BOSTA', modelGrubuSira: 0, sasi: 'SJNTEST0000000001', modelYili: 2026,
      faturaTutariKurus: 93443950, fiyat1: 1720, fiyat2: 1755, fiyat3: 1830, otvOraniElle: null,
      kaskoDegeriKurus: 235160000, primler: [{ kalem: 'Kampanya Katilimi', tutarKurus: 2355600 }]
    })
    expect(b).toMatchObject({ kanal: 'PORTAL', durum: 'SATIS', danismanAdi: 'Sevda', otvOraniElle: 0.15, musteriAdi: 'ÖRNEK MÜŞTERİ A.Ş.' })
    expect(c).toMatchObject({ bolum: 2, durum: 'BOSTA', modelGrubuSira: 10, faturaTarihi: '2026-11-30' })
  })

  it('zorunlu başlık ya da STOK BİTİŞİ yoksa anlaşılır hata verir', () => {
    const iz = ornekIzgara()
    delete iz[1]![10]
    expect(() => stokSayfasiniAyristir(iz)).toThrow(/Şasi No/)
    const iz2 = ornekIzgara()
    iz2[12] = { 1: { v: 'Stok Bitişi' } }
    expect(() => stokSayfasiniAyristir(iz2)).toThrow(AyristirmaHatasi)
  })
})

describe('aylık rapor (§5)', () => {
  const D = ['SÜLEYMAN', 'SEVDA']
  const a = (sube: RaporAraci['sube'], kanal: RaporAraci['kanal'], durum: RaporAraci['durum'], m: number, danisman: string | null = null): RaporAraci =>
    ({ sube, kanal, durum, modelGrubuSira: m, danisman })

  const araclar = [
    a('ALTUNIZADE', 'AB', 'SATIS', 0, 'Süleyman'),
    a('ALTUNIZADE', 'AB', 'OPSIYON', 0, 'sevda'),
    a('ALTUNIZADE', 'PORTAL', 'SATIS', 1, 'SEVDA'),
    a('ALTUNIZADE', 'AB', 'OPSIYON', 1, 'ENGİN'),
    a('ALTUNIZADE', 'AB', 'BOSTA', 1),
    a('ALTUNIZADE', 'PORTAL', 'BOSTA', 0),
    a('BODRUM', 'AB', 'SATIS', 0, 'İBRAHİM'),
    a('BODRUM', 'AB', 'OPSIYON', 1, 'ŞEYDA'),
    a('BODRUM', 'AB', 'BOSTA', 1),
    a('ALTUNIZADE', 'AB', 'SATIS', -1, 'SEVDA')
  ]
  const r = aylikRaporHesapla(araclar, D, 2)

  it('genel = AB + portal; danışman sütunları yalnızca Altunizade', () => {
    expect(r.genel.satirlar[0]).toEqual({
      danisman: [{ fatura: 1, opsiyon: 0 }, { fatura: 0, opsiyon: 1 }],
      altunizadeSatis: 1, bodrumSatis: 1, altunizadeOpsiyon: 1, bodrumOpsiyon: 0, toplam: 3
    })
    expect(r.genel.satirlar[1]).toMatchObject({ altunizadeSatis: 1, altunizadeOpsiyon: 1, bodrumOpsiyon: 1, toplam: 3 })
    expect(r.portal.toplam).toMatchObject({ altunizadeSatis: 1, toplam: 1, danisman: [{ fatura: 0, opsiyon: 0 }, { fatura: 1, opsiyon: 0 }] })
    expect(r.genel.toplam.toplam).toBe(6)
    expect(r.danismaniEslesmeyen).toBe(1)
  })

  it('boşta tabloları ve genel stok özeti', () => {
    expect(r.bostaAb.satirlar[1]).toEqual({ altunizade: 1, bodrum: 1, toplam: 2 })
    expect(r.bostaPortal.toplam).toEqual({ altunizade: 1, bodrum: 0, toplam: 1 })
    expect(r.genelStok.toplamSatis).toEqual({ altunizade: 2, bodrum: 1, toplam: 3 })
    expect(r.genelStok.netStok).toEqual({ altunizade: 4, bodrum: 2, toplam: 6 })
  })

  it('genel özet iki şubeyi birlikte sayar', () => {
    const o = genelOzetHesapla(araclar, ['A', 'B'])
    expect(o.toplamArac).toBe(10)
    expect(o.durum.SATIS).toEqual({ altunizade: 3, bodrum: 1, toplam: 4 })
    expect(o.modelEslesmeyen).toBe(1)
    expect(o.danismanlar[0]).toEqual({ ad: 'sevda', sube: 'ALTUNIZADE', fatura: 2, opsiyon: 1, toplam: 3 })
  })
})
