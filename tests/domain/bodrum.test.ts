import { describe, expect, it } from 'vitest'
import { bodrumAySayfalari, bodrumSayfasiDonemi, bodrumSayfasiniAyristir } from '../../src/domain/bodrumStok'
import { AyristirmaHatasi, type Hucre, type Izgara } from '../../src/domain/excelStok'

const BASLIK: Record<number, string> = {
  1: 'ÖDEME TİPİ', 2: 'ANİMASYON', 3: 'SATIŞ AYI', 4: 'TAHSİS', 5: 'FATURA TARİHİ', 6: 'FATURA TUTARI', 7: 'YILI',
  8: 'ARAÇ MODELİ', 9: 'ŞASİ NO', 10: 'ARAÇ RENGİ', 13: 'ÖDEME YADA TARİHİ', 14: 'MÜŞTERİ ADI', 15: 'PORTAL',
  16: 'DANIŞMAN ADI', 17: 'ÖTV', 19: 'LOKASYON', 21: 'KAMPANYA KATILIMI', 23: 'EK KATILIM', 30: 'TOPLAM PRİM'
}
const baslik = (ek: Record<number, string> = {}): Record<number, Hucre> =>
  Object.fromEntries(Object.entries({ ...BASLIK, ...ek }).map(([c, v]) => [c, { v }]))

function satir(model: string | null, sasi: string | null, renk: string | undefined, ek: Record<number, Hucre['v']> = {}) {
  const s: Record<number, Hucre> = { 15: { v: 'AB' } }
  if (model !== null) s[8] = { v: model, ...(renk ? { renk } : {}) }
  if (sasi !== null) s[9] = { v: sasi }
  for (const [c, v] of Object.entries(ek)) s[Number(c)] = { v }
  return s
}

function ornek(): Izgara {
  return {
    1: baslik(),
    2: { 1: { v: 'JUKE' } },
    3: satir('F16B JUKE MC MY26 TEKNA PLUS', 'sjnf1', 'FF0000', { 16: 'İbrahim', 10: 'SİYAH', 6: 924605, 21: 15000 }),
    4: { 1: { v: 'DÜŞÜM ARAÇLARI' } },
    5: baslik({ 15: 'AB', 16: 'DANIŞMAN', 22: '315 BİN PERFORMANS' }),
    6: satir('J12 QASHQAI DESIGNPACK', 'SJNJ2', 'FFFF00', { 16: '' }),
    7: satir('J12 QASHQAI SKYPACK', 'SJNJ3', '00B050', { 16: 'SATILAMAZ', 22: 15000 }),
    8: satir('NAVARA', 'X4', '00B050'),
    9: satir('J12 QASHQAI SKYPACK', null, '00B050'),
    10: satir('J12 QASHQAI SKYPACK', 'SJNJ3', '00B050'),
    11: { ...satir('XFK TOWNSTAR', 'VN5', 'C00000'), 15: { v: 'portal ' } },
    12: satir('XFK TOWNSTAR', 'VN6', 'FFC000'),
    13: { 1: { v: 'STOK BİTİŞİ' } },
    14: satir('XFK TOWNSTAR', 'SONRA', 'FF0000')
  }
}

describe('Bodrum sayfası', () => {
  it('makro kurallarıyla okur, hatalı satırları atlar', () => {
    const s = bodrumSayfasiniAyristir(ornek())
    expect(s.stokBitisSatiri).toBe(13)
    expect(s.araclar.map((a) => [a.satir, a.sasi, a.durum, a.kanal, a.modelGrubuSira, a.danismanAdi])).toEqual([
      [3, 'SJNF1', 'SATIS', 'AB', 0, 'İbrahim'],
      [6, 'SJNJ2', 'OPSIYON', 'AB', 2, null],
      [7, 'SJNJ3', 'BOSTA', 'AB', 3, null],
      [11, 'VN5', 'SATIS', 'PORTAL', 9, null]
    ])
    expect(s.araclar.every((a) => a.sube === 'BODRUM' && a.bolum === 1)).toBe(true)
    expect(s.atlananlar.map((a) => [a.satir, a.neden])).toEqual([
      [8, 'Model eşleşmedi'],
      [9, 'Şasi boş'],
      [10, 'Tekrar eden şasi (satır 7)'],
      [12, 'Renk eşleşmedi']
    ])
  })

  it('başlıkları birleştirir; prim, renk, fatura ve notları taşır', () => {
    const s = bodrumSayfasiniAyristir(ornek())
    const [a1, , a3] = s.araclar
    expect(a1!.renk).toBe('SİYAH')
    expect(a1!.faturaTutariKurus).toBe(92460500)
    expect(a1!.primler).toEqual([{ kalem: 'KAMPANYA KATILIMI', tutarKurus: 1500000 }])
    expect(s.primKalemleri).toEqual(['KAMPANYA KATILIMI', '315 BİN PERFORMANS', 'EK KATILIM'])
    expect(a3!.primler).toEqual([{ kalem: '315 BİN PERFORMANS', tutarKurus: 1500000 }])
    expect(a3!.notlar).toBe('Danışman sütunu: SATILAMAZ')
  })

  it('düzen farklıysa ya da STOK BİTİŞİ yoksa anlaşılır hata verir', () => {
    const iz = ornek()
    iz[1] = baslik({ 8: 'MODEL' })
    expect(() => bodrumSayfasiniAyristir(iz)).toThrow(AyristirmaHatasi)
    const iz2 = ornek()
    delete iz2[13]
    expect(() => bodrumSayfasiniAyristir(iz2)).toThrow(/STOK BİTİŞİ/)
  })

  it('ay sayfalarını tanır ve en yeniden sıralar', () => {
    expect(bodrumSayfasiDonemi('ARALIK-2026')).toEqual({ yil: 2026, ay: 12 })
    expect(bodrumSayfasiDonemi('ARALIK STOK-2023')).toEqual({ yil: 2023, ay: 12 })
    expect(bodrumSayfasiDonemi('EYLÜL STOK -2022')).toEqual({ yil: 2022, ay: 9 })
    expect(bodrumSayfasiDonemi('MAR-2025')).toEqual({ yil: 2025, ay: 3 })
    expect(bodrumSayfasiDonemi('ARALIK STOK')).toBeNull()
    expect(bodrumAySayfalari(['KASIM-2026', 'ARALIK STOK', 'ARALIK-2026', 'OCAK-2024'])).toEqual([
      'ARALIK-2026',
      'KASIM-2026',
      'OCAK-2024'
    ])
  })
})
