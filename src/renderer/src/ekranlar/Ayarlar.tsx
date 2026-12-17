import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import type {
  AuthDurum,
  AySonuKaydi,
  DanismanTanimi,
  KuralOnizleme,
  ModelGrubuTanimi,
  PrimKalemiTanimi,
  UygulamaAyarlari,
  UygulamaBilgi,
  YedekBilgi
} from '@shared/ipc'
import { SUBE_ADI, type ModelKurali } from '@shared/arac'
import { modelGrubuBul } from '../../../domain/modelGrubu'
import { donemAdi } from '../../../domain/donem'
import { cagir, hataMesaji } from '../api'
import { Alan, Dugme, Kart, Uyari } from '../bilesenler/ui'
import { paraBicim, tarihBicim } from '../bicim'
import { HesapAyarlari } from './HesapAyarlari'

/** Tanımlar ve Ayarlar (IS-KURALLARI §13). Hiçbir kayıt silinmez; yeniden adlandırmada eski ad tanınmaya devam eder. */

type Mesaj = { tur: 'hata' | 'ok'; metin: string } | null
const boyutBicim = (b: number) => `${(b / 1024).toLocaleString('tr-TR', { maximumFractionDigits: 0 })} KB`

function useMesaj() {
  const [mesaj, setMesaj] = useState<Mesaj>(null)
  async function dene<T>(fn: () => Promise<T>, basari?: (t: T) => string | void): Promise<T | undefined> {
    setMesaj(null)
    try {
      const t = await fn()
      const m = basari?.(t)
      if (m) setMesaj({ tur: 'ok', metin: m })
      return t
    } catch (e) {
      setMesaj({ tur: 'hata', metin: hataMesaji(e) })
      return undefined
    }
  }
  return { mesaj, setMesaj, dene, uyari: mesaj && <Uyari tur={mesaj.tur}>{mesaj.metin}</Uyari> }
}

function Th({ children, sag }: { children?: ReactNode; sag?: boolean }) {
  return (
    <th scope="col" className={`px-2.5 py-2 border-b border-cizgi text-[11px] font-semibold text-soluk uppercase tracking-wide ${sag ? 'text-right' : 'text-left'}`}>
      {children}
    </th>
  )
}
const td = 'px-2.5 py-2 border-b border-cizgi align-middle'
const girdi = 'h-9 px-2.5 rounded-lg border border-cizgi bg-kart text-yazi text-[13px] outline-none focus:border-vurgu'
const kucukDugme = 'h-8 px-2.5 rounded-lg border border-cizgi bg-kart text-[12px] hover:bg-iz disabled:opacity-50'

/** Satır içinde ad düzenleme */
function AdDuzenle({ ad, onKaydet, etiket }: { ad: string; onKaydet: (yeni: string) => Promise<unknown>; etiket: string }) {
  const [acik, setAcik] = useState(false)
  const [deger, setDeger] = useState(ad)
  if (!acik)
    return (
      <div className="flex items-center gap-2">
        <span className="font-medium">{ad}</span>
        <button type="button" className={kucukDugme} onClick={() => (setDeger(ad), setAcik(true))} aria-label={`${ad} ${etiket} düzenle`}>
          Düzenle
        </button>
      </div>
    )
  return (
    <form
      className="flex items-center gap-1.5"
      onSubmit={async (e) => {
        e.preventDefault()
        if ((await onKaydet(deger)) !== undefined) setAcik(false)
      }}
    >
      <input className={`${girdi} w-56`} autoFocus value={deger} onChange={(e) => setDeger(e.target.value)} aria-label={`${etiket} adı`} />
      <button type="submit" className={kucukDugme} disabled={!deger.trim() || deger.trim() === ad}>
        Kaydet
      </button>
      <button type="button" className={kucukDugme} onClick={() => setAcik(false)}>
        Vazgeç
      </button>
    </form>
  )
}

// ---------------- Danışmanlar ----------------

