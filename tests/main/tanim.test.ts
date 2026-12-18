import { describe, expect, it, vi } from 'vitest'
import { veritabaniAc } from '../../src/main/db/baglanti'
import { migrate } from '../../src/main/db/migrations'
import { aracDetayi, aracListesi, araclariAktar, aylikRapor, tanimlariHazirla } from '../../src/main/services/arac'
import {
  danismanKaydet,
  danismanTanimlari,
  kuralOnizle,
  kurallariKaydet,
  modelGrubuKaydet,
  modelKurallari,
  primKalemiAdDegistir,
  primKalemiTanimlari,
  raporListesiKaydet
} from '../../src/main/services/tanim'
import { raporSecenekleri, uygulamaAyarlari, uygulamaAyarlariKaydet } from '../../src/main/services/ayar'
import { ayiKapat, aySonlari, aySonuGeriAl } from '../../src/main/services/raporKaydi'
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

describe('danışmanlar', () => {
  it('yeniden adlandırır; eski ad dosyalardan gelince aynı kayda bağlanır', () => {
    const d = db()
    araclariAktar(d, [arac('S1', { durum: 'SATIS', danismanAdi: 'SEVDA' })], ['SEVDA', 'BURCU'], null)
    const sevda = danismanTanimlari(d).find((x) => x.ad === 'SEVDA')!
    expect(sevda).toMatchObject({ raporSirasi: 1, araclar: { altunizade: 1, bodrum: 0 } })
    danismanKaydet(d, { id: sevda.id, ad: 'Sevda Kaya', aktif: true }, null)
    expect(danismanTanimlari(d).find((x) => x.id === sevda.id)).toMatchObject({ ad: 'Sevda Kaya', eskiAdlar: ['SEVDA'] })

    // Excel yine "SEVDA" yazıyor: yeni kayıt açılmaz
    araclariAktar(d, [arac('S2', { durum: 'OPSIYON', danismanAdi: 'sevda' })], null, null)
    expect(danismanTanimlari(d)).toHaveLength(2)
    expect(aracListesi(d).find((a) => a.sasi === 'S2')!.danisman).toBe('Sevda Kaya')
    expect(aylikRapor(d).danismanlar).toEqual(['Sevda Kaya', 'BURCU'])

    expect(() => danismanKaydet(d, { id: null, ad: 'sevda', aktif: true }, null)).toThrow('başka bir danışmanda')
    expect(() => danismanKaydet(d, { id: sevda.id, ad: 'Burcu', aktif: true }, null)).toThrow('başka bir danışmanda')
  })

  it('pasife alınan danışman rapor listesinden çıkar; liste sırası kaydedilir', () => {
    const d = db()
    araclariAktar(d, [], ['SEVDA', 'BURCU', 'ZEKİYE'], null)
    const [s, b, z] = ['SEVDA', 'BURCU', 'ZEKİYE'].map((ad) => danismanTanimlari(d).find((x) => x.ad === ad)!)
    raporListesiKaydet(d, [z!.id, s!.id], null)
    expect(aylikRapor(d).danismanlar).toEqual(['ZEKİYE', 'SEVDA'])
    danismanKaydet(d, { id: z!.id, ad: 'ZEKİYE', aktif: false }, null)
    expect(aylikRapor(d).danismanlar).toEqual(['SEVDA'])
    expect(() => raporListesiKaydet(d, [z!.id], null)).toThrow('Pasif')
    expect(() => raporListesiKaydet(d, [b!.id, b!.id], null)).toThrow('iki kez')
  })
})

