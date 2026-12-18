import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { excelOku } from '../../src/main/excel/okuyucu'
import { bodrumSayfasiniAyristir } from '../../src/domain/bodrumStok'
import { aylikRaporHesapla } from '../../src/domain/rapor'

/**
 * ALTIN TEST (Bodrum): 2-YENİ BODRUM STOK.xlsm, ARALIK-2026 sayfası (16.12.2026 kopyası).
 * Beklenen sayılar Excel'deki BodrumOtomatikAktar makrosunun kurallarıyla, dosyadan bağımsız olarak hesaplandı.
 * Dosya müşteri bilgisi içerdiği için repoya konmaz:  STOK_BODRUM="C:\\...\\2-YENİ BODRUM STOK.xlsm" npm test
 */
const dosya = process.env['STOK_BODRUM']
const calistir = !!dosya && existsSync(dosya)

// model sırası → [satış, opsiyon, boşta] (hepsi AB)
const BEKLENEN: Record<number, [number, number, number]> = {
  0: [0, 0, 3],
  1: [0, 1, 2],
  2: [10, 3, 13],
  3: [6, 3, 1],
  5: [0, 2, 2],
  7: [1, 2, 0],
  8: [0, 0, 1],
  9: [0, 1, 0]
}

describe.skipIf(!calistir)('Altın test: Bodrum Aralık 2026', () => {
  it('makroyla aynı sayılar', { timeout: 120_000 }, async () => {
    const okuma = await excelOku(dosya!, undefined, undefined, 'bodrum')
    if (!okuma.ok) throw new Error(okuma.mesaj)
    expect(okuma.sayfa).toBe('ARALIK-2026')

    const s = bodrumSayfasiniAyristir(okuma.izgara)
    expect(s.atlananlar).toEqual([])
    expect(s.araclar).toHaveLength(51)
    expect(s.araclar.every((a) => a.kanal === 'AB')).toBe(true)
    // "ARAÇ MAALİYETİ" (T) okunur; "ÖTV" başlıklı sütun açıklama olarak nota düşer
    expect(s.araclar.find((a) => a.satir === 22)?.aracMaliyetiKurus).toBe(176_400_000)
    expect(s.araclar.find((a) => a.satir === 31)?.notlar).toContain('Açıklama: 60.000 / 13.12.2026')
    expect(s.araclar.filter((a) => a.aracMaliyetiKurus !== null)).toHaveLength(33) // dosyada 18 aracın maliyeti boş

    const r = aylikRaporHesapla(s.araclar.map((a) => ({ ...a, danisman: a.danismanAdi })), [], 11)
    for (let m = 0; m < 11; m++) {
      const [satis, opsiyon, bosta] = BEKLENEN[m] ?? [0, 0, 0]
      expect([r.ab.satirlar[m]!.bodrumSatis, r.ab.satirlar[m]!.bodrumOpsiyon, r.bostaAb.satirlar[m]!.bodrum], `model ${m}`).toEqual([
        satis,
        opsiyon,
        bosta
      ])
    }
    expect(r.genelStok.toplamSatis.bodrum).toBe(17)
    expect(r.genelStok.toplamOpsiyon.bodrum).toBe(12)
    expect(r.genelStok.toplamBosta.bodrum).toBe(22)
    expect(r.bodrumDanismanlari).toEqual([
      { ad: 'İBRAHİM', fatura: 15, opsiyon: 6, toplam: 21 },
      { ad: 'ŞEYDA', fatura: 2, opsiyon: 4, toplam: 6 },
      { ad: 'SEVDA', fatura: 0, opsiyon: 1, toplam: 1 },
      { ad: 'BURCU', fatura: 0, opsiyon: 1, toplam: 1 }
    ])
  })
})
