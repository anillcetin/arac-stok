import { useEffect, useState } from 'react'
import type { GenelOzet } from '../../../domain/rapor'
import type { Ciktilar } from '@shared/ipc'
import { DURUMLAR, DURUM_ADI, type Durum } from '@shared/arac'
import { cagir, hataMesaji } from '../api'
import { Dugme, Kart, Uyari } from '../bilesenler/ui'
import { AracCizimi, DURUM_RENGI } from '../bilesenler/arac'
import { useGorseller } from '../gorseller'
import { sayiBicim, yuzde } from '../bicim'

const SOLUK: Record<Durum, string> = { SATIS: '#F7B4B6', OPSIYON: '#FBE09A', BOSTA: '#A7DDBF' }

function Halka({ o }: { o: GenelOzet }) {
  const t = o.toplamArac || 1
  const s = (o.durum.SATIS.toplam / t) * 100
  const op = s + (o.durum.OPSIYON.toplam / t) * 100
  return (
    <div
      className="w-[150px] h-[150px] rounded-full flex items-center justify-center shrink-0"
      style={{ background: `conic-gradient(${DURUM_RENGI.SATIS} 0 ${s}%, ${DURUM_RENGI.OPSIYON} 0 ${op}%, ${DURUM_RENGI.BOSTA} 0 100%)` }}
      role="img"
      aria-label={`Toplam ${o.toplamArac} araç`}
    >
      <div className="w-[112px] h-[112px] rounded-full bg-kart flex flex-col items-center justify-center">
        <div className="font-rakam text-[32px] font-bold">{sayiBicim(o.toplamArac)}</div>
        <div className="text-xs text-soluk">toplam araç</div>
      </div>
    </div>
  )
}

interface Ipucu {
  baslik: string
  satirlar: { renk: string; ad: string; deger: number }[]
  toplam: number
  x: number
  y: number
}

/** Fareyi izleyen küçük bilgi kutusu. */
function IpucuKutusu({ i }: { i: Ipucu }) {
  return (
    <div
      role="tooltip"
      className="fixed z-50 pointer-events-none bg-kart border border-cizgi rounded-xl shadow-lg px-3.5 py-2.5 text-[13px] min-w-[190px]"
      style={{ left: Math.min(i.x + 14, window.innerWidth - 220), top: i.y + 14 }}
    >
      <div className="font-semibold mb-1.5">{i.baslik}</div>
      {i.satirlar.map((s) => (
        <div key={s.ad} className="flex items-center gap-2 py-0.5">
          <span className="w-2.5 h-2.5 rounded-[3px]" style={{ background: s.renk }} />
          <span className="grow text-soluk">{s.ad}</span>
          <b className="font-rakam">{s.deger}</b>
          <span className="w-10 text-right text-soluk">{yuzde(s.deger, i.toplam)}</span>
        </div>
      ))}
      <div className="flex justify-between border-t border-cizgi mt-1.5 pt-1.5">
        <span className="text-soluk">Toplam</span>
        <b className="font-rakam">{i.toplam}</b>
      </div>
    </div>
  )
}

