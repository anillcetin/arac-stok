import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { veritabaniAc } from '../../src/main/db/baglanti'
import { migrate } from '../../src/main/db/migrations'
import { aracDetayi, aracListesi, araclariAktar, aylikRapor, danismanListesi, durumDegistir, tanimlariHazirla } from '../../src/main/services/arac'
import { aracFormu, aracKaydet, stogaGeriAl, stoktanCikar, topluGuncelle } from '../../src/main/services/aracKayit'
import { kurallariKaydet } from '../../src/main/services/tanim'
import { modelKurallari } from '../../src/main/services/arac'
import { modelGorselleri, modelGorseliKaydet, modelGorseliSil } from '../../src/main/services/gorsel'
import type { AracFormVerisi, AracGirdisi } from '../../src/shared/arac'

vi.mock('../../src/main/log', () => ({ log: vi.fn(), logKlasoru: vi.fn() }))

function db() {
  const d = veritabaniAc(':memory:')
  migrate(d)
  tanimlariHazirla(d)
  return d
}
const bos: AracFormVerisi = {
  sasi: '', kanal: 'AB', durum: 'BOSTA', bolum: 2, modelMetni: '', modelGrubuSira: null, modelYili: null, renk: null, danismanId: null,
  musteriAdi: null, odemeTuru: null, tahsis: null, animasyonDonemi: null, dusumAyi: null, faturaTarihi: null, faturaTutariKurus: null,
  fiyat1: null, fiyat2: null, fiyat3: null, kredi: null, poTutariKurus: null, tahminiKatilimKurus: null, notlar: null,
  yapilacakUygulama: null, islemBaslamaTarihi: null, odemeTutariKurus: null, lokasyon: null, marjYuzde: null,
  anahtarTeslimKurus: null, kaskoDegeriKurus: null, otvOraniElle: null, mtvKurus: null, musavirlikKurus: null,
  perakendePrimiYuzde: null, bayiKalitePrimiYuzde: null, risturnYuzde: null, primler: []
}
const girdi = (sasi: string, p: Partial<AracGirdisi> = {}): AracGirdisi => ({
  satir: 3, bolum: 2, sasi, sube: 'ALTUNIZADE', kanal: 'AB', durum: 'BOSTA', modelMetni: 'JUKE TEKNA PLUS', modelGrubuSira: 0,
  modelYili: 2026, renk: null, danismanAdi: null, musteriAdi: null, odemeTuru: null, tahsis: null, animasyonDonemi: null,
  dusumAyi: null, faturaTarihi: null, faturaTutariKurus: null, fiyat1: null, fiyat2: null, fiyat3: null, kredi: null,
  poTutariKurus: null, tahminiKatilimKurus: null, notlar: null, yapilacakUygulama: null, islemBaslamaTarihi: null,
  odemeTutariKurus: null, lokasyon: null, marjYuzde: null, anahtarTeslimKurus: null, kaskoDegeriKurus: null,
  otvOraniElle: null, aracMaliyetiKurus: null, primler: [], ...p
})

