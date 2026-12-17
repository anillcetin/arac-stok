import { describe, expect, it } from 'vitest'
import { donemAdi, donemAyristir, hizala, hucreDegisimi, oncekiDonem, sayiDegisimi, yilOzetiHesapla, type RaporAnligi } from '../../src/domain/donem'
import { aylikRaporHesapla, type RaporAraci } from '../../src/domain/rapor'

const a = (p: Partial<RaporAraci>): RaporAraci => ({ sube: 'ALTUNIZADE', kanal: 'AB', durum: 'SATIS', modelGrubuSira: 0, danisman: 'SEVDA', ...p })
const anlik = (araclar: RaporAraci[], danismanlar = ['SEVDA'], modeller = ['A', 'B']): RaporAnligi => ({
  rapor: aylikRaporHesapla(araclar, danismanlar, modeller.length),
  modeller
})

describe('dönem yardımcıları', () => {
  it('dönem ayrıştırma, önceki ay ve ad', () => {
    expect(donemAyristir('2026-12')).toEqual({ yil: 2026, ay: 12 })
    expect(donemAyristir('2026-13')).toBeNull()
    expect(donemAyristir('guncel')).toBeNull()
    expect(oncekiDonem('2027-01')).toBe('2026-12')
    expect(oncekiDonem('2026-12')).toBe('2026-11')
    expect(donemAdi('2026-02')).toBe('2026 ŞUBAT')
  })

  it('değişim renkleri (§5)', () => {
    expect(sayiDegisimi(3, 2)).toBe('artti')
    expect(sayiDegisimi(1, 2)).toBe('azaldi')
    expect(sayiDegisimi(2, 2)).toBeNull()
    expect(sayiDegisimi(2, undefined)).toBeNull()
    expect(hucreDegisimi('1/0', '0/1')).toBe('degisti')
    expect(hucreDegisimi('1/0', '1/0')).toBeNull()
  })

  it('önceki raporu model ve danışman adına göre hizalar', () => {
    const simdi = anlik([], ['SEVDA', 'BURCU'], ['A', 'B'])
    const onceki = anlik([], ['Burcu'], ['B', 'A'])
    const h = hizala(simdi, onceki)
    expect([h.model(0), h.model(1)]).toEqual([1, 0])
    expect([h.danisman(0), h.danisman(1)]).toEqual([undefined, 0])
  })
})

describe('yıl özeti', () => {
  it('ayların satışlarını toplar, stok değerlerini toplamaz', () => {
    const kasim = anlik([a({}), a({ sube: 'BODRUM', danisman: 'İBRAHİM' }), a({ durum: 'OPSIYON' }), a({ durum: 'BOSTA', modelGrubuSira: 1 })])
    const aralik = anlik([a({ modelGrubuSira: 1 }), a({ durum: 'BOSTA' })])
    const y = yilOzetiHesapla(2026, [
      { ay: 11, kaynak: 'kapanis', anlik: kasim },
      { ay: 12, kaynak: 'guncel', anlik: aralik }
    ])
    expect(y.ayAdedi).toBe(2)
    expect(y.satis).toEqual({ altunizade: 2, bodrum: 1, toplam: 3 })
    expect(y.aylar[10]).toMatchObject({ kaynak: 'kapanis', satis: { toplam: 2 }, opsiyon: { toplam: 1 }, netStok: { toplam: 2 } })
    expect(y.aylar[11]).toMatchObject({ kaynak: 'guncel', satis: { toplam: 1 }, bosta: { toplam: 1 } })
    expect(y.aylar[0]).toMatchObject({ kaynak: null, satis: { toplam: 0 } })
    expect(y.modeller).toEqual([
      { ad: 'A', altunizade: 1, bodrum: 1, toplam: 2 },
      { ad: 'B', altunizade: 1, bodrum: 0, toplam: 1 }
    ])
    expect(y.danismanlar).toEqual([
      { ad: 'SEVDA', sube: 'ALTUNIZADE', fatura: 2 },
      { ad: 'İBRAHİM', sube: 'BODRUM', fatura: 1 }
    ])
  })
})

describe('yönetici özeti', async () => {
  const { yoneticiOzeti } = await import('../../src/domain/ozet')
  it('toplamları, farkı, öne çıkan model ve danışmanı yazar', () => {
    const simdi = anlik([a({}), a({}), a({ sube: 'BODRUM', danisman: 'İBRAHİM' }), a({ durum: 'OPSIYON' }), a({ durum: 'BOSTA', modelGrubuSira: 1 })])
    const once = anlik([a({})])
    expect(yoneticiOzeti(simdi, { ...once, etiket: 'Önceki gün' })).toEqual([
      'Toplam 3 fatura (Altunizade 2, Bodrum 1), 1 opsiyon ve 1 boşta araç var; net stok 2.',
      'Önceki gün kaydına göre fatura +2, opsiyon +1, net stok +2.',
      'En çok fatura A modelinde (3 araç, 1 opsiyon).',
      'En çok boşta bekleyen B (1 araç).',
      "Danışmanlarda öne çıkan: Altunizade'de SEVDA (2 fatura, 1 opsiyon); Bodrum'da İBRAHİM (1 fatura, 0 opsiyon)."
    ])
    expect(yoneticiOzeti(anlik([]), null)).toEqual(['Toplam 0 fatura (Altunizade 0, Bodrum 0), 0 opsiyon ve 0 boşta araç var; net stok 0.'])
  })
})

describe('Türkçe sayı okuma', async () => {
  const { sayiOku } = await import('../../src/domain/sayi')
  it('binlik nokta, ondalık virgül, simgeler', () => {
    expect(sayiOku('1.198.958')).toBe(1198958)
    expect(sayiOku('119.895,80')).toBe(119895.8)
    expect(sayiOku('1.234.567,89')).toBe(1234567.89)
    expect(sayiOku('6.014')).toBe(6014)
    expect(sayiOku('₺ 2.349.600')).toBe(2349600)
    expect(sayiOku('%1,5')).toBe(1.5)
    expect(sayiOku('0,2')).toBe(0.2)
    expect(sayiOku('1234.56')).toBe(1234.56)
    expect(sayiOku('1.5')).toBe(1.5)
    expect(sayiOku('-1.000')).toBe(-1000)
    expect(sayiOku('')).toBeNull()
    expect(Number.isNaN(sayiOku('abc'))).toBe(true)
  })
})
