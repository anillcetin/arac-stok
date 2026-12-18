import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  katilimSiniriDurumu,
  katilimToplami,
  maliyetHesapla,
  VARSAYILAN_MALIYET_AYARLARI,
  yuvarla,
  type MaliyetGirdisi,
  type MaliyetSonucu
} from '../../src/domain/maliyet'

/**
 * ALTIN TEST (maliyet): Sade_OTV_Renkli.xlsx hesap sayfası 245 senaryoyla (dosyadaki örnek, rastgele araçlar,
 * ÖTV dilim sınırları ±1 kuruş, hatalı girdiler, araç bazında farklı prim oranları) LibreOffice'te yeniden hesaplatıldı;
 * sonuçlar maliyet-excel.json'da (üretim: maliyet-uret/). B10 müşavirlik, asgari ÖTV yok (18.12.2026 kararı).
 * Uygulamanın hesabı her hücrede kuruşu kuruşuna aynı olmalı. Veriler uydurma, müşteri bilgisi yok.
 */
interface Kayit {
  girdi: {
    alis: number; katilim: number; at: number; kasko: number; mtv: number; ekp: number; musavirlik: number
    perakende: number; bayi: number; risturn: number
  }
  excel: Record<string, number | string | null>
}
const kayitlar = JSON.parse(readFileSync(join(import.meta.dirname, 'maliyet-excel.json'), 'utf8')) as Kayit[]
const kurus = (tl: number) => yuvarla(tl * 100)
const TUTAR: [string, keyof MaliyetSonucu][] = [
  ['E4', 'netAlis'], ['E5', 'sinirdanKalan'], ['E6', 'asgariMatrah'], ['E7', 'toplamMasraf'], ['E8', 'faturaBedeli'],
  ['E9', 'kdvMatrahi'], ['E11', 'geriMatrah'], ['E12', 'nihaiMatrah'], ['E14', 'satisOtv'], ['E15', 'netSatis'],
  ['E16', 'normalKar'], ['E17', 'risturnHaricKar'], ['E18', 'tumPrimlerDahilKar'], ['E20', 'toplamMaliyet']
]