describe('araç ekleme ve düzenleme', () => {
  it('ekler (model grubu kuraldan), alan farklarını geçmişe yazar', () => {
    const d = db()
    araclariAktar(d, [], ['SEVDA'], null)
    const sevda = danismanListesi(d)[0]!.id
    const a = aracKaydet(d, null, { ...bos, sasi: ' sjn 1 ', modelMetni: 'J12  QASHQAI DESIGNPACK', renk: 'İnci Beyazı', primler: [{ kalem: 'Kampanya', tutarKurus: 500 }] }, null)
    expect(a).toMatchObject({ sasi: 'SJN 1', sube: 'ALTUNIZADE', modelGrubu: 'QASHQAI DESIGNPACK', modelGrubuElle: false, primler: [{ kalem: 'Kampanya', tutarKurus: 500 }] })
    expect(a.degisiklikler[0]).toMatchObject({ alan: 'Kayıt', yeni: 'Uygulamada eklendi' })

    const b = aracKaydet(d, a.id, { ...aracFormu(d, a.id), durum: 'SATIS', danismanId: sevda, faturaTutariKurus: 123456, lokasyon: 'Depo' }, null)
    expect(b).toMatchObject({ durum: 'SATIS', danisman: 'SEVDA', lokasyon: 'Depo' })
    const alanlar = b.degisiklikler.map((x) => `${x.alan}: ${x.eski ?? '—'} → ${x.yeni}`)
    expect(alanlar).toEqual(expect.arrayContaining(['Durum: Boşta → Satış', 'Danışman: — → SEVDA', 'Lokasyon: — → Depo']))
    expect(alanlar.some((x) => x.startsWith('Fatura tutarı (Nissan alış): — → ₺1.234,56'))).toBe(true)
    expect(b.gecmis[0]).toMatchObject({ yeniDurum: 'SATIS', kaynak: 'elle' })
  })

  it('aynı şasiyi, gruba uymayan modeli ve Bodrum aracını reddeder; elle grup kural değişikliğinden etkilenmez', () => {
    const d = db()
    araclariAktar(d, [girdi('A1'), girdi('B1', { sube: 'BODRUM' })], null, null)
    expect(() => aracKaydet(d, null, { ...bos, sasi: 'a1', modelMetni: 'JUKE TEKNA PLUS' }, null)).toThrow('zaten kayıtlı')
    expect(() => aracKaydet(d, null, { ...bos, sasi: 'X', modelMetni: 'NAVARA' }, null)).toThrow('hiçbir model grubuna uymuyor')
    const b1 = aracListesi(d).find((a) => a.sasi === 'B1')!
    expect(() => aracKaydet(d, b1.id, { ...aracFormu(d, b1.id) }, null)).toThrow('Bodrum')

    const n = aracKaydet(d, null, { ...bos, sasi: 'N1', modelMetni: 'NAVARA', modelGrubuSira: 8 }, null)
    expect(n).toMatchObject({ modelGrubu: 'X-TRAIL', modelGrubuElle: true })
    kurallariKaydet(d, modelKurallari(d), true, null)
    expect(aracDetayi(d, n.id).modelGrubu).toBe('X-TRAIL')
    // Excel'den gelse de elle grup korunur
    araclariAktar(d, [girdi('N1', { modelMetni: 'NAVARA', modelGrubuSira: 9 })], null, null)
    expect(aracDetayi(d, n.id).modelGrubu).toBe('X-TRAIL')
  })
})

describe('stok dışı', () => {
  it('stoktan çıkan araç listeden ve rapordan düşer, geri alınabilir; aktarım geri getirir', () => {
    const d = db()
    araclariAktar(d, [girdi('A1', { durum: 'SATIS' }), girdi('A2')], null, null)
    const a1 = aracListesi(d).find((a) => a.sasi === 'A1')!
    const c = stoktanCikar(d, a1.id, 'TESLIM', '2026-12-16', 'Müşteriye teslim', null)
    expect(c).toMatchObject({ stokDisi: 'TESLIM', stokDisiTarih: '2026-12-16', stokDisiNot: 'Müşteriye teslim' })
    expect(aracListesi(d).map((a) => a.sasi)).toEqual(['A2'])
    expect(aracListesi(d, true).map((a) => a.sasi)).toEqual(['A1'])
    expect(aylikRapor(d).genelStok.toplamSatis.toplam).toBe(0)
    expect(() => durumDegistir(d, a1.id, 'BOSTA', null, null)).toThrow('stok dışında')
    expect(() => stoktanCikar(d, a1.id, 'IADE', '2026-12-16', null, null)).toThrow('zaten')

    stogaGeriAl(d, a1.id, null)
    expect(aracListesi(d)).toHaveLength(2)
    stoktanCikar(d, a1.id, 'DIGER', '2026-12-16', null, null)
    araclariAktar(d, [girdi('A1', { durum: 'SATIS' })], null, null, { kaynak: 'excel' })
    expect(aracDetayi(d, a1.id)).toMatchObject({ stokDisi: null })
    expect(aracDetayi(d, a1.id).degisiklikler[0]).toMatchObject({ kaynak: 'excel', alan: 'Stok durumu', yeni: 'Stokta' })
  })
})

