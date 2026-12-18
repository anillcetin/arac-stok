import { useEffect, useMemo, useState } from 'react'
import {
  DURUMLAR,
  DURUM_ADI,
  KANAL_ADI,
  SUBE_ADI,
  STOK_DISI_ADI,
  STOK_DISI_NEDENLERI,
  type AracDetayi,
  type StokDisiNedeni,
  type AracKanali,
  type AracOzeti,
  type Danisman,
  type Durum,
  type Sube
} from '@shared/arac'
import { cagir, hataMesaji } from '../api'
import { Dugme, Kart, Uyari } from '../bilesenler/ui'
import { DurumRozeti } from '../bilesenler/arac'
import { AracGorseli } from '../gorseller'
import { paraBicim, tarihBicim } from '../bicim'
import { AracFormu } from './AracFormu'
import { MaliyetSonucuGoster } from '../bilesenler/maliyet'

type Gorunum = 'liste' | 'kart'

const kisaSasi = (s: string) => (s.length > 8 ? `…${s.slice(-7)}` : s)

function Cip({ secili, onClick, children }: { secili: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={secili}
      className={`h-9 px-3.5 rounded-full text-[13px] font-medium border transition ${
        secili ? 'bg-yazi text-kart border-yazi' : 'bg-kart text-yazi border-cizgi hover:bg-iz'
      }`}
    >
      {children}
    </button>
  )
}