export function GenelBakis({ onExcel }: { onExcel: () => void }) {
  const [o, setO] = useState<GenelOzet | null>(null)
  const [ipucu, setIpucu] = useState<Ipucu | null>(null)
  const { adla } = useGorseller()
  const [hata, setHata] = useState<string | null>(null)

  useEffect(() => {
    cagir('ozet:genel').then(setO).catch((e) => setHata(hataMesaji(e)))
  }, [])

  const baslik = (
    <div className="px-1">
      <div className="text-[13px] text-soluk">Genel Bakış · iki şube</div>
      <h1 className="font-rakam text-[32px] font-bold m-0">Güncel stok</h1>
    </div>
  )

  if (hata) return <>{baslik}<Uyari tur="hata">{hata}</Uyari></>
  if (!o) return baslik
  if (o.toplamArac === 0) {
    return (
      <>
        {baslik}
        <Kart className="flex flex-col items-center gap-3 py-14 text-center">
          <div className="text-base font-semibold">Henüz araç yok</div>
          <p className="text-sm text-soluk m-0">Stok Excel dosyanızı yüklediğinizde özet burada görünür.</p>
          <Dugme onClick={onExcel}>Excel'den yükle</Dugme>
        </Kart>
      </>
    )
  }

  const enBuyukModel = Math.max(1, ...o.modeller.map((m) => m.toplam))
  const enBuyukKisi = Math.max(1, ...o.danismanlar.map((d) => d.toplam))

  return (
    <>
      {baslik}
      <div className="flex flex-wrap gap-4">
        <Kart className="flex-[2_1_360px] flex flex-wrap items-center gap-7">
          <Halka o={o} />
          <div className="flex-[1_1_180px] flex flex-col gap-3 text-[13px]">
            {DURUMLAR.map((d) => (
              <div key={d} className="flex items-center gap-3">
                <span className="w-2.5 h-2.5 rounded-[3px]" style={{ background: DURUM_RENGI[d] }} />
                <span className="grow">{DURUM_ADI[d]}</span>
                <span className="font-rakam text-[17px] font-semibold">{o.durum[d].toplam}</span>
                <span className="w-12 text-right text-soluk">{yuzde(o.durum[d].toplam, o.toplamArac)}</span>
              </div>
            ))}
            <div className="flex items-center gap-3 border-t border-cizgi pt-3">
              <span className="grow text-soluk">Net stok (opsiyon + boşta)</span>
              <b className="font-rakam text-[17px]">{o.netStok.toplam}</b>
            </div>
          </div>
        </Kart>
        {DURUMLAR.map((d) => (
          <Kart key={d} className="flex-[1_1_170px] flex flex-col gap-3">
            <div className="flex items-center gap-2 text-[13px] text-soluk">
              <span className="w-2.5 h-2.5 rounded-[3px]" style={{ background: DURUM_RENGI[d] }} />
              {d === 'SATIS' ? 'Satış (fatura)' : DURUM_ADI[d]}
            </div>
            <div className="font-rakam text-[40px] font-bold leading-none">{o.durum[d].toplam}</div>
            <div className="flex gap-[3px] h-2">
              <div className="rounded" style={{ flex: o.durum[d].altunizade || 0.0001, background: DURUM_RENGI[d] }} />
              <div className="rounded" style={{ flex: o.durum[d].bodrum || 0.0001, background: SOLUK[d] }} />
            </div>
            <div className="flex justify-between text-xs text-soluk">
              <span>Altunizade {o.durum[d].altunizade}</span>
              <span>Bodrum {o.durum[d].bodrum}</span>
            </div>
          </Kart>
        ))}
      </div>

      <div className="flex flex-wrap gap-4">
        <Kart className="flex-[3_1_500px] min-w-0 flex flex-col gap-3.5">
          <div className="flex flex-wrap justify-between items-center gap-2">
            <h2 className="text-base font-semibold m-0">Model bazında durum</h2>
            <div className="flex gap-3.5 text-xs text-soluk">
              {DURUMLAR.map((d) => (
                <span key={d} className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-[3px]" style={{ background: DURUM_RENGI[d] }} />
                  {DURUM_ADI[d]}
                </span>
              ))}
            </div>
          </div>
          {o.modeller.map((m) => (
            <div
              key={m.ad}
              tabIndex={0}
              aria-label={`${m.ad}: ${m.satis} satış, ${m.opsiyon} opsiyon, ${m.bosta} boşta, toplam ${m.toplam}`}
              className="flex items-center gap-3 text-[13px] rounded-lg -mx-1.5 px-1.5 py-0.5 hover:bg-iz focus:bg-iz outline-none cursor-default"
              onMouseMove={(e) =>
                setIpucu({
                  baslik: m.ad,
                  satirlar: [
                    { renk: DURUM_RENGI.SATIS, ad: 'Satış', deger: m.satis },
                    { renk: DURUM_RENGI.OPSIYON, ad: 'Opsiyon', deger: m.opsiyon },
                    { renk: DURUM_RENGI.BOSTA, ad: 'Boşta', deger: m.bosta }
                  ],
                  toplam: m.toplam,
                  x: e.clientX,
                  y: e.clientY
                })
              }
              onMouseLeave={() => setIpucu(null)}
            >
              <span className="w-12 h-8 rounded-md bg-zemin overflow-hidden flex items-center justify-center shrink-0">
                {adla(m.ad) ? <img src={adla(m.ad)!} alt="" className="w-full h-full object-cover" /> : <AracCizimi renk={null} genislik={34} />}
              </span>
              <span className="w-[180px] shrink-0">{m.ad}</span>
              <div className="grow h-3 rounded-md bg-iz">
                <div className="h-3 flex rounded-md overflow-hidden" style={{ width: `${Math.max((m.toplam / enBuyukModel) * 100, m.toplam ? 1.5 : 0)}%` }}>
                  <div style={{ flex: m.satis, background: DURUM_RENGI.SATIS }} />
                  <div style={{ flex: m.opsiyon, background: DURUM_RENGI.OPSIYON }} />
                  <div style={{ flex: m.bosta, background: DURUM_RENGI.BOSTA }} />
                </div>
              </div>
              <span className="w-9 text-right font-rakam font-semibold">{m.toplam}</span>
            </div>
          ))}
          {ipucu && <IpucuKutusu i={ipucu} />}
          {o.modelEslesmeyen > 0 && <p className="text-xs text-hata-yazi m-0">{o.modelEslesmeyen} aracın modeli hiçbir gruba uymuyor.</p>}
        </Kart>

        <Kart className="flex-[2_1_320px] min-w-0 flex flex-col gap-3.5">
          <div className="flex justify-between items-center">
            <h2 className="text-base font-semibold m-0">Danışman sıralaması</h2>
            <span className="text-xs text-soluk">fatura · opsiyon</span>
          </div>
          {o.danismanlar.length === 0 && <p className="text-[13px] text-soluk m-0">Satış ya da opsiyon yok.</p>}
          {o.danismanlar.map((d) => (
            <div key={`${d.sube}|${d.ad}`} className="flex items-center gap-3 text-[13px]">
              <div className="w-8 h-8 rounded-[10px] bg-menu-aktif text-menu-aktif-yazi flex items-center justify-center text-xs font-semibold shrink-0">
                {d.ad.slice(0, 2).toLocaleUpperCase('tr-TR')}
              </div>
              <div className="grow flex flex-col gap-1.5 min-w-0">
                <div className="flex justify-between">
                  <span className="font-semibold truncate">
                    {d.ad}
                    {d.sube === 'BODRUM' && (
                      <span className="ml-1.5 text-[10px] font-semibold text-soluk border border-cizgi rounded px-1 py-px align-middle">BODRUM</span>
                    )}
                  </span>
                  <span className="text-soluk">{d.fatura} · {d.opsiyon}</span>
                </div>
                <div className="flex gap-[3px] h-1.5">
                  <div className="rounded" style={{ width: `${(d.fatura / enBuyukKisi) * 100}%`, background: DURUM_RENGI.SATIS }} />
                  <div className="rounded" style={{ width: `${(d.opsiyon / enBuyukKisi) * 100}%`, background: DURUM_RENGI.OPSIYON }} />
                </div>
              </div>
              <div className="w-8 text-right font-rakam text-lg font-bold">{d.toplam}</div>
            </div>
          ))}
        </Kart>
      </div>
      <StokPaneliKarti />
    </>
  )
}