describe('toplu değişiklik ve aktarım geçmişi', () => {
  it('seçili araçlarda durum/danışman/lokasyon değiştirir', () => {
    const d = db()
    araclariAktar(d, [girdi('A1'), girdi('A2'), girdi('B1', { sube: 'BODRUM' })], ['ŞEYDA'], null)
    const [a1, a2] = ['A1', 'A2'].map((s) => aracListesi(d).find((a) => a.sasi === s)!.id)
    const seyda = danismanListesi(d)[0]!.id
    expect(topluGuncelle(d, [a1!, a2!], { durum: 'OPSIYON', danismanId: seyda, lokasyon: 'Showroom' }, null)).toEqual({ guncellenen: 2 })
    expect(aracDetayi(d, a1!)).toMatchObject({ durum: 'OPSIYON', danisman: 'ŞEYDA', lokasyon: 'Showroom' })
    expect(aracDetayi(d, a1!).degisiklikler.every((x) => x.kaynak === 'toplu')).toBe(true)
    // Boşta yapınca danışman kalkar
    topluGuncelle(d, [a1!], { durum: 'BOSTA' }, null)
    expect(aracDetayi(d, a1!).danisman).toBeNull()
    // Aynı değer: değişiklik yok
    expect(topluGuncelle(d, [a2!], { lokasyon: 'Showroom' }, null)).toEqual({ guncellenen: 0 })
    const b1 = aracListesi(d).find((a) => a.sasi === 'B1')!.id
    expect(() => topluGuncelle(d, [a2!, b1], { durum: 'SATIS' }, null)).toThrow('Bodrum')
    expect(aracDetayi(d, a2!).durum).toBe('OPSIYON')
    expect(() => topluGuncelle(d, [a2!], {}, null)).toThrow('alan seçilmedi')
  })

  it('Excel aktarımı değişen alanları ve primleri geçmişe yazar', () => {
    const d = db()
    araclariAktar(d, [girdi('A1', { renk: 'SİYAH', primler: [{ kalem: 'K', tutarKurus: 100 }] })], null, null)
    araclariAktar(d, [girdi('A1', { renk: 'BEYAZ', primler: [{ kalem: 'K', tutarKurus: 200 }] })], null, null)
    const a = aracDetayi(d, aracListesi(d)[0]!.id)
    expect(a.degisiklikler.map((x) => [x.kaynak, x.alan, x.eski, x.yeni])).toEqual(
      expect.arrayContaining([
        ['excel', 'Renk', 'SİYAH', 'BEYAZ'],
        ['excel', 'Prim kalemleri', 'K: ₺1,00', 'K: ₺2,00']
      ])
    )
  })
})

describe('renk görselleri', () => {
  it('renkler listelenir; renk görseli model görselinden ayrı saklanır', () => {
    const d = db()
    araclariAktar(d, [girdi('A1', { renk: 'İnci Beyazı' }), girdi('A2', { renk: 'İNCİ BEYAZI' }), girdi('A3', { renk: 'Siyah' })], null, null)
    const k = mkdtempSync(join(tmpdir(), 'renk-'))
    modelGorseliKaydet(d, k, 0, '/yok', () => Buffer.from('model'))
    modelGorseliKaydet(d, k, 0, '/yok', () => Buffer.from('beyaz'), 'inci beyazı')
    const g = modelGorselleri(d, k)[0]!
    expect(g.veriUrl).toContain(Buffer.from('model').toString('base64'))
    expect(g.renkler.map((r) => [r.anahtar, r.aracSayisi, !!r.veriUrl])).toEqual([
      ['İNCİ BEYAZI', 2, true],
      ['SİYAH', 1, false]
    ])
    modelGorseliSil(d, k, 0, 'İnci Beyazı')
    expect(modelGorselleri(d, k)[0]!.renkler[0]!.veriUrl).toBeNull()
    expect(modelGorselleri(d, k)[0]!.veriUrl).not.toBeNull()
  })
})

