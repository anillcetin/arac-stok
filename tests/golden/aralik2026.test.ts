import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { excelOku } from '../../src/main/excel/okuyucu'
import { stokSayfasiniAyristir } from '../../src/domain/excelStok'
import { stokPaneliHesapla, VARSAYILAN_PANEL_AYARLARI } from '../../src/domain/panel'
import { aylikRaporHesapla } from '../../src/domain/rapor'

/**
 * ALTIN TEST: 1-ALTUNİZADE_STOK.xlsm (Aralık 2026) dosyasından okunan araçlarla hesaplanan rapor,
 * Excel'in "AYLIK MODEL RAPORU" sayfasındaki rakamlarla (Altunizade tarafı) birebir aynı olmalı.
 *
 * Dosya müşteri bilgisi içerdiği için repoya konmaz. Çalıştırmak için:
 *   STOK_XLSM="C:\\...\\1-ALTUNİZADE_STOK.xlsm" STOK_SIFRE=**** npm test
 */
const dosya = process.env['STOK_XLSM']
const sifre = process.env['STOK_SIFRE']
const calistir = !!dosya && existsSync(dosya)

// Excel raporundaki değerler (GENEL tablo, Altunizade sütunları; danışman hücreleri fatura/opsiyon)
const DANISMANLAR = ['SÜLEYMAN', 'BURCU', 'ZEKİYE', 'SEVDA', 'ENGİN', 'İBRAHİM', 'ŞEYDA']
const GENEL: [string, string, number, number][] = [
  // danışmanlar (7 hücre), Altunizade satış, Altunizade opsiyon
  ['0/1 0/0 0/0 1/0 0/0 0/0 0/0', 'JUKE TEKNA PLUS', 1, 1],
  ['1/0 1/0 0/0 0/0 0/0 0/0 0/0', 'JUKE PLATINUM', 2, 0],
  ['2/3 1/5 4/9 6/15 0/3 0/0 0/0', 'QASHQAI DESIGNPACK', 13, 35],
  ['2/1 3/1 4/4 6/2 0/0 5/1 0/2', 'QASHQAI SKYPACK', 20, 11],
  ['0/0 0/0 0/1 1/0 0/0 0/0 0/0', 'QASHQAI PLATINUM', 1, 1],
  ['1/1 0/0 1/1 0/0 0/0 0/0 0/0', 'QASHQAI PLATINUM PREMIUM', 2, 2],
  ['1/0 1/0 0/0 0/0 0/0 0/0 0/0', 'QASHQAI N-DESIGN', 2, 0],
  ['0/0 1/0 0/0 1/0 0/0 0/0 0/1', 'QASHQAI e-POWER', 2, 1],
  ['0/1 0/0 0/0 1/0 0/0 0/0 0/0', 'X-TRAIL', 1, 1],
  ['0/1 0/0 0/0 0/0 0/0 0/0 0/0', 'TOWNSTAR', 0, 1],
  ['1/1 0/0 0/0 0/0 0/0 0/0 0/0', 'PRIMASTAR', 1, 1]
]
const AB_SATIS_OPSIYON = [[1, 1], [2, 0], [13, 35], [20, 11], [1, 1], [2, 2], [2, 0], [2, 1], [0, 0], [0, 1], [1, 1]]
const BOSTA_AB = [3, 2, 46, 15, 0, 5, 0, 4, 0, 1, 0]
const BOSTA_PORTAL = [31, 0, 18, 4, 0, 1, 0, 0, 0, 0, 1]

describe.skipIf(!calistir)('Altın test: Aralık 2026 Excel raporu', () => {
  it('rapor Excel ile birebir aynı', { timeout: 120_000 }, async () => {
    const okuma = await excelOku(dosya!, sifre)
    if (!okuma.ok) throw new Error(okuma.mesaj)
    expect(okuma.sayfa).toBe('2026 ARALIK STOK')
    expect(okuma.danismanListesi).toEqual(DANISMANLAR)

    const s = stokSayfasiniAyristir(okuma.izgara)
    expect(s.atlananlar).toEqual([])
    expect(s.araclar).toHaveLength(230)
    expect(s.araclar.filter((a) => a.bolum === 1)).toHaveLength(57)

    const r = aylikRaporHesapla(s.araclar.map((a) => ({ ...a, danisman: a.danismanAdi })), DANISMANLAR, 11)
    expect(r.danismaniEslesmeyen).toBe(0)

    GENEL.forEach(([hucreler, , satis, opsiyon], m) => {
      const satir = r.genel.satirlar[m]!
      expect(satir.danisman.map((d) => `${d.fatura}/${d.opsiyon}`).join(' '), `model ${m}`).toBe(hucreler)
      expect([satir.altunizadeSatis, satir.altunizadeOpsiyon], `model ${m}`).toEqual([satis, opsiyon])
    })
    AB_SATIS_OPSIYON.forEach(([satis, opsiyon], m) => {
      expect([r.ab.satirlar[m]!.altunizadeSatis, r.ab.satirlar[m]!.altunizadeOpsiyon]).toEqual([satis, opsiyon])
    })
    expect(r.bostaAb.satirlar.map((x) => x.altunizade)).toEqual(BOSTA_AB)
    expect(r.bostaPortal.satirlar.map((x) => x.altunizade)).toEqual(BOSTA_PORTAL)

    expect(r.genel.toplam.danisman.map((d) => `${d.fatura}/${d.opsiyon}`)).toEqual(['8/9', '7/6', '9/15', '16/17', '0/3', '5/1', '0/3'])
    expect(r.genelStok.toplamSatis.altunizade).toBe(45)
    expect(r.genelStok.toplamOpsiyon.altunizade).toBe(54)
    expect(r.genelStok.toplamBosta.altunizade).toBe(131)
    expect(r.genelStok.netStok.altunizade).toBe(185)

    // Aylık stok yönetim paneli (satır 140–150) Excel'deki değerlerle aynı
    const p = stokPaneliHesapla(s.araclar, VARSAYILAN_PANEL_AYARLARI)
    expect(p.hedef).toEqual({ altunizade: 217, bodrum: 47, toplam: 264 })
    expect(p.tahsis.map((t) => t.adet)).toEqual([3, 0, 0, 0, 0, 52])
    expect(p.tahsisToplam).toBe(55)
    expect(p.lokasyon).toEqual({ otostat: 28, plaza: 2 })
    expect(p.toplamStok).toBe(57)
    expect(p.stokFarki).toBe(2)
    expect(p.gelecekArac).toBe(27)
  })
})
