import { useEffect, useMemo, useState } from 'react'
import { katilimSiniriDurumu, maliyetHesapla, type MaliyetAyarlari } from '../../../domain/maliyet'
import type { PanelAyarlari } from '../../../domain/panel'
import { cagir, hataMesaji } from '../api'
import { Dugme, Kart, Uyari } from '../bilesenler/ui'
import { MaliyetSonucuGoster } from '../bilesenler/maliyet'
import { sayiOku } from '../bicim'

/** Tanımlar > Hesap ayarları: vergi oranları, ÖTV dilimleri, EKP, yeni araca hazır gelen değerler, hesap makinesi, panel hedefleri. */

const girdi = 'h-9 px-2.5 rounded-lg border border-cizgi bg-kart text-yazi text-[13px] outline-none focus:border-vurgu w-full'
const tlMetin = (k: number) => (k / 100).toLocaleString('tr-TR', { maximumFractionDigits: 2 })
const yuzdeMetin = (o: number) => (o * 100).toLocaleString('tr-TR', { maximumFractionDigits: 4 })
function sayi(s: string): number | null {
  const n = sayiOku(s)
  return n === null || Number.isNaN(n) ? null : n
}

type OranAlani = 'kdv' | 'noter' | 'katilimSiniri' | 'ustOran' | 'varsayilanPerakendePrimi' | 'varsayilanBayiKalitePrimi' | 'varsayilanRisturn'
type TlAlani = 'ekpKurus' | 'varsayilanMusavirlikKurus'
const ORANLAR: [OranAlani, string][] = [
  ['kdv', 'KDV oranı'],
  ['noter', 'Noter oranı (kasko üzerinden)'],
  ['katilimSiniri', 'Katılımın matrahtan düşülebilecek sınırı'],
  ['ustOran', 'Son dilimin üstü ÖTV oranı'],
  ['varsayilanPerakendePrimi', 'Yeni araçta perakende primi'],
  ['varsayilanBayiKalitePrimi', 'Yeni araçta bayi kalite primi'],
  ['varsayilanRisturn', 'Yeni araçta risturn']
]
const TUTARLAR: [TlAlani, string][] = [
  ['ekpKurus', 'EKP (tüm araçlarda)'],
  ['varsayilanMusavirlikKurus', 'Yeni araçta müşavirlik']
]