describe('maliyet ve panel', () => {
  it('araç detayında maliyet: alış = fatura tutarı, katılım = kalemler + PO; panel ve maliyet durumu', async () => {
    const { panelAyarlariKaydet, maliyetAyarlari, maliyetAyarlariKaydet } = await import('../../src/main/services/ayar')
    const { panelOzeti } = await import('../../src/main/services/arac')
    const d = db()
    const tam = {
      ...bos, sasi: 'M1', modelMetni: 'JUKE TEKNA PLUS', bolum: 1 as const, tahsis: 'DEVİR', lokasyon: 'otostat',
      faturaTutariKurus: 119_895_800, poTutariKurus: 1_989_580, anahtarTeslimKurus: 234_960_000, kaskoDegeriKurus: 330_820_000,
      mtvKurus: 601_400, musavirlikKurus: 515_000, perakendePrimiYuzde: 3, bayiKalitePrimiYuzde: 1, risturnYuzde: 1.5,
      primler: [{ kalem: 'KAMPANYA KATILIMI', tutarKurus: 6_000_000 }, { kalem: 'EK KATILIM', tutarKurus: 4_000_000 }]
    }
    const a = aracKaydet(d, null, tam, null)
    expect(a.maliyetGirdisi).toMatchObject({ alisKurus: 119_895_800, katilimKurus: 11_989_580 })
    expect(a.maliyet).toMatchObject({ eksik: [], satisOtv: 86_334_393, tumPrimlerDahilKar: 5_946_612, toplamMaliyet: 234_934_575 })
    expect(a.katilimDurumu).toMatchObject({ tur: 'sinirda' })

    // Katılım kalemi değişince hesap değişir; %10 aşılırsa uyarı metni
    const b = aracKaydet(d, a.id, { ...tam, primler: [{ kalem: 'KAMPANYA KATILIMI', tutarKurus: 12_000_000 }] }, null)
    expect(b.maliyetGirdisi.katilimKurus).toBe(13_989_580)
    expect(b.katilimDurumu?.tur).toBe('asti')
    expect(b.katilimDurumu?.metin).toContain('sınırını 20.000,00 TL aştı')

    // MTV boşsa hesap yapılmaz
    const c = aracKaydet(d, a.id, { ...tam, mtvKurus: null }, null)
    expect(c.maliyet.eksik).toEqual(['MTV'])

    // Araçtaki oranlar ayardan bağımsız: ayar değişse de aracın kârı değişmez
    aracKaydet(d, a.id, tam, null)
    maliyetAyarlariKaydet(d, { ...maliyetAyarlari(d), varsayilanPerakendePrimi: 0.05, ekpKurus: 79_100 })
    expect(aracDetayi(d, a.id).maliyet.tumPrimlerDahilKar).toBe(5_946_612)

    aracKaydet(d, null, { ...bos, sasi: 'M2', modelMetni: 'JUKE TEKNA PLUS', bolum: 2, tahsis: '1' }, null)
    const o = panelOzeti(d)
    expect(o.maliyet).toEqual({ hesaplanan: 1, eksik: 1, uyarili: 0, toplam: 2 })
    expect(o.panel).toMatchObject({ toplamStok: 1, tahsisToplam: 1, lokasyon: { otostat: 1, plaza: 0 }, gelecekArac: 0 })
    panelAyarlariKaydet(d, { ...o.ayarlar, sadeceUstBolum: false })
    expect(panelOzeti(d).panel).toMatchObject({ toplamStok: 2, tahsisToplam: 2 })
  })

})
