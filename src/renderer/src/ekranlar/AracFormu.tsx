import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { DURUMLAR, DURUM_ADI, type AracDetayi, type AracFormVerisi, type Danisman, type ModelKurali } from '@shared/arac'
import type { ModelGrubuTanimi } from '@shared/ipc'
import { modelGrubuBul } from '../../../domain/modelGrubu'
import { katilimSiniriDurumu, katilimToplami, maliyetHesapla, type MaliyetAyarlari } from '../../../domain/maliyet'
import { MaliyetSonucuGoster } from '../bilesenler/maliyet'
import { sayiOku as turkceSayi } from '../bicim'
import { cagir, hataMesaji } from '../api'
import { Dugme, Kart, Uyari } from '../bilesenler/ui'

/** Altunizade aracı ekleme / düzenleme formu (IS-KURALLARI §15). Para alanları TL girilir, kuruş saklanır. */

type Tur = 'metin' | 'sayi' | 'tl' | 'tarih' | 'uzun'
type MetinAlani = Exclude<keyof AracFormVerisi, 'kanal' | 'durum' | 'bolum' | 'modelGrubuSira' | 'danismanId' | 'primler'>

const KATILIM = 'Katılım (kalemler + PO tutarı)'
const MALIYET = 'Maliyet ve ÖTV hesabı'

const BOLUMLER: { baslik: string; alanlar: [MetinAlani, string, Tur][] }[] = [
  {
    baslik: 'Araç',
    alanlar: [
      ['sasi', 'Şasi no *', 'metin'],
      ['modelMetni', 'Araç modeli *', 'metin'],
      ['modelYili', 'Model yılı', 'sayi'],
      ['renk', 'Renk', 'metin']
    ]
  },
  {
    baslik: 'Satış',
    alanlar: [
      ['musteriAdi', 'Müşteri', 'metin'],
      ['lokasyon', 'Lokasyon', 'metin'],
      ['odemeTuru', 'Ödeme türü', 'metin'],
      ['kredi', 'Kredi', 'metin'],
      ['faturaTarihi', 'Fatura tarihi', 'tarih'],
      ['faturaTutariKurus', 'Fatura tutarı = Nissan alış (TL)', 'tl'],
      ['odemeTutariKurus', 'Ödeme tutarı (TL)', 'tl'],
      ['islemBaslamaTarihi', 'İşleme başlama tarihi', 'tarih']
    ]
  },
  {
    baslik: 'Tahsis ve kampanya',
    alanlar: [
      ['tahsis', 'Tahsis', 'metin'],
      ['animasyonDonemi', 'Animasyon', 'metin'],
      ['dusumAyi', 'Düşüm ayı', 'metin'],
      ['tahminiKatilimKurus', 'Tahmini gelecek katılım (TL)', 'tl']
    ]
  },
  {
    // Katılım = aşağıdaki kalemler + PO tutarı (stok Excel'indeki Toplam Prim)
    baslik: KATILIM,
    alanlar: [['poTutariKurus', 'PO tutarı (TL)', 'tl']]
  },
  {
    baslik: MALIYET,
    alanlar: [
      ['anahtarTeslimKurus', 'Anahtar teslim fiyatı (TL)', 'tl'],
      ['kaskoDegeriKurus', 'Kasko değeri (TL)', 'tl'],
      ['mtvKurus', 'MTV (TL)', 'tl'],
      ['musavirlikKurus', 'Müşavirlik (TL)', 'tl'],
      ['perakendePrimiYuzde', 'Perakende primi (%)', 'sayi'],
      ['bayiKalitePrimiYuzde', 'Bayi kalite primi (%)', 'sayi'],
      ['risturnYuzde', 'Risturn (%)', 'sayi'],
      ['otvOraniElle', 'ÖTV oranı elle (%, ticari araç)', 'sayi']
    ]
  },
  {
    baslik: 'Liste fiyatları',
    alanlar: [
      ['fiyat1', 'Fiyat 1', 'sayi'],
      ['fiyat2', 'Fiyat 2', 'sayi'],
      ['fiyat3', 'Fiyat 3', 'sayi']
    ]
  },
  {
    baslik: 'Not',
    alanlar: [
      ['notlar', 'Not', 'uzun'],
      ['yapilacakUygulama', 'Yapılacak uygulama', 'uzun']
    ]
  }
]