function Danismanlar() {
  const [liste, setListe] = useState<DanismanTanimi[]>([])
  const [rapor, setRapor] = useState<number[]>([])
  const [yeni, setYeni] = useState('')
  const { dene, uyari } = useMesaj()

  const yukle = (l: DanismanTanimi[]) => {
    setListe(l)
    setRapor(l.filter((d) => d.raporSirasi !== null).sort((a, b) => a.raporSirasi! - b.raporSirasi!).map((d) => d.id))
  }
  useEffect(() => {
    void dene(() => cagir('tanim:danismanlar')).then((l) => l && yukle(l))
  }, [])

  const ad = (id: number) => liste.find((d) => d.id === id)?.ad ?? ''
  const kayitli = liste.filter((d) => d.raporSirasi !== null).sort((a, b) => a.raporSirasi! - b.raporSirasi!).map((d) => d.id)
  const raporDegisti = kayitli.join(',') !== rapor.join(',')
  const tasi = (i: number, yon: -1 | 1) => {
    const r = [...rapor]
    const j = i + yon
    if (j < 0 || j >= r.length) return
    ;[r[i], r[j]] = [r[j]!, r[i]!]
    setRapor(r)
  }

  return (
    <div className="flex flex-wrap gap-4 items-start">
      <Kart className="flex-[1_1_320px] flex flex-col gap-3">
        <div>
          <h2 className="text-base font-semibold m-0">Rapor sütunları (Altunizade)</h2>
          <p className="text-[13px] text-soluk mt-1 mb-0">Aylık rapordaki danışman sütunları bu sırayla gelir. Excel'deki "Danışman Listesi"nin yerini alır.</p>
        </div>
        <ol className="m-0 p-0 list-none flex flex-col gap-1.5">
          {rapor.map((id, i) => (
            <li key={id} className="flex items-center gap-2 bg-zemin rounded-xl px-3 py-1.5 text-[13px]">
              <span className="w-5 text-soluk tabular-nums">{i + 1}</span>
              <span className="grow font-medium">{ad(id)}</span>
              <button type="button" className={kucukDugme} onClick={() => tasi(i, -1)} disabled={i === 0} aria-label={`${ad(id)} yukarı`}>
                ↑
              </button>
              <button type="button" className={kucukDugme} onClick={() => tasi(i, 1)} disabled={i === rapor.length - 1} aria-label={`${ad(id)} aşağı`}>
                ↓
              </button>
              <button type="button" className={kucukDugme} onClick={() => setRapor(rapor.filter((x) => x !== id))} aria-label={`${ad(id)} rapordan çıkar`}>
                Çıkar
              </button>
            </li>
          ))}
          {rapor.length === 0 && <li className="text-[13px] text-soluk">Listede danışman yok.</li>}
        </ol>
        <label className="flex items-center gap-2 text-[13px]">
          <span className="text-soluk">Rapora ekle</span>
          <select
            value=""
            onChange={(e) => e.target.value && setRapor([...rapor, Number(e.target.value)])}
            className={girdi}
          >
            <option value="">Seçin…</option>
            {liste
              .filter((d) => d.aktif && !rapor.includes(d.id))
              .map((d) => (
                <option key={d.id} value={d.id}>
                  {d.ad}
                </option>
              ))}
          </select>
        </label>
        <div className="flex gap-2">
          <Dugme disabled={!raporDegisti} onClick={() => void dene(() => cagir('tanim:raporListesi', { idler: rapor }), (l) => (yukle(l), 'Rapor sütunları kaydedildi.'))}>
            Sırayı kaydet
          </Dugme>
          <Dugme tur="ikincil" disabled={!raporDegisti} onClick={() => setRapor(kayitli)}>
            Geri al
          </Dugme>
        </div>
      </Kart>

      <Kart className="flex-[2_1_520px] min-w-0 flex flex-col gap-3">
        <h2 className="text-base font-semibold m-0">Danışmanlar</h2>
        {uyari}
        <div className="overflow-auto">
          <table className="w-full text-[13px] border-separate border-spacing-0">
            <thead>
              <tr>
                <Th>Ad</Th>
                <Th sag>Altunizade</Th>
                <Th sag>Bodrum</Th>
                <Th>Durum</Th>
                <Th>Eski adlar</Th>
              </tr>
            </thead>
            <tbody>
              {liste.map((d) => (
                <tr key={d.id} className={d.aktif ? '' : 'opacity-60'}>
                  <td className={td}>
                    <AdDuzenle
                      ad={d.ad}
                      etiket="danışman"
                      onKaydet={(yeniAd) => dene(() => cagir('tanim:danismanKaydet', { id: d.id, ad: yeniAd, aktif: d.aktif }), (l) => (yukle(l), 'Ad güncellendi.'))}
                    />
                  </td>
                  <td className={`${td} text-right tabular-nums`}>{d.araclar.altunizade}</td>
                  <td className={`${td} text-right tabular-nums`}>{d.araclar.bodrum}</td>
                  <td className={td}>
                    <button
                      type="button"
                      className={kucukDugme}
                      onClick={() => void dene(() => cagir('tanim:danismanKaydet', { id: d.id, ad: d.ad, aktif: !d.aktif }), (l) => (yukle(l), d.aktif ? 'Pasife alındı.' : 'Aktif edildi.'))}
                    >
                      {d.aktif ? 'Aktif · pasife al' : 'Pasif · aktif et'}
                    </button>
                  </td>
                  <td className={`${td} text-soluk`}>{d.eskiAdlar.join(', ') || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-soluk m-0">Sayılar satış + opsiyon. Eski adlar Excel ve Bodrum dosyalarında görülürse bu danışmana bağlanır.</p>
        <form
          className="flex items-end gap-2"
          onSubmit={async (e: FormEvent) => {
            e.preventDefault()
            const l = await dene(() => cagir('tanim:danismanKaydet', { id: null, ad: yeni, aktif: true }), () => 'Danışman eklendi.')
            if (l) (yukle(l), setYeni(''))
          }}
        >
          <div className="grow max-w-xs">
            <Alan etiket="Yeni danışman" value={yeni} onChange={(e) => setYeni(e.target.value)} />
          </div>
          <Dugme type="submit" disabled={!yeni.trim()}>
            Ekle
          </Dugme>
        </form>
      </Kart>
    </div>
  )
}

// ---------------- Modeller ve kurallar ----------------

type Taslak = { sira: number; metin: string }

function Modeller() {
  const [gruplar, setGruplar] = useState<ModelGrubuTanimi[]>([])
  const [taslak, setTaslak] = useState<Taslak[]>([])
  const [kayitli, setKayitli] = useState<string>('')
  const [yeniGrup, setYeniGrup] = useState('')
  const [deneme, setDeneme] = useState('')
  const [onizleme, setOnizleme] = useState<KuralOnizleme | null>(null)
  const { dene, uyari } = useMesaj()

  const kurallaraDonustur = (t: Taslak[]): ModelKurali[] =>
    t.map((k) => ({ sira: k.sira, hepsi: k.metin.split(',').map((h) => h.trim()).filter(Boolean) }))
  const yukle = () =>
    dene(() => cagir('tanim:modeller')).then((m) => {
      if (!m) return
      setGruplar(m.gruplar)
      const t = m.kurallar.map((k) => ({ sira: k.sira, metin: k.hepsi.join(', ') }))
      setTaslak(t)
      setKayitli(JSON.stringify(t))
      setOnizleme(null)
    })
  useEffect(() => {
    void yukle()
  }, [])

  const degisti = JSON.stringify(taslak) !== kayitli
  const kurallar = kurallaraDonustur(taslak)
  const denemeSonucu = useMemo(() => {
    if (!deneme.trim()) return null
    const s = modelGrubuBul(deneme, kurallar.filter((k) => k.hepsi.length))
    return s < 0 ? 'Hiçbir gruba uymuyor (araç atlanır)' : (gruplar.find((g) => g.sira === s)?.ad ?? '?')
  }, [deneme, taslak, gruplar])
  const grupAdi = (s: number) => (s < 0 ? 'Eşleşmedi say' : (gruplar.find((g) => g.sira === s)?.ad ?? '?'))
  const guncelle = (i: number, k: Partial<Taslak>) => (setTaslak(taslak.map((t, j) => (j === i ? { ...t, ...k } : t))), setOnizleme(null))
  const tasi = (i: number, yon: -1 | 1) => {
    const j = i + yon
    if (j < 0 || j >= taslak.length) return
    const t = [...taslak]
    ;[t[i], t[j]] = [t[j]!, t[i]!]
    setTaslak(t)
    setOnizleme(null)
  }

  return (
    <div className="flex flex-col gap-4">
      {uyari}
      <div className="flex flex-wrap gap-4 items-start">
        <Kart className="flex-[1_1_360px] flex flex-col gap-3">
          <h2 className="text-base font-semibold m-0">Model grupları</h2>
          <p className="text-[13px] text-soluk m-0">Raporun satırları. Yeni grup en sona eklenir; ad değişikliği geçmiş ay sonu kayıtlarını değiştirmez.</p>
          <table className="w-full text-[13px] border-separate border-spacing-0">
            <thead>
              <tr>
                <Th>Sıra</Th>
                <Th>Ad</Th>
                <Th sag>Araç</Th>
              </tr>
            </thead>
            <tbody>
              {gruplar.map((g) => (
                <tr key={g.sira}>
                  <td className={`${td} text-soluk tabular-nums`}>{g.sira + 1}</td>
                  <td className={td}>
                    <AdDuzenle
                      ad={g.ad}
                      etiket="model grubu"
                      onKaydet={(ad) => dene(() => cagir('tanim:modelGrubuKaydet', { sira: g.sira, ad }), (l) => (setGruplar(l), 'Model grubu güncellendi.'))}
                    />
                  </td>
                  <td className={`${td} text-right tabular-nums`}>{g.aracSayisi}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <form
            className="flex items-end gap-2"
            onSubmit={async (e: FormEvent) => {
              e.preventDefault()
              const l = await dene(() => cagir('tanim:modelGrubuKaydet', { sira: null, ad: yeniGrup }), () => 'Model grubu eklendi. Araçların bu gruba düşmesi için kural ekleyin.')
              if (l) (setGruplar(l), setYeniGrup(''))
            }}
          >
            <div className="grow max-w-xs">
              <Alan etiket="Yeni model grubu" value={yeniGrup} onChange={(e) => setYeniGrup(e.target.value)} />
            </div>
            <Dugme type="submit" disabled={!yeniGrup.trim()}>
              Ekle
            </Dugme>
          </form>
        </Kart>

        <Kart className="flex-[2_1_560px] min-w-0 flex flex-col gap-3">
          <div>
            <h2 className="text-base font-semibold m-0">Eşleştirme kuralları</h2>
            <p className="text-[13px] text-soluk mt-1 mb-0">
              Araç modeli metni yukarıdan aşağı denenir; anahtar kelimelerin hepsini içeren ilk kural grubu belirler. "Eşleşmedi say" kuralı,
              eşleşirse aracı atlar (ör. paketi tanınmayan JUKE başka gruba düşmesin).
            </p>
          </div>
          <div className="flex items-end gap-3 bg-zemin rounded-xl p-3">
            <div className="grow">
              <Alan etiket="Dene: araç modeli metni" placeholder="ör. J12 MY26.5 QASHQAI DESIGNPACK" value={deneme} onChange={(e) => setDeneme(e.target.value)} />
            </div>
            <div className="text-[13px] pb-3 min-w-48">{denemeSonucu && <b>→ {denemeSonucu}</b>}</div>
          </div>
          <div className="flex flex-col gap-1.5">
            {taslak.map((k, i) => (
              <div key={i} className="flex items-center gap-2 text-[13px]">
                <span className="w-6 text-soluk tabular-nums">{i + 1}</span>
                <input
                  className={`${girdi} grow min-w-0`}
                  value={k.metin}
                  onChange={(e) => guncelle(i, { metin: e.target.value })}
                  aria-label={`${i + 1}. kural anahtar kelimeleri`}
                  placeholder="anahtar kelimeler, virgülle"
                />
                <span className="text-soluk">→</span>
                <select className={`${girdi} w-56`} value={k.sira} onChange={(e) => guncelle(i, { sira: Number(e.target.value) })} aria-label={`${i + 1}. kural grubu`}>
                  <option value={-1}>Eşleşmedi say</option>
                  {gruplar.map((g) => (
                    <option key={g.sira} value={g.sira}>
                      {g.ad}
                    </option>
                  ))}
                </select>
                <button type="button" className={kucukDugme} onClick={() => tasi(i, -1)} disabled={i === 0} aria-label={`${i + 1}. kural yukarı`}>
                  ↑
                </button>
                <button type="button" className={kucukDugme} onClick={() => tasi(i, 1)} disabled={i === taslak.length - 1} aria-label={`${i + 1}. kural aşağı`}>
                  ↓
                </button>
                <button type="button" className={kucukDugme} onClick={() => (setTaslak(taslak.filter((_, j) => j !== i)), setOnizleme(null))} aria-label={`${i + 1}. kuralı kaldır`}>
                  Kaldır
                </button>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Dugme tur="ikincil" onClick={() => setTaslak([...taslak, { sira: gruplar.at(-1)?.sira ?? 0, metin: '' }])}>
              Kural ekle
            </Dugme>
            <Dugme tur="ikincil" disabled={!degisti} onClick={() => void dene(() => cagir('tanim:kuralOnizle', { kurallar }), (o) => void setOnizleme(o))}>
              Etkisini gör
            </Dugme>
            <Dugme tur="ikincil" disabled={!degisti} onClick={() => void yukle()}>
              Değişiklikleri at
            </Dugme>
          </div>
          {onizleme && (
            <div className="flex flex-col gap-2 bg-zemin rounded-xl p-3 text-[13px]">
              <div>
                Grubu değişecek araç: <b>{onizleme.degisen.length}</b> · Hiçbir gruba uymayacak: <b>{onizleme.eslesmeyen.length}</b>
                {onizleme.eslesmeyen.length > 0 && ' (kaydedilirse eski gruplarında kalırlar)'}
              </div>
              <div className="max-h-48 overflow-auto">
                {[...onizleme.degisen.map((d) => ({ ...d, yeniAd: grupAdi(d.yeni) })), ...onizleme.eslesmeyen.map((d) => ({ ...d, yeniAd: 'eşleşmiyor' }))].map((d) => (
                  <div key={d.sasi} className="flex gap-2 py-0.5">
                    <span className="text-soluk w-20">{SUBE_ADI[d.sube]}</span>
                    <span className="grow truncate">{d.model}</span>
                    <span className="whitespace-nowrap">
                      {grupAdi(d.eski)} → <b>{d.yeniAd}</b>
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <Dugme onClick={() => void dene(() => cagir('tanim:kurallarKaydet', { kurallar, uygula: true }), (r) => (void yukle(), `Kurallar kaydedildi; ${r.guncellenen} aracın grubu güncellendi.`))}>
                  Kaydet ve araçlara uygula
                </Dugme>
                <Dugme tur="ikincil" onClick={() => void dene(() => cagir('tanim:kurallarKaydet', { kurallar, uygula: false }), () => (void yukle(), 'Kurallar kaydedildi; yalnızca bundan sonraki aktarımlarda kullanılır.'))}>
                  Yalnızca kaydet
                </Dugme>
              </div>
            </div>
          )}
        </Kart>
      </div>
    </div>
  )
}

// ---------------- Prim kalemleri ----------------

function PrimKalemleri() {
  const [liste, setListe] = useState<PrimKalemiTanimi[]>([])
  const { dene, uyari } = useMesaj()
  useEffect(() => {
    void dene(() => cagir('tanim:primler')).then((l) => l && setListe(l))
  }, [])
  return (
    <Kart className="flex flex-col gap-3">
      <div>
        <h2 className="text-base font-semibold m-0">Prim kalemleri</h2>
        <p className="text-[13px] text-soluk mt-1 mb-0">
          Excel'deki prim sütun başlıklarından gelir. Bir kalemin adını başka bir kalemin adı yaparsanız ikisi birleşir (aynı araçtaki tutarlar toplanır). Eski
          başlık sonraki Excel aktarımlarında da bu kaleme gider.
        </p>
      </div>
      {uyari}
      <table className="w-full text-[13px] border-separate border-spacing-0">
        <thead>
          <tr>
            <Th>Kalem</Th>
            <Th sag>Araç</Th>
            <Th sag>Toplam</Th>
            <Th>Eski adlar</Th>
          </tr>
        </thead>
        <tbody>
          {liste.map((p) => (
            <tr key={p.id}>
              <td className={td}>
                <AdDuzenle
                  ad={p.ad}
                  etiket="prim kalemi"
                  onKaydet={(ad) =>
                    dene(
                      () => cagir('tanim:primAdDegistir', { id: p.id, ad }),
                      (l) => (setListe(l), liste.some((x) => x.ad === ad.trim() && x.id !== p.id) ? `"${p.ad}" ile "${ad.trim()}" birleştirildi.` : 'Ad güncellendi.')
                    )
                  }
                />
              </td>
              <td className={`${td} text-right tabular-nums`}>{p.aracSayisi}</td>
              <td className={`${td} text-right tabular-nums`}>{paraBicim(p.toplamKurus)}</td>
              <td className={`${td} text-soluk`}>{p.eskiAdlar.join(', ') || '—'}</td>
            </tr>
          ))}
          {liste.length === 0 && (
            <tr>
              <td className={`${td} text-soluk`} colSpan={4}>
                Henüz prim kalemi yok.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </Kart>
  )
}

// ---------------- Ay sonu kayıtları ----------------

function AySonlari() {
  const [liste, setListe] = useState<AySonuKaydi[]>([])
  const [onay, setOnay] = useState<string | null>(null)
  const { dene, uyari } = useMesaj()
  useEffect(() => {
    void dene(() => cagir('rapor:aySonlari')).then((l) => l && setListe(l))
  }, [])
  return (
    <Kart className="flex flex-col gap-3 max-w-2xl">
      <div>
        <h2 className="text-base font-semibold m-0">Ay sonu kayıtları</h2>
        <p className="text-[13px] text-soluk mt-1 mb-0">Raporlar'daki "Ayı kapat" ile oluşur. Yanlış kapatılan ay geri alınabilir; içeriği işlem kaydında saklanır.</p>
      </div>
      {uyari}
      {liste.length === 0 && <p className="text-[13px] text-soluk m-0">Kapatılmış ay yok.</p>}
      {liste.map((a) => (
        <div key={a.donem} className="flex items-center gap-3 text-[13px] border-b border-cizgi py-2">
          <span className="font-semibold w-40">{donemAdi(a.donem)}</span>
          <span className="grow text-soluk">Kapanış: {tarihBicim(a.zaman, true)}</span>
          {onay === a.donem ? (
            <>
              <span className="text-hata-yazi">Geri alınsın mı?</span>
              <button
                type="button"
                className={kucukDugme}
                onClick={() => void dene(() => cagir('rapor:aySonuGeriAl', { donem: a.donem }), (l) => (setListe(l), setOnay(null), `${donemAdi(a.donem)} ay sonu geri alındı.`))}
              >
                Evet, geri al
              </button>
              <button type="button" className={kucukDugme} onClick={() => setOnay(null)}>
                Vazgeç
              </button>
            </>
          ) : (
            <button type="button" className={kucukDugme} onClick={() => setOnay(a.donem)}>
              Geri al
            </button>
          )}
        </div>
      ))}
    </Kart>
  )
}

// ---------------- Uygulama ----------------

function Genel({ bilgi }: { bilgi: UygulamaBilgi | null }) {
  const [a, setA] = useState<UygulamaAyarlari | null>(null)
  const [kayitli, setKayitli] = useState('')
  const { dene, uyari } = useMesaj()
  const tasima = useMesaj()
  const [tasiOnay, setTasiOnay] = useState(false)
  useEffect(() => {
    void dene(() => cagir('ayar:uygulama')).then((x) => x && (setA(x), setKayitli(JSON.stringify(x))))
  }, [])
  if (!a) return null
  return (
    <div className="flex flex-wrap gap-4 items-start">
      <Kart className="flex-[1_1_320px] flex flex-col gap-3.5">
        <h2 className="text-base font-semibold m-0">Genel</h2>
        {uyari}
        <Alan etiket="Firma adı (rapor künyesinde)" value={a.firmaAdi} onChange={(e) => setA({ ...a, firmaAdi: e.target.value })} />
        <Alan
          etiket="Saklanacak otomatik yedek sayısı (5–365)"
          type="number"
          min={5}
          max={365}
          value={a.yedekSaklama}
          onChange={(e) => setA({ ...a, yedekSaklama: Number(e.target.value) })}
        />
        <Alan
          etiket="Hareketsiz kalınca oturumu kapat (dakika, 0 = kapalı)"
          type="number"
          min={0}
          max={480}
          value={a.kilitDakika}
          onChange={(e) => setA({ ...a, kilitDakika: Number(e.target.value) })}
        />
        <Dugme
          disabled={JSON.stringify(a) === kayitli}
          onClick={() => void dene(() => cagir('ayar:uygulamaKaydet', a), (x) => (setA(x), setKayitli(JSON.stringify(x)), 'Kaydedildi. Oturum kilidi bir sonraki girişte uygulanır.'))}
        >
          Kaydet
        </Dugme>
      </Kart>
      <Kart className="flex-[1_1_380px] flex flex-col gap-3">
        <h2 className="text-base font-semibold m-0">Veri klasörü</h2>
        <div className="text-[13px] break-all">{bilgi?.veriKlasoru}</div>
        {/onedrive|dropbox|google drive|icloud/i.test(bilgi?.veriKlasoru ?? '') && (
          <Uyari tur="hata">Veri klasörü bir eşitleme klasöründe. Açık veritabanı eşitlenirken bozulabilir; eşitlenmeyen bir klasöre taşıyın.</Uyari>
        )}
        <p className="text-[13px] text-soluk m-0">
          Taşıma: veritabanı, görseller ve yedekler seçilen klasöre kopyalanır, uygulama yeniden başlar. Eski klasöre dokunulmaz; çalıştığını gördükten sonra
          silebilirsiniz.
        </p>
        {tasima.uyari}
        {tasiOnay ? (
          <div className="flex gap-2">
            <Dugme onClick={() => void tasima.dene(() => cagir('veri:klasorTasi'), (r) => (r ? `Taşındı: ${r.klasor}. Uygulama yeniden başlıyor…` : setTasiOnay(false)))}>
              Klasör seç ve taşı
            </Dugme>
            <Dugme tur="ikincil" onClick={() => setTasiOnay(false)}>
              Vazgeç
            </Dugme>
          </div>
        ) : (
          <Dugme tur="ikincil" onClick={() => setTasiOnay(true)}>
            Veri klasörünü taşı
          </Dugme>
        )}
      </Kart>
    </div>
  )
}

function Yedekler({ saklama }: { saklama: number | null }) {
  const [liste, setListe] = useState<YedekBilgi[]>([])
  const [onay, setOnay] = useState<string | null>(null)
  const { dene, uyari } = useMesaj()
  const yenile = () => dene(() => cagir('yedek:liste')).then((l) => l && setListe(l))
  useEffect(() => {
    void yenile()
  }, [])
  return (
    <Kart className="flex-[2_1_480px] flex flex-col gap-3.5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-base font-semibold m-0">Yedekler</h2>
          <p className="text-[13px] text-soluk mt-1 mb-0">
            Açılış, kapanış, Bodrum okuma ve geri yükleme öncesinde otomatik yedek alınır{saklama ? `; son ${saklama} yedek saklanır` : ''}.
          </p>
        </div>
        <Dugme tur="ikincil" onClick={() => void dene(() => cagir('yedek:al'), (y) => (void yenile(), `Yedek alındı: ${y.dosya}`))}>
          Şimdi yedek al
        </Dugme>
      </div>
      {uyari}
      <div className="flex flex-col divide-y divide-cizgi text-[13px] max-h-80 overflow-auto">
        {liste.length === 0 && <div className="py-3 text-soluk">Henüz yedek yok.</div>}
        {liste.map((y) => (
          <div key={y.dosya} className="flex items-center justify-between gap-3 py-2">
            <span className="font-medium">{tarihBicim(y.tarih.slice(0, 19).replace('T', ' '), true)}</span>
            <span className="text-soluk grow">
              {y.dosya} · {boyutBicim(y.boyut)}
            </span>
            {onay === y.dosya ? (
              <span className="flex items-center gap-1.5">
                <span className="text-hata-yazi">Şimdiki veriler bu yedekle değişir (önce yedeklenir).</span>
                <button
                  type="button"
                  className={kucukDugme}
                  onClick={() => void dene(() => cagir('yedek:geriYukle', { dosya: y.dosya }), () => 'Geri yüklendi; uygulama yeniden başlıyor…')}
                >
                  Geri yükle
                </button>
                <button type="button" className={kucukDugme} onClick={() => setOnay(null)}>
                  Vazgeç
                </button>
              </span>
            ) : (
              <button type="button" className={kucukDugme} onClick={() => setOnay(y.dosya)}>
                Geri yükle…
              </button>
            )}
          </div>
        ))}
      </div>
    </Kart>
  )
}

function Hesap({ onOturum }: { onOturum: (d: AuthDurum) => void }) {
  const [ad, setAd] = useState('')
  const [adSifre, setAdSifre] = useState('')
  const [eski, setEski] = useState('')
  const [yeni, setYeni] = useState('')
  const [tekrar, setTekrar] = useState('')
  const adM = useMesaj()
  const sifreM = useMesaj()
  return (
    <div className="flex flex-wrap gap-4 items-start">
      <Kart className="flex-[1_1_320px]">
        <form
          className="flex flex-col gap-3.5"
          noValidate
          onSubmit={async (e: FormEvent) => {
            e.preventDefault()
            const d = await adM.dene(() => cagir('auth:kullaniciAdiDegistir', { kullaniciAdi: ad, sifre: adSifre }), () => 'Kullanıcı adı değiştirildi.')
            if (d) (onOturum(d), setAd(''), setAdSifre(''))
          }}
        >
          <h2 className="text-base font-semibold m-0">Kullanıcı adı değiştir</h2>
          {adM.uyari}
          <Alan etiket="Yeni kullanıcı adı" autoComplete="username" value={ad} onChange={(e) => setAd(e.target.value)} />
          <Alan etiket="Şifre" type="password" autoComplete="current-password" value={adSifre} onChange={(e) => setAdSifre(e.target.value)} />
          <Dugme type="submit" disabled={!ad.trim() || !adSifre}>
            Değiştir
          </Dugme>
        </form>
      </Kart>
      <Kart className="flex-[1_1_320px]">
        <form
          className="flex flex-col gap-3.5"
          noValidate
          onSubmit={async (e: FormEvent) => {
            e.preventDefault()
            if (yeni !== tekrar) return sifreM.setMesaj({ tur: 'hata', metin: 'Yeni şifreler aynı değil.' })
            const r = await sifreM.dene(() => cagir('auth:sifreDegistir', { eskiSifre: eski, yeniSifre: yeni }), () => 'Şifre değiştirildi.')
            if (r) (setEski(''), setYeni(''), setTekrar(''))
          }}
        >
          <h2 className="text-base font-semibold m-0">Şifre değiştir</h2>
          {sifreM.uyari}
          <Alan etiket="Mevcut şifre" type="password" autoComplete="current-password" value={eski} onChange={(e) => setEski(e.target.value)} />
          <Alan etiket="Yeni şifre" type="password" autoComplete="new-password" value={yeni} onChange={(e) => setYeni(e.target.value)} />
          <Alan etiket="Yeni şifre (tekrar)" type="password" autoComplete="new-password" value={tekrar} onChange={(e) => setTekrar(e.target.value)} />
          <Dugme type="submit" disabled={!eski || !yeni || !tekrar}>
            Şifreyi değiştir
          </Dugme>
        </form>
      </Kart>
    </div>
  )
}

const SEKMELER = [
  ['danisman', 'Danışmanlar'],
  ['model', 'Modeller ve kurallar'],
  ['prim', 'Prim kalemleri'],
  ['maliyet', 'Hesap ayarları'],
  ['aysonu', 'Ay sonu kayıtları'],
  ['uygulama', 'Uygulama ve yedekler'],
  ['hesap', 'Kullanıcı']
] as const
type Sekme = (typeof SEKMELER)[number][0]

export function Ayarlar({ bilgi, onOturum }: { bilgi: UygulamaBilgi | null; onOturum: (d: AuthDurum) => void }) {
  const [sekme, setSekme] = useState<Sekme>('danisman')
  const [saklama, setSaklama] = useState<number | null>(null)
  useEffect(() => {
    cagir('ayar:uygulama')
      .then((a) => setSaklama(a.yedekSaklama))
      .catch(() => {})
  }, [sekme])
  return (
    <>
      <div className="px-1">
        <div className="text-[13px] text-soluk">Veri</div>
        <h1 className="font-rakam text-[32px] font-bold m-0">Tanımlar ve Ayarlar</h1>
      </div>
      <div className="flex flex-wrap bg-iz rounded-xl p-1 gap-1 self-start" role="tablist" aria-label="Ayar bölümleri">
        {SEKMELER.map(([k, ad]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={sekme === k}
            onClick={() => setSekme(k)}
            className={`h-9 px-3.5 rounded-[10px] text-[13px] ${sekme === k ? 'bg-kart shadow-sm font-semibold text-yazi' : 'text-soluk'}`}
          >
            {ad}
          </button>
        ))}
      </div>
      {sekme === 'danisman' && <Danismanlar />}
      {sekme === 'model' && <Modeller />}
      {sekme === 'prim' && <PrimKalemleri />}
      {sekme === 'maliyet' && <HesapAyarlari />}
      {sekme === 'aysonu' && <AySonlari />}
      {sekme === 'uygulama' && (
        <div className="flex flex-col gap-4">
          <Genel bilgi={bilgi} />
          <Yedekler saklama={saklama} />
        </div>
      )}
      {sekme === 'hesap' && <Hesap onOturum={onOturum} />}
    </>
  )
}
