import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { maliyetHesapla, yuvarla, type MaliyetSonucu } from '../../src/domain/maliyet'

/**
 * ALTIN TEST (maliyet): Sade_OTV_Renkli.xlsx hesap sayfası 245 senaryoyla (dosyadaki örnek, rastgele araçlar,
 * ÖTV dilim sınırları ±1 kuruş, hatalı girdiler) LibreOffice'te yeniden hesaplatıldı; sonuçlar maliyet-excel.json'da.
 * Uygulamanın hesabı her hücrede kuruşu kuruşuna aynı olmalı. Veriler uydurma, müşteri bilgisi yok.
 */
interface Kayit {
  girdi: { alis: number; katilim: number; at: number; kasko: number; mtv: number; ekp: number; bandrol: number }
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
      const r = maliyetHesapla({
        alisKurus: kurus(g.alis),
        katilimKurus: kurus(g.katilim),
        anahtarTeslimKurus: kurus(g.at),
        kaskoKurus: kurus(g.kasko),
        mtvKurus: kurus(g.mtv),
        ekpKurus: kurus(g.ekp),
        bandrolKurus: kurus(g.bandrol),
        otvOraniElle: null
      })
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

  it('dosyadaki örnek araç', () => {
    const r = maliyetHesapla({
      alisKurus: 119_895_800, katilimKurus: 11_989_580, anahtarTeslimKurus: 234_960_000, kaskoKurus: 330_820_000,
      mtvKurus: null, ekpKurus: null, bandrolKurus: null, otvOraniElle: null
    })
    expect(r.varsayilanKullanildi).toEqual(['MTV', 'EKP', 'Bandrol'])
    expect(r).toMatchObject({ satisOtvOrani: 0.8, satisOtv: 86_334_393, normalKar: 11_770, tumPrimlerDahilKar: 5_946_612, toplamMaliyet: 234_934_575 })
  })

  it('eksik girdi ve elle ÖTV oranı', () => {
    const bos = { alisKurus: null, katilimKurus: null, anahtarTeslimKurus: null, kaskoKurus: null, mtvKurus: null, ekpKurus: null, bandrolKurus: null, otvOraniElle: null }
    expect(maliyetHesapla(bos).eksik).toEqual(['Alış fiyatı', 'Anahtar teslim fiyatı', 'Kasko değeri'])
    // Ticari araç: %4 elle, barem denetimi yok
    const r = maliyetHesapla({ ...bos, alisKurus: 80_000_000, anahtarTeslimKurus: 110_000_000, kaskoKurus: 120_000_000, otvOraniElle: 4 })
    expect(r.satisOtvOrani).toBe(0.04)
    expect(r.alisOtvOrani).toBe(0.04)
    expect(r.uyarilar).toEqual([])
    expect(r.satisOtv).toBe(10_000_000) // asgari ÖTV tutarı
  })

  it('Excel ROUND gibi yuvarlar', () => {
    expect(yuvarla(0.5)).toBe(1)
    expect(yuvarla(-0.5)).toBe(-1)
    expect(yuvarla(1.005 * 100)).toBe(101)
    expect(yuvarla(2.675 * 100)).toBe(268)
  })
})