describe('model grupları ve kurallar', () => {
  it('ad değiştirir, yeni grup ekler, aynı adı reddeder', () => {
    const d = db()
    const g = modelGrubuKaydet(d, { sira: null, ad: 'navara' }, null)
    expect(g.at(-1)).toMatchObject({ sira: 11, ad: 'NAVARA' })
    expect(() => modelGrubuKaydet(d, { sira: null, ad: 'X-Trail' }, null)).toThrow('zaten var')
    modelGrubuKaydet(d, { sira: 8, ad: 'X-TRAIL e-POWER' }, null)
    expect(aylikRapor(d).genel.satirlar).toHaveLength(12)
  })

  it('kural önizleme ve uygulama; gruba uymayan araç eski grubunda kalır', () => {
    const d = db()
    modelGrubuKaydet(d, { sira: null, ad: 'NAVARA' }, null)
    araclariAktar(d, [arac('S1', { modelMetni: 'NAVARA 2.3', modelGrubuSira: 8 }), arac('S2', { modelMetni: 'JUKE TEKNA PLUS' })], null, null)
    const kurallar = [...modelKurallari(d).filter((k) => !k.hepsi.includes('JUKE')), { sira: 11, hepsi: ['navara'] }]
    const o = kuralOnizle(d, kurallar)
    expect(o.degisen).toEqual([expect.objectContaining({ sasi: 'S1', eski: 8, yeni: 11 })])
    expect(o.eslesmeyen).toEqual([expect.objectContaining({ sasi: 'S2', eski: 0 })])
    expect(kurallariKaydet(d, kurallar, true, null)).toEqual({ guncellenen: 1 })
    expect(aracListesi(d).map((a) => [a.sasi, a.modelGrubu])).toEqual([
      ['S2', 'JUKE TEKNA PLUS'],
      ['S1', 'NAVARA']
    ])
    expect(modelKurallari(d).at(-1)).toEqual({ sira: 11, hepsi: ['NAVARA'] })
    expect(() => kurallariKaydet(d, [{ sira: 99, hepsi: ['X'] }], false, null)).toThrow('model grubu bulunamadı')
    expect(() => kurallariKaydet(d, [{ sira: 1, hepsi: [' '] }], false, null)).toThrow('anahtar kelime yok')
  })
})

describe('prim kalemleri', () => {
  it('yeniden adlandırma ve birleştirme; eski başlık sonraki aktarımda aynı kaleme gider', () => {
    const d = db()
    araclariAktar(
      d,
      [
        arac('S1', { primler: [{ kalem: 'Kasım performans', tutarKurus: 100 }, { kalem: 'Aralık performans', tutarKurus: 50 }] }),
        arac('S2', { primler: [{ kalem: 'Kasım performans', tutarKurus: 30 }] })
      ],
      null,
      null
    )
    const kasim = primKalemiTanimlari(d).find((p) => p.ad === 'Kasım performans')!
    primKalemiAdDegistir(d, kasim.id, 'Aralık performans', null)
    const liste = primKalemiTanimlari(d)
    expect(liste).toEqual([expect.objectContaining({ ad: 'Aralık performans', aracSayisi: 2, toplamKurus: 180, eskiAdlar: ['Kasım performans'] })])
    const s1 = aracListesi(d).find((a) => a.sasi === 'S1')!
    expect(aracDetayi(d, s1.id).primler).toEqual([{ kalem: 'Aralık performans', tutarKurus: 150 }])

    araclariAktar(d, [arac('S3', { primler: [{ kalem: 'Kasım performans', tutarKurus: 7 }] })], null, null)
    expect(primKalemiTanimlari(d)).toHaveLength(1)
    primKalemiAdDegistir(d, liste[0]!.id, 'Performans', null)
    expect(primKalemiTanimlari(d)[0]).toMatchObject({ ad: 'Performans', eskiAdlar: ['Aralık performans', 'Kasım performans'] })
  })
})

describe('ayarlar ve ay sonu geri alma', () => {
  it('uygulama ayarları ve rapor seçenekleri varsayılanları', () => {
    const d = db()
    expect(uygulamaAyarlari(d)).toEqual({ firmaAdi: 'Altunizade Nissan', yedekSaklama: 30, kilitDakika: 0 })
    expect(uygulamaAyarlariKaydet(d, { firmaAdi: ' Firma ', yedekSaklama: 60, kilitDakika: 15 })).toEqual({
      firmaAdi: 'Firma',
      yedekSaklama: 60,
      kilitDakika: 15
    })
    expect(raporSecenekleri(d).danisman).toBe(true)
  })

  it('kapatılan ay geri alınır', () => {
    const d = db()
    ayiKapat(d, '2026-12', null, '2026-12-16')
    expect(aySonlari(d).map((a) => a.donem)).toEqual(['2026-12'])
    expect(aySonuGeriAl(d, '2026-12', null)).toEqual([])
    expect(() => aySonuGeriAl(d, '2026-12', null)).toThrow('kaydı yok')
    const kayit = d.prepare("SELECT detay FROM islem_kaydi WHERE islem = 'rapor.aySonuGeriAlindi'").get() as { detay: string }
    expect(JSON.parse(kayit.detay).donem).toBe('2026-12')
  })
})
