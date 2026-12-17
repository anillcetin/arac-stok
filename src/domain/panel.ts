/**
 * Aylık stok yönetim paneli (IS-KURALLARI §9): Excel'deki "Aylık Stok Yönetim Paneli"nin karşılığı.
 * Altunizade stoğu sayılır; Excel'deki gibi varsayılan olarak yalnızca üst bölüm (satır 2–139). Saf hesap.
 */

export interface PanelAyarlari {
  genelHedef: number
  altunizadePay: number
  bodrumPay: number
  /** Excel'deki gibi yalnızca üst bölüm (devir) sayılsın mı */
  sadeceUstBolum: boolean
}

export const VARSAYILAN_PANEL_AYARLARI: PanelAyarlari = {
  genelHedef: 4720,
  altunizadePay: 0.046,
  bodrumPay: 0.01,
  sadeceUstBolum: true
}

export interface PanelAraci {
  sube: 'ALTUNIZADE' | 'BODRUM'
  bolum: 1 | 2
  tahsis: string | null
  animasyonDonemi: string | null
  lokasyon: string | null
}

export interface StokPaneli {
  hedef: { altunizade: number; bodrum: number; toplam: number }
  tahsis: { ad: string; adet: number }[]
  tahsisToplam: number
  animasyon: { ad: string; adet: number }[]
  lokasyon: { otostat: number; plaza: number }
  toplamStok: number
  stokFarki: number
  gelecekArac: number
}

const TAHSISLER = ['1', '2', '3', '4', '5', 'DEVİR']
const anahtar = (s: string | null) => (s ?? '').trim().toLocaleUpperCase('tr-TR')

/** Excel ROUND (yarım değer yukarı) */
const yuvarla = (x: number) => Math.round(Number(Math.abs(x).toPrecision(15))) * Math.sign(x)

export function stokPaneliHesapla(araclar: PanelAraci[], a: PanelAyarlari): StokPaneli {
  const sayilan = araclar.filter((x) => x.sube === 'ALTUNIZADE' && (!a.sadeceUstBolum || x.bolum === 1))
  const tahsis = TAHSISLER.map((t) => ({ ad: t, adet: sayilan.filter((x) => anahtar(x.tahsis) === t).length }))
  const tahsisToplam = tahsis.reduce((t, x) => t + x.adet, 0)
  const animasyonHarita = new Map<string, number>()
  for (const x of sayilan) {
    const k = anahtar(x.animasyonDonemi)
    if (k) animasyonHarita.set(k, (animasyonHarita.get(k) ?? 0) + 1)
  }
  const otostat = sayilan.filter((x) => anahtar(x.lokasyon) === 'OTOSTAT').length
  const plaza = sayilan.filter((x) => anahtar(x.lokasyon) === 'PLAZA').length
  const altunizade = yuvarla(a.genelHedef * a.altunizadePay)
  const bodrum = yuvarla(a.genelHedef * a.bodrumPay)
  return {
    hedef: { altunizade, bodrum, toplam: altunizade + bodrum },
    tahsis,
    tahsisToplam,
    animasyon: [...animasyonHarita].map(([ad, adet]) => ({ ad, adet })).sort((x, y) => x.ad.localeCompare(y.ad, 'tr')),
    lokasyon: { otostat, plaza },
    toplamStok: sayilan.length,
    stokFarki: sayilan.length - tahsisToplam,
    gelecekArac: sayilan.length - otostat - plaza
  }
}