const TUR = Object.fromEntries(BOLUMLER.flatMap((b) => b.alanlar.map(([k, , t]) => [k, t]))) as Record<MetinAlani, Tur>

const tlYaz = (kurus: number | null) =>
  kurus === null ? '' : (kurus / 100).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
/** "1.234,56" / "1234.56" / "1234" → kuruş */
function tlOku(s: string): number | null | 'hata' {
  const n = turkceSayi(s)
  return n === null ? null : Number.isNaN(n) ? 'hata' : Math.round(n * 100)
}
function sayiOku(s: string): number | null | 'hata' {
  const n = turkceSayi(s)
  return n === null ? null : Number.isNaN(n) ? 'hata' : n
}

const BOS: AracFormVerisi = {
  sasi: '', kanal: 'AB', durum: 'BOSTA', bolum: 2, modelMetni: '', modelGrubuSira: null, modelYili: null, renk: null, danismanId: null,
  musteriAdi: null, odemeTuru: null, tahsis: null, animasyonDonemi: null, dusumAyi: null, faturaTarihi: null, faturaTutariKurus: null,
  fiyat1: null, fiyat2: null, fiyat3: null, kredi: null, poTutariKurus: null, tahminiKatilimKurus: null, notlar: null,
  yapilacakUygulama: null, islemBaslamaTarihi: null, odemeTutariKurus: null, lokasyon: null, marjYuzde: null,
  anahtarTeslimKurus: null, kaskoDegeriKurus: null, otvOraniElle: null, mtvKurus: null, musavirlikKurus: null,
  perakendePrimiYuzde: null, bayiKalitePrimiYuzde: null, risturnYuzde: null, primler: []
}

/** Yeni araçta müşavirlik ve prim oranları ayardan hazır gelir (değiştirilebilir). */
const yeniArac = (ma: MaliyetAyarlari): AracFormVerisi => {
  const yuzde = (o: number) => Number((o * 100).toFixed(6))
  return {
    ...BOS,
    musavirlikKurus: ma.varsayilanMusavirlikKurus,
    perakendePrimiYuzde: yuzde(ma.varsayilanPerakendePrimi),
    bayiKalitePrimiYuzde: yuzde(ma.varsayilanBayiKalitePrimi),
    risturnYuzde: yuzde(ma.varsayilanRisturn)
  }
}

const girdi = 'h-10 px-3 rounded-xl border border-cizgi bg-kart text-yazi text-[13px] outline-none focus:border-vurgu w-full'