describe('Altın test: maliyet hesabı Excel ile aynı', () => {
  it(`${kayitlar.length} senaryo, 16 hücre`, () => {
    expect(kayitlar.length).toBeGreaterThan(200)
    let gecersiz = 0
    for (const [i, k] of kayitlar.entries()) {
      const g = k.girdi
      const r = maliyetHesapla(
        {
          alisKurus: kurus(g.alis),
          katilimKurus: kurus(g.katilim),
          anahtarTeslimKurus: kurus(g.at),
          kaskoKurus: kurus(g.kasko),
          mtvKurus: kurus(g.mtv),
          musavirlikKurus: kurus(g.musavirlik),
          perakendePrimiYuzde: g.perakende * 100,
          bayiKalitePrimiYuzde: g.bayi * 100,
          risturnYuzde: g.risturn * 100,
          otvOraniElle: null
        },
        { ...VARSAYILAN_MALIYET_AYARLARI, ekpKurus: kurus(g.ekp) }
      )
      for (const [h, alan] of TUTAR) {
        const e = k.excel[h]
        const beklenen = e === null || e === '' ? null : kurus(Number(e))
        expect(r[alan], `senaryo ${i} ${h}`).toBe(beklenen)
      }
      expect(r.satisOtvOrani, `senaryo ${i} E10`).toBeCloseTo(Number(k.excel['E10']), 10)
      expect(r.alisOtvOrani, `senaryo ${i} E19`).toBeCloseTo(Number(k.excel['E19']), 10)
      if (r.satisOtv === null) {
        gecersiz++
        expect(r.uyarilar.length, `senaryo ${i} uyarı`).toBeGreaterThan(0)
      }
    }
    // Hatalı girdi ve dilim sınırı senaryoları gerçekten denendi
    expect(gecersiz).toBeGreaterThan(10)
  })

  const ornek: MaliyetGirdisi = {
    alisKurus: 119_895_800, katilimKurus: 11_989_580, anahtarTeslimKurus: 234_960_000, kaskoKurus: 330_820_000,
    mtvKurus: 601_400, musavirlikKurus: 515_000, perakendePrimiYuzde: 3, bayiKalitePrimiYuzde: 1, risturnYuzde: 1.5,
    otvOraniElle: null
  }

  it('dosyadaki örnek araç', () => {
    expect(maliyetHesapla(ornek)).toMatchObject({
      satisOtvOrani: 0.8, satisOtv: 86_334_393, normalKar: 11_770, tumPrimlerDahilKar: 5_946_612, toplamMaliyet: 234_934_575
    })
  })

  it('MTV, müşavirlik ve oranlar boşsa hesap yapılmaz', () => {
    const bos: MaliyetGirdisi = {
      alisKurus: null, katilimKurus: null, anahtarTeslimKurus: null, kaskoKurus: null, mtvKurus: null, musavirlikKurus: null,
      perakendePrimiYuzde: null, bayiKalitePrimiYuzde: null, risturnYuzde: null, otvOraniElle: null
    }
    expect(maliyetHesapla(bos).eksik).toEqual([
      'Fatura tutarı (Nissan alış)', 'Anahtar teslim fiyatı', 'Kasko değeri', 'MTV', 'Müşavirlik',
      'Perakende primi oranı', 'Bayi kalite primi oranı', 'Risturn oranı'
    ])
    const r = maliyetHesapla({ ...ornek, mtvKurus: null })
    expect(r.eksik).toEqual(['MTV'])
    expect(r.toplamMaliyet).toBeNull()
    // 0 TL girilmiş masraf "boş" değildir
    expect(maliyetHesapla({ ...ornek, musavirlikKurus: 0 }).eksik).toEqual([])
  })

  it('elle ÖTV oranı (ticari araç), asgari ÖTV yok', () => {
    const r = maliyetHesapla({ ...ornek, alisKurus: 80_000_000, katilimKurus: 0, anahtarTeslimKurus: 110_000_000, kaskoKurus: 120_000_000, otvOraniElle: 4 })
    expect(r.satisOtvOrani).toBe(0.04)
    expect(r.alisOtvOrani).toBe(0.04)
    expect(r.uyarilar).toEqual([])
    expect(r.satisOtv).toBeLessThan(10_000_000) // eski 100.000 TL alt sınırı kalktı
    expect(r.satisOtv).toBe(yuvarla(r.nihaiMatrah! * 0.04))
  })

  it('katılım = kalemler + PO tutarı (Excel AN sütunu)', () => {
    expect(katilimToplami([{ tutarKurus: 1_743_600 }, { tutarKurus: 500_000 }], 250_000)).toBe(2_493_600)
    expect(katilimToplami([], null)).toBe(0)
  })

  it('%10 sınırı mesajı', () => {
    const alt = katilimSiniriDurumu(100_000_000, 7_400_000)!
    expect(alt).toMatchObject({ tur: 'altinda', farkKurus: 2_600_000 })
    expect(alt.metin).toBe('Katılım 74.000,00 TL, alış fiyatının %7,4 oranında. %10 sınırına 26.000,00 TL kaldı.')
    expect(katilimSiniriDurumu(100_000_000, 10_000_000)!.metin).toBe(
      'Katılım 100.000,00 TL, alış fiyatının %10 oranında. %10 sınırına ulaştı.'
    )
    const ust = katilimSiniriDurumu(100_000_000, 10_820_000)!
    expect(ust).toMatchObject({ tur: 'asti', farkKurus: 820_000, sinirKurus: 10_000_000 })
    expect(ust.metin).toBe(
      'Katılım 108.200,00 TL, alış fiyatının %10,82 oranında. %10 sınırını 8.200,00 TL aştı. Matrah hesabında katılımın yalnızca 100.000,00 TL kadarı dikkate alınır.'
    )
    expect(katilimSiniriDurumu(null, 5)).toBeNull()
  })

  it('Excel ROUND gibi yuvarlar', () => {
    expect(yuvarla(0.5)).toBe(1)
    expect(yuvarla(-0.5)).toBe(-1)
    expect(yuvarla(1.005 * 100)).toBe(101)
    expect(yuvarla(2.675 * 100)).toBe(268)
  })
})