function MaliyetAyarFormu({ ayar, onKaydedildi }: { ayar: MaliyetAyarlari; onKaydedildi: (a: MaliyetAyarlari) => void }) {
  const ilk = () => ({
    oran: Object.fromEntries(ORANLAR.map(([k]) => [k, yuzdeMetin(ayar[k])])) as Record<OranAlani, string>,
    tl: Object.fromEntries(TUTARLAR.map(([k]) => [k, tlMetin(ayar[k])])) as Record<TlAlani, string>,
    dilim: ayar.dilimler.map((d) => ({ sinir: tlMetin(d.sinirKurus), oran: yuzdeMetin(d.oran) }))
  })
  const [f, setF] = useState(ilk)
  const [mesaj, setMesaj] = useState<{ tur: 'hata' | 'ok'; metin: string } | null>(null)

  async function kaydet() {
    setMesaj(null)
    const a = { ...ayar }
    for (const [k, ad] of ORANLAR) {
      const n = sayi(f.oran[k])
      if (n === null) return setMesaj({ tur: 'hata', metin: `"${ad}" geçerli bir yüzde değil.` })
      a[k] = n / 100
    }
    for (const [k, ad] of TUTARLAR) {
      const n = sayi(f.tl[k])
      if (n === null) return setMesaj({ tur: 'hata', metin: `"${ad}" geçerli bir tutar değil.` })
      a[k] = Math.round(n * 100)
    }
    const dilimler = []
    for (const [i, d] of f.dilim.entries()) {
      const s = sayi(d.sinir)
      const o = sayi(d.oran)
      if (s === null || o === null) return setMesaj({ tur: 'hata', metin: `${i + 1}. ÖTV diliminde sınır ve oran sayı olmalı.` })
      dilimler.push({ sinirKurus: Math.round(s * 100), oran: o / 100 })
    }
    a.dilimler = dilimler
    try {
      onKaydedildi(await cagir('ayar:maliyetKaydet', a))
      setMesaj({ tur: 'ok', metin: 'Kaydedildi. Vergi oranları, dilimler ve EKP tüm araçlara uygulanır; prim oranları ve müşavirlik yalnızca yeni araçlara hazır gelir.' })
    } catch (e) {
      setMesaj({ tur: 'hata', metin: hataMesaji(e) })
    }
  }

  return (
    <Kart className="flex-[1_1_420px] flex flex-col gap-3">
      <div>
        <h2 className="text-base font-semibold m-0">Maliyet ve ÖTV ayarları</h2>
        <p className="text-[13px] text-soluk mt-1 mb-0">
          Vergi oranları, ÖTV dilimleri ve EKP tüm araçların hesabına uygulanır. "Yeni araçta" yazan değerler yalnızca yeni
          eklenen ve Excel'den gelen araçlara hazır gelir; aracın kendi değeri araç formundan değiştirilir.
        </p>
      </div>
      {mesaj && <Uyari tur={mesaj.tur}>{mesaj.metin}</Uyari>}
      <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-[13px]">
        {ORANLAR.map(([k, ad]) => (
          <label key={k} className="flex flex-col gap-1">
            <span>{ad} (%)</span>
            <input className={girdi} inputMode="decimal" value={f.oran[k]} onChange={(e) => setF({ ...f, oran: { ...f.oran, [k]: e.target.value } })} />
          </label>
        ))}
        {TUTARLAR.map(([k, ad]) => (
          <label key={k} className="flex flex-col gap-1">
            <span>{ad} (TL)</span>
            <input className={girdi} inputMode="decimal" value={f.tl[k]} onChange={(e) => setF({ ...f, tl: { ...f.tl, [k]: e.target.value } })} />
          </label>
        ))}
      </div>
      <div className="text-[13px] font-semibold mt-1">ÖTV dilimleri (matrah bu tutara kadar → oran)</div>
      {f.dilim.map((d, i) => (
        <div key={i} className="flex gap-2 items-center text-[13px]">
          <span className="w-5 text-soluk">{i + 1}</span>
          <input className={girdi} inputMode="decimal" aria-label={`${i + 1}. dilim sınırı (TL)`} value={d.sinir} onChange={(e) => setF({ ...f, dilim: f.dilim.map((x, j) => (j === i ? { ...x, sinir: e.target.value } : x)) })} />
          <span className="text-soluk">TL →</span>
          <input className={`${girdi} w-24`} inputMode="decimal" aria-label={`${i + 1}. dilim oranı (%)`} value={d.oran} onChange={(e) => setF({ ...f, dilim: f.dilim.map((x, j) => (j === i ? { ...x, oran: e.target.value } : x)) })} />
          <span className="text-soluk">%</span>
          <button type="button" className="h-9 px-2.5 rounded-lg border border-cizgi text-[12px] hover:bg-iz" onClick={() => setF({ ...f, dilim: f.dilim.filter((_, j) => j !== i) })} disabled={f.dilim.length === 1}>
            Kaldır
          </button>
        </div>
      ))}
      <p className="text-xs text-soluk m-0">Satış tarafında eşikler ÖTV dahil kullanılır (sınır × (1 + oran)), dosyadaki gibi.</p>
      <div className="flex gap-2">
        <Dugme tur="ikincil" onClick={() => setF({ ...f, dilim: [...f.dilim, { sinir: '', oran: '' }] })}>
          Dilim ekle
        </Dugme>
        <Dugme onClick={() => void kaydet()}>Kaydet</Dugme>
      </div>
    </Kart>
  )
}

const ORNEK = {
  alis: '1.198.958', katilim: '119.895,80', at: '2.349.600', kasko: '3.308.200', mtv: '6.014', musavirlik: '5.150',
  perakende: '3', bayi: '1', risturn: '1,5', elle: ''
}

function HesapMakinesi({ ayar }: { ayar: MaliyetAyarlari }) {
  const bos = () => ({
    alis: '', katilim: '', at: '', kasko: '', mtv: '', musavirlik: tlMetin(ayar.varsayilanMusavirlikKurus),
    perakende: yuzdeMetin(ayar.varsayilanPerakendePrimi), bayi: yuzdeMetin(ayar.varsayilanBayiKalitePrimi),
    risturn: yuzdeMetin(ayar.varsayilanRisturn), elle: ''
  })
  const [g, setG] = useState(bos)
  const kurus = (s: string) => {
    const n = sayi(s)
    return n === null ? null : Math.round(n * 100)
  }
  const r = useMemo(
    () =>
      maliyetHesapla(
        {
          alisKurus: kurus(g.alis),
          katilimKurus: kurus(g.katilim),
          anahtarTeslimKurus: kurus(g.at),
          kaskoKurus: kurus(g.kasko),
          mtvKurus: kurus(g.mtv),
          musavirlikKurus: kurus(g.musavirlik),
          perakendePrimiYuzde: sayi(g.perakende),
          bayiKalitePrimiYuzde: sayi(g.bayi),
          risturnYuzde: sayi(g.risturn),
          otvOraniElle: sayi(g.elle)
        },
        ayar
      ),
    [g, ayar]
  )
  const alanlar: [keyof typeof g, string][] = [
    ['alis', 'Fatura tutarı = Nissan alış'],
    ['katilim', 'Toplam katılım (kalemler + PO)'],
    ['at', 'Anahtar teslim fiyatı'],
    ['kasko', 'Kasko değeri'],
    ['mtv', 'MTV'],
    ['musavirlik', 'Müşavirlik'],
    ['perakende', 'Perakende primi (%)'],
    ['bayi', 'Bayi kalite primi (%)'],
    ['risturn', 'Risturn (%)'],
    ['elle', 'ÖTV oranı elle (%)']
  ]
  return (
    <Kart className="flex-[1_1_520px] flex flex-col gap-3">
      <div className="flex justify-between items-start gap-2">
        <div>
          <h2 className="text-base font-semibold m-0">Hesap makinesi</h2>
          <p className="text-[13px] text-soluk mt-1 mb-0">Bir araç kaydetmeden hesabı deneyin. Sonuçlar Excel dosyasıyla kuruşu kuruşuna aynıdır.</p>
        </div>
        <Dugme tur="ikincil" onClick={() => setG(ORNEK)}>
          Örnek değerler
        </Dugme>
      </div>
      <div className="flex flex-wrap gap-4">
        <div className="flex-[1_1_220px] grid grid-cols-1 gap-2 text-[13px]">
          {alanlar.map(([k, ad]) => (
            <label key={k} className="flex flex-col gap-1">
              <span>{ad}</span>
              <input className={girdi} inputMode="decimal" value={g[k]} onChange={(e) => setG({ ...g, [k]: e.target.value })} />
            </label>
          ))}
        </div>
        <div className="flex-[1_1_260px] flex flex-col gap-2">
          {(() => {
            const sinir = katilimSiniriDurumu(kurus(g.alis), kurus(g.katilim) ?? 0, ayar)
            return sinir && <Uyari tur={sinir.tur === 'asti' ? 'hata' : sinir.tur === 'sinirda' ? 'ok' : 'bilgi'}>{sinir.metin}</Uyari>
          })()}
          <MaliyetSonucuGoster r={r} tam />
        </div>
      </div>
    </Kart>
  )
}