export function AracFormu({
  id,
  danismanlar,
  onKapat,
  onKaydedildi
}: {
  id: number | null
  danismanlar: Danisman[]
  onKapat: () => void
  onKaydedildi: (a: AracDetayi) => void
}) {
  const [v, setV] = useState<AracFormVerisi | null>(id === null ? BOS : null)
  const [metin, setMetin] = useState<Record<string, string>>({})
  const [prim, setPrim] = useState<{ kalem: string; tutar: string }[]>([])
  const [elle, setElle] = useState(false)
  const [gruplar, setGruplar] = useState<ModelGrubuTanimi[]>([])
  const [kurallar, setKurallar] = useState<ModelKurali[]>([])
  const [kalemler, setKalemler] = useState<string[]>([])
  const [hata, setHata] = useState<string | null>(null)
  const [bekliyor, setBekliyor] = useState(false)
  const [maliyetAyari, setMaliyetAyari] = useState<MaliyetAyarlari | null>(null)

  const metneCevir = (f: AracFormVerisi) => {
    setMetin(
      Object.fromEntries(
        (Object.keys(TUR) as MetinAlani[]).map((k) => {
          const d = f[k]
          return [k, d === null ? '' : TUR[k] === 'tl' ? tlYaz(d as number) : typeof d === 'number' ? d.toLocaleString('tr-TR', { maximumFractionDigits: 6, useGrouping: false }) : String(d)]
        })
      )
    )
    setPrim(f.primler.map((p) => ({ kalem: p.kalem, tutar: tlYaz(p.tutarKurus) })))
  }

  useEffect(() => {
    Promise.all([cagir('tanim:modeller'), cagir('tanim:primler'), id !== null ? cagir('arac:form', { id }) : Promise.resolve(null), cagir('ayar:maliyet')])
      .then(([m, p, f, ma]) => {
        setMaliyetAyari(ma)
        setGruplar(m.gruplar)
        setKurallar(m.kurallar)
        setKalemler(p.map((x) => x.ad))
        const veri = f ?? yeniArac(ma)
        setV(veri)
        setElle(f?.modelGrubuElle ?? false)
        metneCevir(veri)
      })
      .catch((e) => setHata(hataMesaji(e)))
  }, [id])

  const otomatik = useMemo(() => {
    const m = metin['modelMetni']?.trim()
    if (!m) return null
    const s = modelGrubuBul(m, kurallar)
    return s < 0 ? null : (gruplar.find((g) => g.sira === s) ?? null)
  }, [metin['modelMetni'], kurallar, gruplar])

  // Canlı maliyet önizlemesi: girilen değerlerle uygulamadaki hesap. Katılım = kalemler + PO tutarı.
  const onizleme = useMemo(() => {
    if (!maliyetAyari) return null
    const k = (a: MetinAlani) => {
      const d = tlOku(metin[a] ?? '')
      return d === 'hata' ? null : d
    }
    const o = (a: MetinAlani) => {
      const d = sayiOku(metin[a] ?? '')
      return d === 'hata' ? null : d
    }
    const kalemler = prim.flatMap((p) => {
      const t = tlOku(p.tutar)
      return typeof t === 'number' ? [{ tutarKurus: t }] : []
    })
    const katilim = katilimToplami(kalemler, k('poTutariKurus'))
    const alis = k('faturaTutariKurus')
    return {
      katilim,
      sinir: katilimSiniriDurumu(alis, katilim, maliyetAyari),
      sonuc: maliyetHesapla(
        {
          alisKurus: alis,
          katilimKurus: katilim,
          anahtarTeslimKurus: k('anahtarTeslimKurus'),
          kaskoKurus: k('kaskoDegeriKurus'),
          mtvKurus: k('mtvKurus'),
          musavirlikKurus: k('musavirlikKurus'),
          perakendePrimiYuzde: o('perakendePrimiYuzde'),
          bayiKalitePrimiYuzde: o('bayiKalitePrimiYuzde'),
          risturnYuzde: o('risturnYuzde'),
          otvOraniElle: o('otvOraniElle')
        },
        maliyetAyari
      )
    }
  }, [metin, prim, maliyetAyari])

  if (!v) return null
  const degistir = (p: Partial<AracFormVerisi>) => setV({ ...v, ...p })

  async function kaydet(e: FormEvent) {
    e.preventDefault()
    if (!v) return
    const veri: AracFormVerisi = { ...v, primler: [] }
    for (const k of Object.keys(TUR) as MetinAlani[]) {
      const s = metin[k] ?? ''
      const t = TUR[k]
      const d = t === 'tl' ? tlOku(s) : t === 'sayi' ? sayiOku(s) : s.trim() || null
      if (d === 'hata') return setHata(`"${BOLUMLER.flatMap((b) => b.alanlar).find(([x]) => x === k)![1]}" geçerli bir sayı değil.`)
      ;(veri as unknown as Record<string, unknown>)[k] = k === 'modelYili' && typeof d === 'number' ? Math.trunc(d) : d
    }
    veri.sasi = metin['sasi'] ?? ''
    veri.modelMetni = metin['modelMetni'] ?? ''
    for (const p of prim) {
      if (!p.kalem.trim() && !p.tutar.trim()) continue
      const t = tlOku(p.tutar)
      if (!p.kalem.trim() || t === 'hata' || t === null) return setHata('Katılım kalemlerinde ad ve geçerli tutar olmalı.')
      veri.primler.push({ kalem: p.kalem.trim(), tutarKurus: t })
    }
    if (!elle) veri.modelGrubuSira = null
    if (veri.durum === 'BOSTA') veri.danismanId = null
    setBekliyor(true)
    setHata(null)
    try {
      onKaydedildi(await cagir('arac:kaydet', { id, veri }))
    } catch (err) {
      setHata(hataMesaji(err))
    } finally {
      setBekliyor(false)
    }
  }

  return (
    <div className="fixed inset-0 z-40 bg-black/40 flex items-start justify-center p-6 overflow-auto" role="dialog" aria-modal="true" aria-label={id === null ? 'Yeni araç' : 'Aracı düzenle'}>
      <Kart className="w-full max-w-5xl">
        <form onSubmit={kaydet} className="flex flex-col gap-4" noValidate>
          <div className="flex justify-between items-start">
            <div>
              <h2 className="text-lg font-bold m-0">{id === null ? 'Yeni araç (Altunizade)' : 'Aracı düzenle'}</h2>
              <p className="text-[13px] text-soluk mt-1 mb-0">* zorunlu alanlar. Her değişiklik aracın geçmişine yazılır.</p>
            </div>
            <button type="button" onClick={onKapat} aria-label="Kapat" className="w-8 h-8 rounded-lg hover:bg-iz text-soluk">
              ✕
            </button>
          </div>
          {hata && <Uyari tur="hata">{hata}</Uyari>}

          <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3 bg-zemin rounded-xl p-3">
            <label className="flex flex-col gap-1 text-[13px]">
              <span className="font-medium">Durum</span>
              <select className={girdi} value={v.durum} onChange={(e) => degistir({ durum: e.target.value as AracFormVerisi['durum'] })}>
                {DURUMLAR.map((d) => (
                  <option key={d} value={d}>
                    {DURUM_ADI[d]}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-[13px]">
              <span className="font-medium">Danışman</span>
              <select
                className={girdi}
                value={v.danismanId ?? ''}
                disabled={v.durum === 'BOSTA'}
                onChange={(e) => degistir({ danismanId: e.target.value ? Number(e.target.value) : null })}
              >
                <option value="">Seçilmedi</option>
                {danismanlar.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.ad}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-[13px]">
              <span className="font-medium">Kanal</span>
              <select className={girdi} value={v.kanal} onChange={(e) => degistir({ kanal: e.target.value as 'AB' | 'PORTAL' })}>
                <option value="AB">AB</option>
                <option value="PORTAL">Portal</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-[13px]">
              <span className="font-medium">Bölüm</span>
              <select className={girdi} value={v.bolum} onChange={(e) => degistir({ bolum: Number(e.target.value) as 1 | 2 })}>
                <option value={1}>Üst bölüm (devir)</option>
                <option value={2}>Alt bölüm (düşüm araçları)</option>
              </select>
            </label>
          </div>

          {BOLUMLER.map((b) => (
            <fieldset key={b.baslik} className="border-0 p-0 m-0 flex flex-col gap-2">
              <legend className="text-sm font-semibold mb-1.5">{b.baslik}</legend>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3">
                {b.alanlar.map(([k, ad, t]) => (
                  <label key={k} className={`flex flex-col gap-1 text-[13px] ${t === 'uzun' ? 'col-span-2' : ''}`}>
                    <span className="font-medium">{ad}</span>
                    {t === 'uzun' ? (
                      <textarea className={`${girdi} h-20 py-2`} value={metin[k] ?? ''} onChange={(e) => setMetin({ ...metin, [k]: e.target.value })} />
                    ) : (
                      <input
                        className={girdi}
                        type={t === 'tarih' ? 'date' : 'text'}
                        inputMode={t === 'tl' || t === 'sayi' ? 'decimal' : undefined}
                        value={metin[k] ?? ''}
                        onChange={(e) => setMetin({ ...metin, [k]: e.target.value })}
                      />
                    )}
                  </label>
                ))}
                {b.baslik === KATILIM && (
                  <div className="col-span-full flex flex-col gap-2">
                    <datalist id="prim-kalemleri">
                      {kalemler.map((k) => (
                        <option key={k} value={k} />
                      ))}
                    </datalist>
                    {prim.map((p, i) => (
                      <div key={i} className="flex gap-2 items-center">
                        <input className={`${girdi} grow`} list="prim-kalemleri" placeholder="Kalem (ör. Kampanya katılımı)" aria-label={`${i + 1}. katılım kalemi`} value={p.kalem} onChange={(e) => setPrim(prim.map((x, j) => (j === i ? { ...x, kalem: e.target.value } : x)))} />
                        <input className={`${girdi} w-48`} inputMode="decimal" placeholder="Tutar (TL)" aria-label={`${i + 1}. katılım tutarı`} value={p.tutar} onChange={(e) => setPrim(prim.map((x, j) => (j === i ? { ...x, tutar: e.target.value } : x)))} />
                        <button type="button" className="h-10 px-3 rounded-xl border border-cizgi text-[13px] hover:bg-iz" onClick={() => setPrim(prim.filter((_, j) => j !== i))}>
                          Kaldır
                        </button>
                      </div>
                    ))}
                    <div className="flex flex-wrap items-center gap-3">
                      <Dugme tur="ikincil" onClick={() => setPrim([...prim, { kalem: '', tutar: '' }])}>
                        Katılım kalemi ekle
                      </Dugme>
                      {onizleme && (
                        <span className="text-[13px]">
                          Toplam katılım: <b className="tabular-nums">{tlYaz(onizleme.katilim)} TL</b>
                        </span>
                      )}
                    </div>
                    {onizleme?.sinir && <Uyari tur={onizleme.sinir.tur === 'asti' ? 'hata' : onizleme.sinir.tur === 'sinirda' ? 'ok' : 'bilgi'}>{onizleme.sinir.metin}</Uyari>}
                    {onizleme && !onizleme.sinir && <p className="text-xs text-soluk m-0">%10 sınırı, fatura tutarı (Nissan alış) girilince hesaplanır.</p>}
                  </div>
                )}
                {b.baslik === MALIYET && onizleme && (
                  <div className="col-span-full bg-zemin rounded-xl p-3">
                    <div className="text-[13px] font-semibold mb-1.5">Hesap önizlemesi</div>
                    <MaliyetSonucuGoster r={onizleme.sonuc} />
                    {maliyetAyari && (
                      <p className="text-xs text-soluk mt-2 mb-0">
                        EKP tüm araçlarda {tlYaz(maliyetAyari.ekpKurus)} TL (Tanımlar ve Ayarlar → Hesap ayarları).
                      </p>
                    )}
                  </div>
                )}
                {b.baslik === 'Araç' && (
                  <div className="flex flex-col gap-1 text-[13px] col-span-2">
                    <span className="font-medium">Model grubu</span>
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-1.5 whitespace-nowrap">
                        <input type="checkbox" checked={elle} onChange={(e) => (setElle(e.target.checked), degistir({ modelGrubuSira: e.target.checked ? (otomatik?.sira ?? gruplar[0]?.sira ?? 0) : null }))} />
                        Elle seç
                      </label>
                      {elle ? (
                        <select className={girdi} value={v.modelGrubuSira ?? ''} onChange={(e) => degistir({ modelGrubuSira: Number(e.target.value) })} aria-label="Model grubu">
                          {gruplar.map((g) => (
                            <option key={g.sira} value={g.sira}>
                              {g.ad}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className={otomatik ? 'font-semibold' : 'text-hata-yazi'}>
                          {otomatik ? `${otomatik.ad} (kuraldan)` : metin['modelMetni']?.trim() ? 'Hiçbir gruba uymuyor — elle seçin' : '—'}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </fieldset>
          ))}


          <div className="flex gap-3 justify-end border-t border-cizgi pt-4">
            <Dugme tur="ikincil" onClick={onKapat} disabled={bekliyor}>
              Vazgeç
            </Dugme>
            <Dugme type="submit" disabled={bekliyor}>
              {bekliyor ? 'Kaydediliyor…' : id === null ? 'Aracı ekle' : 'Kaydet'}
            </Dugme>
          </div>
        </form>
      </Kart>
    </div>
  )
}