/** Excel'deki "Aylık Stok Yönetim Paneli" (IS-KURALLARI §9) ve maliyet hesabının durumu. */
function StokPaneliKarti() {
  const [v, setV] = useState<Ciktilar['ozet:panel'] | null>(null)
  useEffect(() => {
    cagir('ozet:panel').then(setV).catch(() => setV(null))
  }, [])
  if (!v) return null
  const p = v.panel
  const Satir = ({ ad, d, kalin }: { ad: string; d: number | string; kalin?: boolean }) => (
    <div className={`flex justify-between text-[13px] py-0.5 ${kalin ? 'font-semibold border-t border-cizgi mt-1 pt-1' : ''}`}>
      <span className={kalin ? '' : 'text-soluk'}>{ad}</span>
      <span className="tabular-nums">{d}</span>
    </div>
  )
  return (
    <Kart className="flex flex-col gap-3">
      <div className="flex flex-wrap justify-between gap-2 items-baseline">
        <h2 className="text-base font-semibold m-0">Aylık stok yönetim paneli</h2>
        <span className="text-xs text-soluk">
          Altunizade stoğu{v.ayarlar.sadeceUstBolum ? ', yalnızca üst bölüm (Excel’deki gibi)' : ', iki bölüm'} · hedefler Tanımlar &gt; Hesap ayarları’ndan
        </span>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-6">
        <div>
          <div className="text-xs font-semibold text-soluk mb-1">HEDEF</div>
          <Satir ad={`Altunizade (%${(v.ayarlar.altunizadePay * 100).toLocaleString('tr-TR')})`} d={p.hedef.altunizade} />
          <Satir ad={`Bodrum (%${(v.ayarlar.bodrumPay * 100).toLocaleString('tr-TR')})`} d={p.hedef.bodrum} />
          <Satir ad="Toplam hedef" d={p.hedef.toplam} kalin />
          <div className="text-xs text-soluk mt-1">Genel hedef {v.ayarlar.genelHedef.toLocaleString('tr-TR')}</div>
        </div>
        <div>
          <div className="text-xs font-semibold text-soluk mb-1">TAHSİS</div>
          {p.tahsis.map((t) => (
            <Satir key={t.ad} ad={t.ad === 'DEVİR' ? 'Devreden' : `${t.ad}. tahsis`} d={t.adet} />
          ))}
          <Satir ad="Toplam" d={p.tahsisToplam} kalin />
        </div>
        <div>
          <div className="text-xs font-semibold text-soluk mb-1">STOK</div>
          <Satir ad="Otostat" d={p.lokasyon.otostat} />
          <Satir ad="Plaza" d={p.lokasyon.plaza} />
          <Satir ad="Toplam stok" d={p.toplamStok} kalin />
          <Satir ad="Stok farkı (stok − tahsis)" d={p.stokFarki} />
          <Satir ad="Gelecek araç (stok − otostat − plaza)" d={p.gelecekArac} />
        </div>
        <div>
          <div className="text-xs font-semibold text-soluk mb-1">ANİMASYON</div>
          {p.animasyon.length === 0 && <div className="text-[13px] text-soluk">Kayıt yok</div>}
          {p.animasyon.map((a) => (
            <Satir key={a.ad} ad={a.ad} d={a.adet} />
          ))}
        </div>
        <div>
          <div className="text-xs font-semibold text-soluk mb-1">MALİYET HESABI</div>
          <Satir ad="Hesaplanan araç" d={v.maliyet.hesaplanan} />
          <Satir ad="Girdisi eksik" d={v.maliyet.eksik} />
          <Satir ad="ÖTV uyarısı olan" d={v.maliyet.uyarili} />
          <Satir ad="Altunizade stoktaki araç" d={v.maliyet.toplam} kalin />
        </div>
      </div>
    </Kart>
  )
}