export function AracStoku({ onExcel }: { onExcel: () => void }) {
  const [araclar, setAraclar] = useState<AracOzeti[] | null>(null)
  const [danismanlar, setDanismanlar] = useState<Danisman[]>([])
  const [hata, setHata] = useState<string | null>(null)
  const [arama, setArama] = useState('')
  const [sube, setSube] = useState<Sube | null>(null)
  const [durum, setDurum] = useState<Durum | null>(null)
  const [kanal, setKanal] = useState<AracKanali | null>(null)
  const [gorunum, setGorunum] = useState<Gorunum>('liste')
  const [seciliId, setSeciliId] = useState<number | null>(null)
  const [stokDisi, setStokDisi] = useState(false)
  const [secim, setSecim] = useState<Set<number>>(new Set())
  const [form, setForm] = useState<{ id: number | null } | null>(null)
  const [mesaj, setMesaj] = useState<string | null>(null)
  // Detay paneli araç dışarıdan değişince (form, toplu) yeniden yüklensin
  const [detaySurum, setDetaySurum] = useState(0)

  const yukle = () =>
    Promise.all([cagir('arac:liste', { stokDisi }), cagir('danisman:liste')])
      .then(([a, d]) => {
        setAraclar(a)
        setDanismanlar(d)
        setSecim(new Set())
        setDetaySurum((x) => x + 1)
      })
      .catch((e) => setHata(hataMesaji(e)))

  useEffect(() => {
    setSeciliId(null)
    void yukle()
  }, [stokDisi])

  const sube_kanal_arama = useMemo(() => {
    const q = arama.trim().toLocaleUpperCase('tr-TR')
    return (araclar ?? []).filter(
      (a) =>
        (!sube || a.sube === sube) &&
        (!kanal || a.kanal === kanal) &&
        (!q ||
          [a.sasi, a.modelMetni, a.modelGrubu, a.renk, a.danisman, a.musteriAdi]
            .some((x) => x?.toLocaleUpperCase('tr-TR').includes(q)))
    )
  }, [araclar, arama, sube, kanal])

  const sayilar = useMemo(() => {
    const s: Record<Durum, number> = { SATIS: 0, OPSIYON: 0, BOSTA: 0 }
    for (const a of sube_kanal_arama) s[a.durum]++
    return s
  }, [sube_kanal_arama])

  const gorunen = durum ? sube_kanal_arama.filter((a) => a.durum === durum) : sube_kanal_arama

  function guncellendi(a: AracOzeti) {
    setAraclar((eski) => eski?.map((x) => (x.id === a.id ? a : x)) ?? null)
  }

  const secilebilir = (a: AracOzeti) => !stokDisi && a.sube === 'ALTUNIZADE'
  const gorunenSecilebilir = gorunen.filter(secilebilir)
  const tumuSecili = gorunenSecilebilir.length > 0 && gorunenSecilebilir.every((a) => secim.has(a.id))
  const sec = (id: number, acik: boolean) => {
    const y = new Set(secim)
    if (acik) y.add(id)
    else y.delete(id)
    setSecim(y)
  }

  const formEkrani = form && (
    <AracFormu
      id={form.id}
      danismanlar={danismanlar}
      onKapat={() => setForm(null)}
      onKaydedildi={(a) => {
        setForm(null)
        setMesaj(`${a.modelGrubu ?? a.modelMetni} (${a.sasi}) kaydedildi.`)
        void yukle().then(() => setSeciliId(a.id))
      }}
    />
  )

  if (araclar && araclar.length === 0 && !stokDisi) {
    return (
      <>
        <h1 className="font-rakam text-[32px] font-bold m-0 px-1">Araç Stoku</h1>
        <Kart className="flex flex-col items-center gap-3 py-14 text-center">
          <div className="text-base font-semibold">Henüz araç yok</div>
          <p className="text-sm text-soluk m-0">Stok Excel dosyanızı yükleyerek ya da araç ekleyerek başlayın.</p>
          <div className="flex gap-2">
            <Dugme onClick={onExcel}>Excel'den yükle</Dugme>
            <Dugme tur="ikincil" onClick={() => setForm({ id: null })}>
              Yeni araç
            </Dugme>
          </div>
        </Kart>
        {formEkrani}
      </>
    )
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3 px-1">
        <div>
          <div className="text-[13px] text-soluk">
            {araclar ? `${araclar.length} araç · Altunizade ${araclar.filter((a) => a.sube === 'ALTUNIZADE').length} · Bodrum ${araclar.filter((a) => a.sube === 'BODRUM').length}` : 'Yükleniyor…'}
          </div>
          <h1 className="font-rakam text-[32px] font-bold m-0">{stokDisi ? 'Stoktan çıkan araçlar' : 'Araç Stoku'}</h1>
        </div>
        <div className="flex items-center gap-2">
        <div className="flex bg-kart border border-cizgi rounded-xl p-1">
          {([false, true] as const).map((d) => (
            <button
              key={String(d)}
              type="button"
              onClick={() => setStokDisi(d)}
              aria-pressed={stokDisi === d}
              className={`px-3.5 py-1.5 rounded-[9px] text-[13px] ${stokDisi === d ? 'bg-menu-aktif text-menu-aktif-yazi font-semibold' : 'text-soluk'}`}
            >
              {d ? 'Stok dışı' : 'Stokta'}
            </button>
          ))}
        </div>
        <Dugme onClick={() => setForm({ id: null })}>Yeni araç</Dugme>
        <div className="flex bg-kart border border-cizgi rounded-xl p-1">
          {(['liste', 'kart'] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGorunum(g)}
              aria-pressed={gorunum === g}
              className={`px-3.5 py-1.5 rounded-[9px] text-[13px] ${gorunum === g ? 'bg-menu-aktif text-menu-aktif-yazi font-semibold' : 'text-soluk'}`}
            >
              {g === 'liste' ? 'Liste' : 'Kart'}
            </button>
          ))}
        </div>
        </div>
      </div>

      {hata && <Uyari tur="hata">{hata}</Uyari>}
      {mesaj && <Uyari tur="ok">{mesaj}</Uyari>}
      {secim.size > 0 && (
        <TopluCubuk
          adet={secim.size}
          danismanlar={danismanlar}
          onIptal={() => setSecim(new Set())}
          onUygula={async (d) => {
            const r = await cagir('arac:toplu', { idler: [...secim], ...d })
            setMesaj(`${r.guncellenen} araç güncellendi.`)
            await yukle()
          }}
        />
      )}

      <Kart className="flex flex-wrap items-center gap-2.5 !p-3">
        <label className="flex-[1_1_260px] h-10 flex items-center gap-2 px-3 rounded-xl border border-cizgi text-soluk">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            type="search"
            aria-label="Ara"
            placeholder="Şasi, model, renk, danışman veya müşteri ara"
            value={arama}
            onChange={(e) => setArama(e.target.value)}
            className="grow bg-transparent outline-none text-yazi text-[13px]"
          />
        </label>
        <Cip secili={sube === null} onClick={() => setSube(null)}>Tüm şubeler</Cip>
        <Cip secili={sube === 'ALTUNIZADE'} onClick={() => setSube('ALTUNIZADE')}>Altunizade</Cip>
        <Cip secili={sube === 'BODRUM'} onClick={() => setSube('BODRUM')}>Bodrum</Cip>
        <span className="w-px h-6 bg-cizgi" />
        {DURUMLAR.map((d) => (
          <Cip key={d} secili={durum === d} onClick={() => setDurum(durum === d ? null : d)}>
            {DURUM_ADI[d]} {sayilar[d]}
          </Cip>
        ))}
        <select
          aria-label="Kanal"
          value={kanal ?? ''}
          onChange={(e) => setKanal((e.target.value || null) as AracKanali | null)}
          className="h-9 px-3 rounded-xl border border-cizgi bg-kart text-yazi text-[13px]"
        >
          <option value="">Kanal: tümü</option>
          <option value="AB">AB</option>
          <option value="PORTAL">Portal</option>
        </select>
      </Kart>

      <div className="flex gap-4 items-start min-h-0">
        <div className="flex-1 min-w-0">
          {gorunum === 'liste' ? (
            <Kart className="!p-0 overflow-hidden">
              <div className="overflow-auto max-h-[calc(100vh-290px)]">
                <table className="w-full text-[13px] border-separate border-spacing-0">
                  <thead className="sticky top-0 bg-kart z-10">
                    <tr className="text-left text-soluk">
                      {!stokDisi && (
                        <th scope="col" className="pl-3 py-2.5 border-b border-cizgi w-8">
                          <input
                            type="checkbox"
                            aria-label="Görünen Altunizade araçlarının hepsini seç"
                            checked={tumuSecili}
                            onChange={(e) => setSecim(e.target.checked ? new Set([...secim, ...gorunenSecilebilir.map((a) => a.id)]) : new Set())}
                          />
                        </th>
                      )}
                      {['Görsel', 'Model', 'Şasi / Renk', 'Şube / Kanal', stokDisi ? 'Çıkış' : 'Durum', 'Danışman', 'Maliyet'].map((b) => (
                        <th key={b} scope="col" className={`px-3 py-2.5 font-semibold border-b border-cizgi whitespace-nowrap ${b === 'Maliyet' ? 'text-right' : ''}`} title={b === 'Maliyet' ? 'Altunizade: hesaplanan toplam maliyet (vergili). Bodrum: Bodrum dosyasındaki araç maliyeti.' : undefined}>
                          {b}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {gorunen.map((a) => (
                      <tr
                        key={a.id}
                        onClick={() => setSeciliId(a.id)}
                        className={`cursor-pointer ${seciliId === a.id ? 'bg-menu-aktif' : 'hover:bg-iz'}`}
                      >
                        {!stokDisi && (
                          <td className="pl-3 py-2 border-b border-cizgi" onClick={(e) => e.stopPropagation()}>
                            {secilebilir(a) && (
                              <input type="checkbox" aria-label={`${a.sasi} seç`} checked={secim.has(a.id)} onChange={(e) => sec(a.id, e.target.checked)} />
                            )}
                          </td>
                        )}
                        <td className="pl-3 pr-1 py-2 border-b border-cizgi">
                          <div className="w-14 h-9 rounded-lg bg-zemin overflow-hidden flex items-center justify-center">
                            <AracGorseli modelGrubu={a.modelGrubu} renk={a.renk} genislik={46} />
                          </div>
                        </td>
                        <td className="px-3 py-2 border-b border-cizgi">
                          <div className="font-semibold">{a.modelGrubu ?? '—'}</div>
                          <div className="text-xs text-soluk max-w-[260px] truncate" title={a.modelMetni}>{a.modelMetni}</div>
                        </td>
                        <td className="px-3 py-2 border-b border-cizgi">
                          <div className="tabular-nums whitespace-nowrap" title={a.sasi}>{kisaSasi(a.sasi)}</div>
                          <div className="text-xs text-soluk max-w-[130px] truncate" title={a.renk ?? ''}>{a.renk ?? '—'}</div>
                        </td>
                        <td className="px-3 py-2 border-b border-cizgi">
                          <div className="whitespace-nowrap">{SUBE_ADI[a.sube]}</div>
                          <div className="text-xs text-soluk">{KANAL_ADI[a.kanal]}</div>
                        </td>
                        <td className="px-3 py-2 border-b border-cizgi">
                          {a.stokDisi ? (
                            <>
                              <div className="whitespace-nowrap">{STOK_DISI_ADI[a.stokDisi]}</div>
                              <div className="text-xs text-soluk">{tarihBicim(a.stokDisiTarih)}</div>
                            </>
                          ) : (
                            <DurumRozeti durum={a.durum} />
                          )}
                        </td>
                        <td className="px-3 py-2 border-b border-cizgi whitespace-nowrap">{a.danisman ?? <span className="text-soluk">—</span>}</td>
                        <td className="px-3 py-2 border-b border-cizgi whitespace-nowrap text-right tabular-nums">
                          {a.maliyetKurus === null ? <span className="text-soluk">—</span> : paraBicim(a.maliyetKurus)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {gorunen.length === 0 && araclar && <div className="p-6 text-center text-soluk text-sm">Filtreye uyan araç yok.</div>}
              </div>
            </Kart>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3.5 overflow-auto max-h-[calc(100vh-260px)] pr-1">
              {gorunen.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setSeciliId(a.id)}
                  className={`text-left bg-kart border rounded-[18px] overflow-hidden flex flex-col ${
                    seciliId === a.id ? 'border-vurgu ring-1 ring-vurgu' : 'border-cizgi'
                  }`}
                >
                  <div className="h-28 bg-zemin relative overflow-hidden flex items-center justify-center">
                    <AracGorseli modelGrubu={a.modelGrubu} renk={a.renk} genislik={150} />
                    <span className="absolute top-2.5 left-2.5"><DurumRozeti durum={a.durum} /></span>
                  </div>
                  <div className="p-3.5 flex flex-col gap-1">
                    <div className="font-semibold text-[15px]">{a.modelGrubu ?? a.modelMetni}</div>
                    <div className="text-xs text-soluk truncate">{a.renk ?? '—'}</div>
                    <div className="flex justify-between text-xs text-soluk mt-1.5">
                      <span>{a.danisman ?? kisaSasi(a.sasi)}</span>
                      <span>{SUBE_ADI[a.sube]} · {KANAL_ADI[a.kanal]}</span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {seciliId !== null && (
          <Detay
            key={`${seciliId}-${detaySurum}`}
            id={seciliId}
            danismanlar={danismanlar}
            onKapat={() => setSeciliId(null)}
            onGuncellendi={guncellendi}
            onDuzenle={() => setForm({ id: seciliId })}
            onYenile={() => void yukle()}
          />
        )}
      </div>
      {formEkrani}
    </>
  )
}

/** Seçili Altunizade araçlarında toplu durum / danışman / lokasyon değişikliği. */
function TopluCubuk({
  adet,
  danismanlar,
  onIptal,
  onUygula
}: {
  adet: number
  danismanlar: Danisman[]
  onIptal: () => void
  onUygula: (d: { durum?: Durum; danismanId?: number | null; lokasyon?: string | null }) => Promise<void>
}) {
  const [durum, setDurum] = useState<Durum | ''>('')
  const [danisman, setDanisman] = useState<string>('')
  const [lokasyon, setLokasyon] = useState('')
  const [lokasyonDegis, setLokasyonDegis] = useState(false)
  const [hata, setHata] = useState<string | null>(null)
  const [bekliyor, setBekliyor] = useState(false)
  const alan = 'h-9 px-3 rounded-xl border border-cizgi bg-kart text-yazi text-[13px]'
  const bos = !durum && !danisman && !lokasyonDegis
  return (
    <Kart className="flex flex-wrap items-center gap-2.5 !p-3 border-vurgu">
      <b className="text-[13px]">{adet} araç seçili</b>
      <select className={alan} aria-label="Toplu durum" value={durum} onChange={(e) => setDurum(e.target.value as Durum | '')}>
        <option value="">Durum: değişmesin</option>
        {DURUMLAR.map((d) => (
          <option key={d} value={d}>
            {DURUM_ADI[d]}
          </option>
        ))}
      </select>
      <select className={alan} aria-label="Toplu danışman" value={danisman} onChange={(e) => setDanisman(e.target.value)}>
        <option value="">Danışman: değişmesin</option>
        <option value="yok">Danışmanı kaldır</option>
        {danismanlar.map((d) => (
          <option key={d.id} value={d.id}>
            {d.ad}
          </option>
        ))}
      </select>
      <label className="flex items-center gap-1.5 text-[13px]">
        <input type="checkbox" checked={lokasyonDegis} onChange={(e) => setLokasyonDegis(e.target.checked)} />
        Lokasyon:
      </label>
      <input className={`${alan} w-36`} aria-label="Toplu lokasyon" disabled={!lokasyonDegis} value={lokasyon} onChange={(e) => setLokasyon(e.target.value)} />
      <Dugme
        disabled={bos || bekliyor}
        onClick={async () => {
          setBekliyor(true)
          setHata(null)
          try {
            await onUygula({
              ...(durum ? { durum } : {}),
              ...(danisman ? { danismanId: danisman === 'yok' ? null : Number(danisman) } : {}),
              ...(lokasyonDegis ? { lokasyon: lokasyon.trim() || null } : {})
            })
          } catch (e) {
            setHata(hataMesaji(e))
          } finally {
            setBekliyor(false)
          }
        }}
      >
        Uygula
      </Dugme>
      <Dugme tur="ikincil" onClick={onIptal}>
        Seçimi kaldır
      </Dugme>
      {hata && <span className="text-[13px] text-hata-yazi">{hata}</span>}
    </Kart>
  )
}

function Detay({
  id,
  danismanlar,
  onKapat,
  onGuncellendi,
  onDuzenle,
  onYenile
}: {
  id: number
  danismanlar: Danisman[]
  onKapat: () => void
  onGuncellendi: (a: AracOzeti) => void
  onDuzenle: () => void
  onYenile: () => void
}) {
  const [cikis, setCikis] = useState<{ neden: StokDisiNedeni; tarih: string; not: string } | null>(null)
  const [detay, setDetay] = useState<AracDetayi | null>(null)
  const [durum, setDurum] = useState<Durum>('BOSTA')
  const [danismanId, setDanismanId] = useState<number | null>(null)
  const [mesaj, setMesaj] = useState<{ tur: 'hata' | 'ok'; metin: string } | null>(null)
  const [bekliyor, setBekliyor] = useState(false)

  const yukle = () =>
    cagir('arac:detay', { id })
      .then((d) => {
        setDetay(d)
        setDurum(d.durum)
        setDanismanId(d.danismanId)
      })
      .catch((e) => setMesaj({ tur: 'hata', metin: hataMesaji(e) }))

  useEffect(() => {
    void yukle()
  }, [id])

  if (!detay) return <aside className="w-[340px] shrink-0" />

  const degisti = durum !== detay.durum || danismanId !== detay.danismanId

  async function kaydet() {
    setBekliyor(true)
    setMesaj(null)
    try {
      const a = await cagir('arac:durumDegistir', { id, durum, danismanId: durum === 'BOSTA' ? null : danismanId })
      onGuncellendi(a)
      await yukle()
      setMesaj({ tur: 'ok', metin: 'Kaydedildi.' })
    } catch (e) {
      setMesaj({ tur: 'hata', metin: hataMesaji(e) })
    } finally {
      setBekliyor(false)
    }
  }

  const bilgi: [string, string][] = [
    ['Şasi', detay.sasi],
    ['Model yılı', detay.modelYili ? String(detay.modelYili) : '—'],
    ['Şube / kanal', `${SUBE_ADI[detay.sube]} · ${KANAL_ADI[detay.kanal]}`],
    ['Lokasyon', detay.lokasyon ?? '—'],
    ['Ödeme türü', detay.odemeTuru ?? '—'],
    ['Tahsis', detay.tahsis ?? '—'],
    ['Düşüm ayı', detay.dusumAyi ?? '—'],
    ['Fatura', `${tarihBicim(detay.faturaTarihi)} · ${paraBicim(detay.faturaTutariKurus)}`],
    ['Müşteri', detay.musteriAdi ?? '—'],
    ['Kredi', detay.kredi ?? '—']
  ]

  return (
    <aside className="w-[340px] shrink-0 bg-kart border border-cizgi rounded-[20px] p-[18px] flex flex-col gap-4 max-h-[calc(100vh-200px)] overflow-auto">
      <div className="flex justify-between items-start gap-2">
        <div>
          <div className="text-lg font-bold">
            {detay.modelGrubu ?? 'Model eşleşmedi'}
            {detay.modelGrubuElle && <span className="ml-1.5 text-[10px] font-semibold text-soluk border border-cizgi rounded px-1 py-px align-middle">ELLE</span>}
          </div>
          <div className="text-[13px] text-soluk mt-0.5">{detay.modelMetni}</div>
        </div>
        <button type="button" onClick={onKapat} aria-label="Detayı kapat" className="w-8 h-8 rounded-lg hover:bg-iz text-soluk">
          ✕
        </button>
      </div>
      <div className="aspect-[16/9] rounded-[14px] bg-zemin overflow-hidden flex items-center justify-center">
        <AracGorseli modelGrubu={detay.modelGrubu} renk={detay.renk} genislik={200} />
      </div>
      <div className="text-xs text-soluk -mt-2">Renk: {detay.renk ?? '—'}</div>

      {detay.sube === 'ALTUNIZADE' && !detay.stokDisi && (
        <div className="flex gap-2">
          <Dugme tur="ikincil" className="flex-1" onClick={onDuzenle}>
            Düzenle
          </Dugme>
          <Dugme
            tur="ikincil"
            className="flex-1"
            onClick={() => setCikis({ neden: 'TESLIM', tarih: new Date().toLocaleDateString('sv-SE'), not: '' })}
          >
            Stoktan çıkar…
          </Dugme>
        </div>
      )}
      {cikis && (
        <div className="flex flex-col gap-2 bg-zemin rounded-xl p-3 text-[13px]">
          <b>Stoktan çıkar</b>
          <select className="h-9 px-2.5 rounded-lg border border-cizgi bg-kart" aria-label="Çıkış nedeni" value={cikis.neden} onChange={(e) => setCikis({ ...cikis, neden: e.target.value as StokDisiNedeni })}>
            {STOK_DISI_NEDENLERI.map((n) => (
              <option key={n} value={n}>
                {STOK_DISI_ADI[n]}
              </option>
            ))}
          </select>
          <input type="date" className="h-9 px-2.5 rounded-lg border border-cizgi bg-kart" aria-label="Çıkış tarihi" value={cikis.tarih} onChange={(e) => setCikis({ ...cikis, tarih: e.target.value })} />
          <input className="h-9 px-2.5 rounded-lg border border-cizgi bg-kart" placeholder="Not (isteğe bağlı)" aria-label="Çıkış notu" value={cikis.not} onChange={(e) => setCikis({ ...cikis, not: e.target.value })} />
          <div className="flex gap-2">
            <Dugme
              disabled={!cikis.tarih}
              onClick={async () => {
                try {
                  await cagir('arac:stoktanCikar', { id, neden: cikis.neden, tarih: cikis.tarih, not: cikis.not.trim() || null })
                  setCikis(null)
                  onYenile()
                  onKapat()
                } catch (e) {
                  setMesaj({ tur: 'hata', metin: hataMesaji(e) })
                }
              }}
            >
              Çıkar
            </Dugme>
            <Dugme tur="ikincil" onClick={() => setCikis(null)}>
              Vazgeç
            </Dugme>
          </div>
        </div>
      )}
      {detay.stokDisi ? (
        <div className="flex flex-col gap-2 text-[13px]">
          <Uyari tur="bilgi">
            Stok dışı: <b>{STOK_DISI_ADI[detay.stokDisi]}</b> · {tarihBicim(detay.stokDisiTarih)}
            {detay.stokDisiNot ? ` · ${detay.stokDisiNot}` : ''}
          </Uyari>
          {detay.sube === 'ALTUNIZADE' && (
            <Dugme
              tur="ikincil"
              onClick={async () => {
                try {
                  await cagir('arac:stogaGeriAl', { id })
                  onYenile()
                  onKapat()
                } catch (e) {
                  setMesaj({ tur: 'hata', metin: hataMesaji(e) })
                }
              }}
            >
              Stoğa geri al
            </Dugme>
          )}
        </div>
      ) : detay.sube === 'BODRUM' ? (
        <div className="flex flex-col gap-2 text-[13px]">
          <div className="flex items-center gap-2">
            <DurumRozeti durum={detay.durum} />
            {detay.danisman && <span className="font-medium">{detay.danisman}</span>}
          </div>
          <Uyari tur="bilgi">Bodrum araçları Bodrum dosyasından okunur; durumları orada değiştirilir.</Uyari>
        </div>
      ) : (
      <div className="flex flex-col gap-2">
        <div className="flex bg-zemin rounded-xl p-1 gap-1" role="radiogroup" aria-label="Durum">
          {DURUMLAR.map((d) => (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={durum === d}
              onClick={() => setDurum(d)}
              className={`flex-1 h-9 rounded-[9px] text-[13px] ${
                durum === d
                  ? d === 'SATIS'
                    ? 'bg-satis text-white font-semibold'
                    : d === 'OPSIYON'
                      ? 'bg-opsiyon text-[#2B1D00] font-semibold'
                      : 'bg-bosta text-white font-semibold'
                  : 'text-soluk'
              }`}
            >
              {DURUM_ADI[d]}
            </button>
          ))}
        </div>
        {durum !== 'BOSTA' && (
          <label className="flex flex-col gap-1 text-[13px]">
            <span className="text-soluk">Danışman</span>
            <select
              value={danismanId ?? ''}
              onChange={(e) => setDanismanId(e.target.value ? Number(e.target.value) : null)}
              className="h-10 px-3 rounded-xl border border-cizgi bg-kart text-yazi"
            >
              <option value="">Seçilmedi</option>
              {danismanlar.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.ad}
                </option>
              ))}
            </select>
          </label>
        )}
        {mesaj && <Uyari tur={mesaj.tur}>{mesaj.metin}</Uyari>}
        <Dugme onClick={kaydet} disabled={!degisti || bekliyor}>
          {bekliyor ? 'Kaydediliyor…' : 'Değişikliği kaydet'}
        </Dugme>
      </div>
      )}

      <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-[13px] m-0">
        {bilgi.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-xs text-soluk">{k}</dt>
            <dd className="m-0 font-medium break-words">{v}</dd>
          </div>
        ))}
        {detay.notlar && (
          <div className="col-span-2 min-w-0">
            <dt className="text-xs text-soluk">Notlar</dt>
            <dd className="m-0 font-medium break-words">{detay.notlar}</dd>
          </div>
        )}
      </dl>

      {(detay.primler.length > 0 || detay.maliyetGirdisi.katilimKurus) && (
        <div className="border-t border-cizgi pt-3 flex flex-col gap-1.5 text-[13px]">
          <div className="font-semibold">Katılım kalemleri</div>
          {detay.primler.map((p) => (
            <div key={p.kalem} className="flex justify-between gap-2">
              <span className="text-soluk truncate">{p.kalem}</span>
              <span className="tabular-nums">{paraBicim(p.tutarKurus)}</span>
            </div>
          ))}
          {detay.maliyetGirdisi.katilimKurus !== null && detay.maliyetGirdisi.katilimKurus !== detay.primler.reduce((t, p) => t + p.tutarKurus, 0) && (
            <div className="flex justify-between gap-2">
              <span className="text-soluk">PO tutarı</span>
              <span className="tabular-nums">{paraBicim(detay.maliyetGirdisi.katilimKurus - detay.primler.reduce((t, p) => t + p.tutarKurus, 0))}</span>
            </div>
          )}
          <div className="flex justify-between gap-2 font-semibold border-t border-cizgi pt-1.5">
            <span>Toplam katılım</span>
            <span className="tabular-nums">{paraBicim(detay.maliyetGirdisi.katilimKurus ?? 0)}</span>
          </div>
        </div>
      )}

      <div className="border-t border-cizgi pt-3 flex flex-col gap-2.5">
        <div className="text-[13px] font-semibold">Durum geçmişi</div>
        {detay.gecmis.map((g, i) => (
          <div key={i} className="flex gap-2.5 text-[13px]">
            <span
              className="w-2 h-2 mt-1.5 rounded-full shrink-0"
              style={{ background: g.yeniDurum === 'SATIS' ? '#EF4F55' : g.yeniDurum === 'OPSIYON' ? '#F5B400' : '#22A565' }}
            />
            <div>
              <b>{DURUM_ADI[g.yeniDurum]}</b>
              {g.danisman ? ` · ${g.danisman}` : ''}
              <div className="text-xs text-soluk">
                {tarihBicim(g.zaman, true)} · {g.kaynak === 'excel' ? 'Excel yüklemesi' : g.kaynak === 'bodrum' ? 'Bodrum okuma' : (g.kullanici ?? 'elle')}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="border-t border-cizgi pt-3 flex flex-col gap-2">
        <div className="text-[13px] font-semibold">{detay.sube === 'BODRUM' ? 'Araç maliyeti' : 'Maliyet ve ÖTV'}</div>
        {detay.sube === 'BODRUM' ? (
          <div className="flex justify-between gap-2 text-[13px]">
            <span className="text-soluk">Bodrum dosyasındaki maliyet</span>
            <b className="tabular-nums">{detay.aracMaliyetiKurus === null ? '—' : paraBicim(detay.aracMaliyetiKurus)}</b>
          </div>
        ) : (
          <>
            {detay.katilimDurumu && (
              <Uyari tur={detay.katilimDurumu.tur === 'asti' ? 'hata' : detay.katilimDurumu.tur === 'sinirda' ? 'ok' : 'bilgi'}>{detay.katilimDurumu.metin}</Uyari>
            )}
            <MaliyetSonucuGoster r={detay.maliyet} />
          </>
        )}
      </div>

      {detay.degisiklikler.length > 0 && (
        <div className="border-t border-cizgi pt-3 flex flex-col gap-2">
          <div className="text-[13px] font-semibold">Değişiklikler</div>
          {detay.degisiklikler.map((g, i) => (
            <div key={i} className="text-[12.5px]">
              <b>{g.alan}</b>: {g.eski ?? '—'} → {g.yeni ?? '—'}
              <div className="text-xs text-soluk">
                {tarihBicim(g.zaman, true)} · {g.kaynak === 'excel' ? 'Excel yüklemesi' : g.kaynak === 'bodrum' ? 'Bodrum okuma' : g.kaynak === 'toplu' ? `toplu · ${g.kullanici ?? ''}` : (g.kullanici ?? 'elle')}
              </div>
            </div>
          ))}
        </div>
      )}
    </aside>
  )
}