function PanelAyarFormu() {
  const [a, setA] = useState<PanelAyarlari | null>(null)
  const [f, setF] = useState({ hedef: '', alt: '', bod: '' })
  const [mesaj, setMesaj] = useState<{ tur: 'hata' | 'ok'; metin: string } | null>(null)
  useEffect(() => {
    cagir('ayar:panel')
      .then((x) => (setA(x), setF({ hedef: String(x.genelHedef), alt: yuzdeMetin(x.altunizadePay), bod: yuzdeMetin(x.bodrumPay) })))
      .catch((e) => setMesaj({ tur: 'hata', metin: hataMesaji(e) }))
  }, [])
  if (!a) return null
  return (
    <Kart className="flex-[1_1_320px] flex flex-col gap-3">
      <h2 className="text-base font-semibold m-0">Stok yönetim paneli</h2>
      {mesaj && <Uyari tur={mesaj.tur}>{mesaj.metin}</Uyari>}
      <div className="grid grid-cols-3 gap-2 text-[13px]">
        <label className="flex flex-col gap-1">
          <span>Genel hedef</span>
          <input className={girdi} inputMode="numeric" value={f.hedef} onChange={(e) => setF({ ...f, hedef: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1">
          <span>Altunizade payı (%)</span>
          <input className={girdi} inputMode="decimal" value={f.alt} onChange={(e) => setF({ ...f, alt: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1">
          <span>Bodrum payı (%)</span>
          <input className={girdi} inputMode="decimal" value={f.bod} onChange={(e) => setF({ ...f, bod: e.target.value })} />
        </label>
      </div>
      <label className="flex items-center gap-2 text-[13px]">
        <input type="checkbox" checked={a.sadeceUstBolum} onChange={(e) => setA({ ...a, sadeceUstBolum: e.target.checked })} />
        Yalnızca üst bölümü (devir) say — Excel'deki gibi
      </label>
      <div>
        <Dugme
          onClick={async () => {
            const h = sayi(f.hedef)
            const al = sayi(f.alt)
            const bo = sayi(f.bod)
            if (h === null || al === null || bo === null || !Number.isInteger(h)) return setMesaj({ tur: 'hata', metin: 'Hedef tam sayı, paylar yüzde olmalı.' })
            try {
              setA(await cagir('ayar:panelKaydet', { ...a, genelHedef: h, altunizadePay: al / 100, bodrumPay: bo / 100 }))
              setMesaj({ tur: 'ok', metin: 'Kaydedildi.' })
            } catch (e) {
              setMesaj({ tur: 'hata', metin: hataMesaji(e) })
            }
          }}
        >
          Kaydet
        </Dugme>
      </div>
    </Kart>
  )
}

export function HesapAyarlari() {
  const [ayar, setAyar] = useState<MaliyetAyarlari | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  useEffect(() => {
    cagir('ayar:maliyet').then(setAyar).catch((e) => setHata(hataMesaji(e)))
  }, [])
  if (hata) return <Uyari tur="hata">{hata}</Uyari>
  if (!ayar) return null
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-4 items-start">
        <MaliyetAyarFormu key={JSON.stringify(ayar)} ayar={ayar} onKaydedildi={setAyar} />
        <HesapMakinesi ayar={ayar} />
      </div>
      <div className="flex flex-wrap gap-4 items-start">
        <PanelAyarFormu />
      </div>
    </div>
  )
}
