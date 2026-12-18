import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { VARSAYILAN_RAPOR_SECENEKLERI, type Karsilastirma, type RaporGorunumu, type RaporSecenekleri } from '@shared/ipc'
import type { ModelSatiri, SubeIkilisi } from '../../../domain/rapor'
import { AY_ADLARI, donemAdi, hizala, hucreDegisimi, oncekiDonem, sayiDegisimi, type Degisim, type YilOzeti } from '../../../domain/donem'
import { cagir, hataMesaji } from '../api'
import { Dugme, Kart, Logo, Uyari } from '../bilesenler/ui'
import { AylikSutun, Halka, RENK as GRAFIK_RENK, SubeKarsilastirma, YatayCubuk, grafikleriGoruntule } from '../bilesenler/grafik'
import { yoneticiOzeti } from '../../../domain/ozet'
import { DURUM_RENGI } from '../bilesenler/arac'
import { tarihBicim } from '../bicim'

/** Raporlar (IS-KURALLARI §5, §12): aylık model × danışman raporu, ay sonu kayıtları, yıl sonu; PDF ve Excel. */

const DEGISIM_STILI: Record<Exclude<Degisim, null>, string> = {
  artti: 'bg-ok-zemin text-ok-yazi',
  azaldi: 'bg-hata-zemin text-hata-yazi',
  degisti: 'bg-[rgba(245,180,0,0.22)]'
}
function Secim<T extends string>({ etiket, deger, secenekler, onChange }: { etiket: string; deger: T; secenekler: [T, string][]; onChange: (v: T) => void }) {
  return (
    <label className="flex items-center gap-2 text-[13px]">
      <span className="text-soluk">{etiket}</span>
      <select value={deger} onChange={(e) => onChange(e.target.value as T)} className="h-10 px-3 rounded-xl border border-cizgi bg-kart text-yazi">
        {secenekler.map(([v, ad]) => (
          <option key={v} value={v}>
            {ad}
          </option>
        ))}
      </select>
    </label>
  )
}

function Sekme({ secili, onClick, children }: { secili: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={secili}
      onClick={onClick}
      className={`h-9 px-3.5 rounded-[10px] text-[13px] ${secili ? 'bg-kart shadow-sm font-semibold text-yazi' : 'text-soluk'}`}
    >
      {children}
    </button>
  )
}

/** Değişim rengi uygulanmış hücre; üzerine gelince önceki değer görünür. */
function H({ d, eski, degisim, kalin, sol }: { d: ReactNode; eski?: ReactNode; degisim?: Degisim; kalin?: boolean; sol?: boolean }) {
  return (
    <td
      title={degisim ? `Önceki: ${String(eski)}` : undefined}
      className={`px-2.5 py-1.5 border-b border-cizgi tabular-nums whitespace-nowrap ${sol ? 'text-left' : 'text-right'} ${kalin ? 'font-semibold' : ''} ${degisim ? `degisim ${DEGISIM_STILI[degisim]}` : ''}`}
    >
      {d}
    </td>
  )
}

function Th({ children, sol }: { children: ReactNode; sol?: boolean }) {
  return (
    <th scope="col" className={`px-2.5 py-2 border-b border-cizgi text-[11px] font-semibold text-soluk uppercase tracking-wide ${sol ? 'text-left' : 'text-right'}`}>
      {children}
    </th>
  )
}

const ALANLAR: [keyof Omit<ModelSatiri, 'danisman'>, string][] = [
  ['altunizadeSatis', 'Alt. satış'],
  ['bodrumSatis', 'Bod. satış'],
  ['altunizadeOpsiyon', 'Alt. opsiyon'],
  ['bodrumOpsiyon', 'Bod. opsiyon'],
  ['toplam', 'Toplam']
]

type TabloAdi = 'genel' | 'ab' | 'portal'

function ModelTablosu({ g, tablo }: { g: RaporGorunumu; tablo: TabloAdi }) {
  const t = g.rapor[tablo]
  const o = g.onceki
  const h = o ? hizala(g, o) : null
  const satir = (s: ModelSatiri, eski: ModelSatiri | undefined, ad: string, toplam = false) => (
    <tr key={ad} className={toplam ? 'bg-zemin' : ''}>
      <H d={ad} sol kalin={toplam} />
      {s.danisman.map((d, i) => {
        const j = h?.danisman(i)
        const e = eski && j !== undefined ? eski.danisman[j] : undefined
        const yeni = `${d.fatura}/${d.opsiyon}`
        const es = e ? `${e.fatura}/${e.opsiyon}` : undefined
        return <H key={i} d={yeni} eski={es} degisim={hucreDegisimi(yeni, es)} kalin={toplam} />
      })}
      {ALANLAR.map(([k]) => (
        <H key={k} d={s[k]} eski={eski?.[k]} degisim={sayiDegisimi(s[k], eski?.[k])} kalin={toplam || k === 'toplam'} />
      ))}
    </tr>
  )
  return (
    <div className="overflow-auto">
      <table className="w-full text-[13px] border-separate border-spacing-0">
        <thead>
          <tr>
            <Th sol>Model</Th>
            {g.rapor.danismanlar.map((d) => (
              <Th key={d}>{d}</Th>
            ))}
            {ALANLAR.map(([k, ad]) => (
              <Th key={k}>{ad}</Th>
            ))}
          </tr>
        </thead>
        <tbody>
          {t.satirlar.map((s, i) => {
            const j = h?.model(i)
            return satir(s, o && j !== undefined ? o.rapor[tablo].satirlar[j] : undefined, g.modeller[i] ?? '')
          })}
          {satir(t.toplam, o?.rapor[tablo].toplam, 'TOPLAM', true)}
        </tbody>
      </table>
      <p className="text-xs text-soluk mt-2 mb-0">Danışman hücreleri fatura/opsiyon (yalnızca Altunizade).</p>
    </div>
  )
}

function BostaTablosu({ g, tablo, baslik }: { g: RaporGorunumu; tablo: 'bostaAb' | 'bostaPortal'; baslik: string }) {
  const t = g.rapor[tablo]
  const o = g.onceki
  const h = o ? hizala(g, o) : null
  const satir = (ad: string, s: SubeIkilisi, e: SubeIkilisi | undefined, toplam = false) => (
    <tr key={ad} className={toplam ? 'bg-zemin' : ''}>
      <H d={ad} sol kalin={toplam} />
      {(['altunizade', 'bodrum', 'toplam'] as const).map((k) => (
        <H key={k} d={s[k]} eski={e?.[k]} degisim={sayiDegisimi(s[k], e?.[k])} kalin={toplam || k === 'toplam'} />
      ))}
    </tr>
  )
  return (
    <Kart className="flex-[1_1_360px] min-w-0 flex flex-col gap-3 break-inside-avoid">
      <h2 className="text-base font-semibold m-0">{baslik}</h2>
      <table className="w-full text-[13px] border-separate border-spacing-0">
        <thead>
          <tr>
            <Th sol>Model</Th>
            <Th>Altunizade</Th>
            <Th>Bodrum</Th>
            <Th>Toplam</Th>
          </tr>
        </thead>
        <tbody>
          {t.satirlar.map((s, i) => {
            const j = h?.model(i)
            return satir(g.modeller[i] ?? '', s, o && j !== undefined ? o.rapor[tablo].satirlar[j] : undefined)
          })}
          {satir('TOPLAM', t.toplam, o?.rapor[tablo].toplam, true)}
        </tbody>
      </table>
    </Kart>
  )
}

function GenelStok({ g }: { g: RaporGorunumu }) {
  const s = g.rapor.genelStok
  const e = g.onceki?.rapor.genelStok
  const satirlar: [string, keyof typeof s, boolean][] = [
    ['AB satış', 'abSatis', false],
    ['Portal satış', 'portalSatis', false],
    ['Toplam satış', 'toplamSatis', true],
    ['AB opsiyon', 'abOpsiyon', false],
    ['Portal opsiyon', 'portalOpsiyon', false],
    ['Toplam opsiyon', 'toplamOpsiyon', true],
    ['AB boşta', 'abBosta', false],
    ['Portal boşta', 'portalBosta', false],
    ['Toplam boşta', 'toplamBosta', true],
    ['Net stok (opsiyon + boşta)', 'netStok', true]
  ]
  return (
    <Kart className="flex-[1_1_360px] min-w-0 flex flex-col gap-3 break-inside-avoid">
      <h2 className="text-base font-semibold m-0">Genel stok özeti</h2>
      <table className="w-full text-[13px] border-separate border-spacing-0">
        <thead>
          <tr>
            <Th sol>Durum</Th>
            <Th>Altunizade</Th>
            <Th>Bodrum</Th>
            <Th>Toplam</Th>
          </tr>
        </thead>
        <tbody>
          {satirlar.map(([ad, k, kalin]) => (
            <tr key={k} className={kalin ? 'bg-zemin' : ''}>
              <H d={ad} sol kalin={kalin} />
              {(['altunizade', 'bodrum', 'toplam'] as const).map((x) => (
                <H key={x} d={s[k][x]} eski={e?.[k][x]} degisim={sayiDegisimi(s[k][x], e?.[k][x])} kalin={kalin} />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Kart>
  )
}

function DanismanOzeti({ g }: { g: RaporGorunumu }) {
  const r = g.rapor
  const alt = r.danismanlar.map((ad, i) => {
    const d = r.genel.toplam.danisman[i]!
    return { ad, fatura: d.fatura, opsiyon: d.opsiyon, toplam: d.fatura + d.opsiyon }
  })
  const at = alt.reduce((t, d) => ({ fatura: t.fatura + d.fatura, opsiyon: t.opsiyon + d.opsiyon, toplam: t.toplam + d.toplam }), { fatura: 0, opsiyon: 0, toplam: 0 })
  const bt = r.bodrumDanismanToplam
  const enBuyuk = Math.max(1, ...alt.map((d) => d.toplam), ...r.bodrumDanismanlari.map((d) => d.toplam))
  const satir = (d: { ad: string; fatura: number; opsiyon: number; toplam: number }, toplam = false) => (
    <tr key={d.ad} className={toplam ? 'bg-zemin' : ''}>
      <td className={`px-2.5 py-1.5 border-b border-cizgi ${toplam ? 'font-semibold' : ''}`}>
        <div className="flex items-center gap-2.5">
          <span className="w-[150px] truncate">{d.ad}</span>
          {!toplam && (
            <span className="flex gap-[2px] h-1.5 grow min-w-[60px]">
              <span className="rounded" style={{ width: `${(d.fatura / enBuyuk) * 100}%`, background: GRAFIK_RENK.satis }} />
              <span className="rounded" style={{ width: `${(d.opsiyon / enBuyuk) * 100}%`, background: GRAFIK_RENK.opsiyon }} />
            </span>
          )}
        </div>
      </td>
      <H d={d.fatura} kalin={toplam} />
      <H d={d.opsiyon} kalin={toplam} />
      <H d={d.toplam} kalin />
    </tr>
  )
  const bolum = (ad: string) => (
    <tr>
      <td colSpan={4} className="px-2.5 pt-3 pb-1 text-xs font-semibold text-soluk">
        {ad}
      </td>
    </tr>
  )
  return (
    <Kart className="flex-[1_1_360px] min-w-0 flex flex-col gap-3 break-inside-avoid">
      <h2 className="text-base font-semibold m-0">Danışman satış özeti</h2>
      <table className="w-full text-[13px] border-separate border-spacing-0">
        <thead>
          <tr>
            <Th sol>Danışman</Th>
            <Th>Fatura</Th>
            <Th>Opsiyon</Th>
            <Th>Toplam</Th>
          </tr>
        </thead>
        <tbody>
          {bolum('ALTUNİZADE')}
          {alt.map((d) => satir(d))}
          {satir({ ad: 'Altunizade toplam', ...at }, true)}
          {bolum('BODRUM')}
          {r.bodrumDanismanlari.map((d) => satir(d))}
          {satir({ ad: 'Bodrum toplam', ...bt }, true)}
          {satir({ ad: 'İki şube genel toplam', fatura: at.fatura + bt.fatura, opsiyon: at.opsiyon + bt.opsiyon, toplam: at.toplam + bt.toplam }, true)}
        </tbody>
      </table>
      {r.danismaniEslesmeyen > 0 && (
        <Uyari tur="hata">
          Altunizade'de {r.danismaniEslesmeyen} satış/opsiyonun danışmanı rapor listesinde yok; danışman toplamı şube toplamından az.
        </Uyari>
      )}
    </Kart>
  )
}

function Kpi({ ad, d, e, renk }: { ad: string; d: SubeIkilisi; e?: SubeIkilisi; renk: string }) {
  const fark = e ? d.toplam - e.toplam : 0
  return (
    <Kart className="flex-[1_1_200px] min-w-0 flex flex-col gap-1.5 break-inside-avoid">
      <div className="flex items-center gap-2 text-[13px] text-soluk">
        <span className="w-2.5 h-2.5 rounded-[3px]" style={{ background: renk }} />
        {ad}
      </div>
      <div className="flex items-baseline gap-2">
        <span className="font-rakam text-4xl font-bold">{d.toplam}</span>
        {e && fark !== 0 && (
          <span className={`text-[13px] font-semibold ${fark > 0 ? 'text-ok-yazi' : 'text-hata-yazi'}`}>
            {fark > 0 ? `▲ ${fark}` : `▼ ${-fark}`}
          </span>
        )}
      </div>
      <div className="flex justify-between text-xs text-soluk">
        <span>Altunizade {d.altunizade}</span>
        <span>Bodrum {d.bodrum}</span>
      </div>
    </Kart>
  )
}

/** Raporun basılı ilk satırı: kimin, hangi dönemin raporu (yalnızca PDF'te). */
function Kunye({ firma, baslik, kullanici }: { firma: string; baslik: string; kullanici: string }) {
  return (
    <div className="hidden print:flex items-center justify-between gap-4 border-b-2 border-vurgu pb-3 mb-1">
      <div className="flex items-center gap-3">
        <Logo boyut={40} />
        <div>
          <div className="text-lg font-bold">{firma}</div>
          <div className="text-[13px] text-soluk">Altunizade / Bodrum stok ve satış raporu</div>
        </div>
      </div>
      <div className="text-right text-[12px] text-soluk">
        <div className="text-[15px] font-semibold text-yazi">{baslik}</div>
        <div>
          Hazırlanma: {new Date().toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' })} · Hazırlayan: {kullanici}
        </div>
      </div>
    </div>
  )
}

function Grafikler({ g }: { g: RaporGorunumu }) {
  const r = g.rapor
  const s = r.genelStok
  const danismanSatirlari = [
    ...r.danismanlar.map((ad, i) => ({ etiket: ad, f: r.genel.toplam.danisman[i]!.fatura, o: r.genel.toplam.danisman[i]!.opsiyon })),
    ...r.bodrumDanismanlari.map((d) => ({ etiket: `${d.ad} (Bodrum)`, f: d.fatura, o: d.opsiyon }))
  ]
    .filter((d) => d.f + d.o > 0)
    .sort((x, y) => y.f + y.o - (x.f + x.o))
  return (
    <>
      <div className="flex flex-wrap gap-4">
        <Kart className="flex-[1_1_360px] min-w-0 flex flex-col gap-2 break-inside-avoid">
          <h2 className="text-base font-semibold m-0">Durum dağılımı</h2>
          <Halka
            baslik="Durum dağılımı"
            merkez={String(s.toplamSatis.toplam + s.toplamOpsiyon.toplam + s.toplamBosta.toplam)}
            alt="toplam araç"
            parcalar={[
              { ad: 'Satış (fatura)', deger: s.toplamSatis.toplam, renk: GRAFIK_RENK.satis },
              { ad: 'Opsiyon', deger: s.toplamOpsiyon.toplam, renk: GRAFIK_RENK.opsiyon },
              { ad: 'Boşta', deger: s.toplamBosta.toplam, renk: GRAFIK_RENK.bosta }
            ]}
          />
        </Kart>
        <Kart className="flex-[1_1_360px] min-w-0 flex flex-col gap-2 break-inside-avoid">
          <h2 className="text-base font-semibold m-0">Şube karşılaştırması</h2>
          <SubeKarsilastirma
            baslik="Şube karşılaştırması"
            gruplar={[
              { ad: 'Satış', altunizade: s.toplamSatis.altunizade, bodrum: s.toplamSatis.bodrum, renk: GRAFIK_RENK.satis, acik: GRAFIK_RENK.satisAcik },
              { ad: 'Opsiyon', altunizade: s.toplamOpsiyon.altunizade, bodrum: s.toplamOpsiyon.bodrum, renk: GRAFIK_RENK.opsiyon, acik: GRAFIK_RENK.opsiyonAcik },
              { ad: 'Boşta', altunizade: s.toplamBosta.altunizade, bodrum: s.toplamBosta.bodrum, renk: GRAFIK_RENK.bosta, acik: GRAFIK_RENK.bostaAcik }
            ]}
          />
        </Kart>
      </div>
      <Kart className="flex flex-col gap-2 break-inside-avoid">
        <h2 className="text-base font-semibold m-0">Model bazında durum</h2>
        <YatayCubuk
          baslik="Model bazında durum"
          lejant={[
            { ad: 'Altunizade satış', renk: GRAFIK_RENK.satis },
            { ad: 'Bodrum satış', renk: GRAFIK_RENK.satisAcik },
            { ad: 'Altunizade opsiyon', renk: GRAFIK_RENK.opsiyon },
            { ad: 'Bodrum opsiyon', renk: GRAFIK_RENK.opsiyonAcik },
            { ad: 'Boşta', renk: GRAFIK_RENK.bostaAcik }
          ]}
          satirlar={r.genel.satirlar.map((m, i) => ({
            etiket: g.modeller[i] ?? '',
            parcalar: [
              { ad: 'Altunizade satış', deger: m.altunizadeSatis, renk: GRAFIK_RENK.satis },
              { ad: 'Bodrum satış', deger: m.bodrumSatis, renk: GRAFIK_RENK.satisAcik },
              { ad: 'Altunizade opsiyon', deger: m.altunizadeOpsiyon, renk: GRAFIK_RENK.opsiyon },
              { ad: 'Bodrum opsiyon', deger: m.bodrumOpsiyon, renk: GRAFIK_RENK.opsiyonAcik },
              { ad: 'Boşta', deger: (r.bostaAb.satirlar[i]?.toplam ?? 0) + (r.bostaPortal.satirlar[i]?.toplam ?? 0), renk: GRAFIK_RENK.bostaAcik }
            ]
          }))}
        />
      </Kart>
      {danismanSatirlari.length > 0 && (
        <Kart className="flex flex-col gap-2 break-inside-avoid">
          <h2 className="text-base font-semibold m-0">Danışman sıralaması</h2>
          <YatayCubuk
            baslik="Danışman sıralaması"
            lejant={[
              { ad: 'Fatura', renk: GRAFIK_RENK.satis },
              { ad: 'Opsiyon', renk: GRAFIK_RENK.opsiyon }
            ]}
            satirlar={danismanSatirlari.map((d) => ({
              etiket: d.etiket,
              parcalar: [
                { ad: 'Fatura', deger: d.f, renk: GRAFIK_RENK.satis },
                { ad: 'Opsiyon', deger: d.o, renk: GRAFIK_RENK.opsiyon }
              ]
            }))}
          />
        </Kart>
      )}
    </>
  )
}

/** Seçilmeyen bölüm PDF'e basılmaz (ekranda görünür). */
const basim = (secili: boolean) => (secili ? '' : 'print:hidden')

function AylikGorunum({ g, tablo, setTablo, sec }: { g: RaporGorunumu; tablo: TabloAdi; setTablo: (t: TabloAdi) => void; sec: RaporSecenekleri }) {
  const s = g.rapor.genelStok
  const e = g.onceki?.rapor.genelStok
  const ozet = yoneticiOzeti(g, g.onceki)
  return (
    <>
      <div className={`flex flex-col gap-4 ${basim(sec.yoneticiOzeti)}`}>
        <div className="flex flex-wrap gap-4">
          <Kpi ad="Satış (fatura)" d={s.toplamSatis} e={e?.toplamSatis} renk={DURUM_RENGI.SATIS} />
          <Kpi ad="Opsiyon" d={s.toplamOpsiyon} e={e?.toplamOpsiyon} renk={DURUM_RENGI.OPSIYON} />
          <Kpi ad="Boşta" d={s.toplamBosta} e={e?.toplamBosta} renk={DURUM_RENGI.BOSTA} />
          <Kpi ad="Net stok" d={s.netStok} e={e?.netStok} renk="var(--vurgu)" />
        </div>
        <Kart className="flex flex-col gap-2 break-inside-avoid">
          <h2 className="text-base font-semibold m-0">Yönetici özeti</h2>
          <ul className="m-0 pl-5 flex flex-col gap-1 text-[14px] leading-relaxed">
            {ozet.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </Kart>
      </div>
      <div className={`flex flex-col gap-4 ${basim(sec.grafikler)}`}>
        <Grafikler g={g} />
      </div>
      <Kart className={`flex flex-col gap-3 ${sec.genel || sec.ab || sec.portal ? '' : 'print:hidden'} print:break-before-page`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold m-0">Model ve danışman raporu</h2>
          <div className="flex bg-zemin rounded-xl p-1 gap-1 print:hidden" role="tablist" aria-label="Kanal">
            <Sekme secili={tablo === 'genel'} onClick={() => setTablo('genel')}>Genel</Sekme>
            <Sekme secili={tablo === 'ab'} onClick={() => setTablo('ab')}>AB</Sekme>
            <Sekme secili={tablo === 'portal'} onClick={() => setTablo('portal')}>Portal</Sekme>
          </div>
        </div>
        {(['genel', 'ab', 'portal'] as const).map((t) => (
          // Ekranda seçili sekme; PDF'te seçeneklerde işaretli olanların hepsi
          <div
            key={t}
            className={`break-inside-avoid ${t === tablo ? (sec[t] ? '' : 'print:hidden') : sec[t] ? 'hidden print:block print:mt-4' : 'hidden'}`}
          >
            <div className="hidden print:block text-sm font-semibold mb-1">{t === 'genel' ? 'GENEL RAPOR' : t === 'ab' ? 'AB RAPORU' : 'PORTAL RAPORU'}</div>
            <ModelTablosu g={g} tablo={t} />
          </div>
        ))}
      </Kart>
      <div className={`flex flex-wrap gap-4 ${basim(sec.bosta)}`}>
        <BostaTablosu g={g} tablo="bostaAb" baslik="AB boşta araçlar" />
        <BostaTablosu g={g} tablo="bostaPortal" baslik="Portal boşta araçlar" />
      </div>
      <div className="flex flex-wrap gap-4">
        <div className={`flex-[1_1_360px] min-w-0 flex ${basim(sec.genelStok)}`}>
          <GenelStok g={g} />
        </div>
        <div className={`flex-[1_1_360px] min-w-0 flex ${basim(sec.danisman)}`}>
          <DanismanOzeti g={g} />
        </div>
      </div>
      <div className={basim(sec.maliyet)}>
        <MaliyetOzetiKarti g={g} />
      </div>
    </>
  )
}

const paraTl = (k: number | null) =>
  k === null ? '—' : (k / 100).toLocaleString('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 })

/** Stoktaki araçların toplam maliyeti: Altunizade hesaplanan, Bodrum dosyadaki maliyet. */
function MaliyetOzetiKarti({ g }: { g: RaporGorunumu }) {
  const m = g.maliyet
  if (!m) {
    return (
      <Kart className="flex flex-col gap-1 break-inside-avoid">
        <h2 className="text-base font-semibold m-0">Maliyet özeti</h2>
        <p className="text-[13px] text-soluk m-0">Bu ay sonu kaydında maliyet bilgisi yok; maliyet özeti 18.12.2026'dan sonra kapatılan aylarda yer alır.</p>
      </Kart>
    )
  }
  const a = m.altunizade
  const b = m.bodrum
  const satirlar: [string, number, number, number, number, number | null][] = [
    ['Altunizade', a.arac, a.maliyetli, a.toplamMaliyetKurus, a.bostaMaliyetKurus, a.karKurus],
    ['Bodrum', b.arac, b.maliyetli, b.toplamMaliyetKurus, b.bostaMaliyetKurus, null],
    ['Toplam', a.arac + b.arac, a.maliyetli + b.maliyetli, a.toplamMaliyetKurus + b.toplamMaliyetKurus, a.bostaMaliyetKurus + b.bostaMaliyetKurus, a.karKurus]
  ]
  const eksik = a.arac - a.maliyetli
  return (
    <Kart className="flex flex-col gap-3 break-inside-avoid">
      <div>
        <h2 className="text-base font-semibold m-0">Maliyet özeti</h2>
        <p className="text-[13px] text-soluk mt-1 mb-0">
          Stoktaki araçlar. Altunizade maliyeti uygulamadaki hesapla, Bodrum maliyeti Bodrum dosyasından.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-[13px] border-collapse">
          <thead>
            <tr className="text-left text-soluk">
              {['Şube', 'Araç', 'Maliyeti bilinen', 'Toplam maliyet', 'Boştakilerin maliyeti', 'Tüm primler dahil kâr'].map((h, i) => (
                <th key={h} scope="col" className={`py-2 px-2 font-semibold border-b border-cizgi ${i > 0 ? 'text-right' : ''}`}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {satirlar.map(([ad, arac, maliyetli, toplam, bosta, kar]) => (
              <tr key={ad} className={ad === 'Toplam' ? 'font-semibold' : ''}>
                <td className="py-2 px-2 border-b border-cizgi">{ad}</td>
                <td className="py-2 px-2 border-b border-cizgi text-right tabular-nums">{arac}</td>
                <td className="py-2 px-2 border-b border-cizgi text-right tabular-nums">{maliyetli}</td>
                <td className="py-2 px-2 border-b border-cizgi text-right tabular-nums">{paraTl(toplam)}</td>
                <td className="py-2 px-2 border-b border-cizgi text-right tabular-nums">{paraTl(bosta)}</td>
                <td className={`py-2 px-2 border-b border-cizgi text-right tabular-nums ${kar !== null && kar < 0 ? 'text-hata-yazi' : ''}`}>{paraTl(kar)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {(eksik > 0 || b.arac - b.maliyetli > 0) && (
        <p className="text-xs text-soluk m-0">
          {[
            eksik > 0 ? `Altunizade'de ${eksik} aracın maliyeti hesaplanamadı (bilgisi eksik)` : null,
            b.arac - b.maliyetli > 0 ? `Bodrum dosyasında ${b.arac - b.maliyetli} aracın maliyeti yok` : null
          ]
            .filter(Boolean)
            .join('; ')}
          ; bu araçlar toplamlara girmez.
        </p>
      )}
    </Kart>
  )
}

function YilGorunum({ y, onceki }: { y: YilOzeti; onceki: YilOzeti | null }) {
  return (
    <>
      <div className="flex flex-wrap gap-4">
        <Kpi ad={`${y.yil} satış (fatura)`} d={y.satis} renk={DURUM_RENGI.SATIS} />
        <Kart className="flex-[1_1_200px] min-w-0 flex flex-col gap-1.5">
          <span className="text-[13px] text-soluk">Verisi olan ay</span>
          <span className="font-rakam text-4xl font-bold">{y.ayAdedi}</span>
          <span className="text-xs text-soluk">Ay sonu kapanışları + içinde bulunulan ay</span>
        </Kart>
      </div>
      {y.ayAdedi === 0 ? (
        <Kart className="py-10 text-center text-sm text-soluk">Bu yıl için kapatılmış ay yok. Aylık raporda "Ayı kapat" ile ay sonu kaydı oluşturulur.</Kart>
      ) : (
        <>
          <Kart className="flex flex-col gap-2 break-inside-avoid">
            <h2 className="text-base font-semibold m-0">Aylara göre satış</h2>
            <AylikSutun
              baslik={`${y.yil} aylara göre satış`}
              aylar={AY_ADLARI.map((a) => a.slice(0, 3))}
              parcalar={[
                { ad: 'Altunizade', renk: GRAFIK_RENK.satis, degerler: y.aylar.map((a) => (a.kaynak ? a.satis.altunizade : null)) },
                { ad: 'Bodrum', renk: GRAFIK_RENK.satisAcik, degerler: y.aylar.map((a) => (a.kaynak ? a.satis.bodrum : null)) }
              ]}
              {...(onceki && onceki.ayAdedi > 0
                ? { cizgi: { ad: `${onceki.yil} toplam`, degerler: onceki.aylar.map((a) => (a.kaynak ? a.satis.toplam : null)) } }
                : {})}
            />
            {onceki && onceki.ayAdedi > 0 && (
              <p className="text-xs text-soluk m-0">
                {onceki.yil} yılı satışı: {onceki.satis.toplam} ({onceki.ayAdedi} ay) · {y.yil}: {y.satis.toplam} ({y.ayAdedi} ay)
              </p>
            )}
          </Kart>
          <Kart className="flex flex-col gap-3 break-inside-avoid">
            <h2 className="text-base font-semibold m-0">Ay sonu tablosu</h2>
            <div className="overflow-auto">
              <table className="w-full text-[13px] border-separate border-spacing-0">
                <thead>
                  <tr>
                    <Th sol>Ay</Th>
                    <Th>Alt. satış</Th>
                    <Th>Bod. satış</Th>
                    <Th>Toplam satış</Th>
                    <Th>Opsiyon</Th>
                    <Th>Boşta</Th>
                    <Th>Net stok</Th>
                    <Th sol>Kaynak</Th>
                  </tr>
                </thead>
                <tbody>
                  {y.aylar
                    .filter((a) => a.kaynak)
                    .map((a) => (
                      <tr key={a.ay}>
                        <H d={AY_ADLARI[a.ay - 1]} sol />
                        <H d={a.satis.altunizade} />
                        <H d={a.satis.bodrum} />
                        <H d={a.satis.toplam} kalin />
                        <H d={a.opsiyon.toplam} />
                        <H d={a.bosta.toplam} />
                        <H d={a.netStok.toplam} />
                        <H d={a.kaynak === 'kapanis' ? 'Ay sonu' : 'Güncel (kapatılmadı)'} sol />
                      </tr>
                    ))}
                  <tr className="bg-zemin">
                    <H d="Yıl toplamı" sol kalin />
                    <H d={y.satis.altunizade} kalin />
                    <H d={y.satis.bodrum} kalin />
                    <H d={y.satis.toplam} kalin />
                    <H d="" />
                    <H d="" />
                    <H d="" />
                    <H d="" />
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="text-xs text-soluk m-0">Satış ayların toplamıdır; opsiyon, boşta ve net stok o ayın sonundaki durumdur.</p>
          </Kart>
          <div className="flex flex-wrap gap-4">
            <Kart className="flex-[1_1_360px] min-w-0 flex flex-col gap-3 break-inside-avoid">
              <h2 className="text-base font-semibold m-0">Model bazında yıllık satış</h2>
              <table className="w-full text-[13px] border-separate border-spacing-0">
                <thead>
                  <tr>
                    <Th sol>Model</Th>
                    <Th>Altunizade</Th>
                    <Th>Bodrum</Th>
                    <Th>Toplam</Th>
                  </tr>
                </thead>
                <tbody>
                  {y.modeller.map((m) => (
                    <tr key={m.ad}>
                      <H d={m.ad} sol />
                      <H d={m.altunizade} />
                      <H d={m.bodrum} />
                      <H d={m.toplam} kalin />
                    </tr>
                  ))}
                </tbody>
              </table>
            </Kart>
            <Kart className="flex-[1_1_360px] min-w-0 flex flex-col gap-3 break-inside-avoid">
              <h2 className="text-base font-semibold m-0">Danışman bazında yıllık satış</h2>
              <table className="w-full text-[13px] border-separate border-spacing-0">
                <thead>
                  <tr>
                    <Th sol>Danışman</Th>
                    <Th sol>Şube</Th>
                    <Th>Fatura</Th>
                  </tr>
                </thead>
                <tbody>
                  {y.danismanlar.map((d) => (
                    <tr key={`${d.sube}|${d.ad}`}>
                      <H d={d.ad} sol />
                      <H d={d.sube === 'ALTUNIZADE' ? 'Altunizade' : 'Bodrum'} sol />
                      <H d={d.fatura} kalin />
                    </tr>
                  ))}
                </tbody>
              </table>
            </Kart>
          </div>
        </>
      )}
    </>
  )
}

const SECENEK_ADLARI: [keyof RaporSecenekleri, string, 'ikisi' | 'excel'][] = [
  ['yoneticiOzeti', 'Yönetici özeti (rakamlar ve özet cümleler)', 'ikisi'],
  ['grafikler', 'Grafikler', 'ikisi'],
  ['genel', 'Genel rapor tablosu', 'ikisi'],
  ['ab', 'AB raporu tablosu', 'ikisi'],
  ['portal', 'Portal raporu tablosu', 'ikisi'],
  ['bosta', 'Boşta araç tabloları', 'ikisi'],
  ['genelStok', 'Genel stok özeti', 'ikisi'],
  ['danisman', 'Danışman satış özeti', 'ikisi'],
  ['maliyet', 'Maliyet özeti (toplam maliyet ve kâr)', 'ikisi'],
  ['stokListesi', 'Stok listesi (araç araç)', 'excel'],
  ['degisimRenkleri', 'Değişim renkleri (karşılaştırma açıksa)', 'ikisi']
]

/** PDF / Excel'e nelerin gireceğini seçme paneli; seçim kaydedilir. */
function CiktiPaneli({ tur, sec, setSec, onOlustur, onKapat, bekliyor, yil }: {
  tur: 'pdf' | 'excel'
  sec: RaporSecenekleri
  setSec: (s: RaporSecenekleri) => void
  onOlustur: () => void
  onKapat: () => void
  bekliyor: boolean
  yil: boolean
}) {
  return (
    <Kart className="flex flex-col gap-3 max-w-xl print:hidden">
      <h2 className="text-base font-semibold m-0">{tur === 'pdf' ? 'PDF' : 'Excel'} çıktısına girecekler</h2>
      {yil ? (
        <p className="text-[13px] text-soluk m-0">Yıl sonu raporunun tamamı basılır.</p>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-x-4 gap-y-2">
          {SECENEK_ADLARI.filter(([, , t]) => t === 'ikisi' || t === tur).map(([k, ad]) => (
            <label key={k} className="flex items-center gap-2 text-[13px]">
              <input type="checkbox" checked={sec[k]} onChange={(e) => setSec({ ...sec, [k]: e.target.checked })} />
              {ad}
            </label>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <Dugme onClick={onOlustur} disabled={bekliyor}>
          {bekliyor ? 'Hazırlanıyor…' : tur === 'pdf' ? 'PDF oluştur' : 'Excel oluştur'}
        </Dugme>
        <Dugme tur="ikincil" onClick={onKapat} disabled={bekliyor}>
          Vazgeç
        </Dugme>
      </div>
    </Kart>
  )
}

export function Raporlar({ kullaniciAdi }: { kullaniciAdi: string }) {
  const [firma, setFirma] = useState('')
  const [sec, setSec] = useState<RaporSecenekleri>(VARSAYILAN_RAPOR_SECENEKLERI)
  const [cikti, setCikti] = useState<'pdf' | 'excel' | null>(null)
  const [oncekiYil, setOncekiYil] = useState<YilOzeti | null>(null)
  const [gorunum, setGorunum] = useState<'aylik' | 'yil'>('aylik')
  const [donem, setDonem] = useState('guncel')
  const [karsilastir, setKarsilastir] = useState<Karsilastirma>('onceki_gun')
  const [tablo, setTablo] = useState<TabloAdi>('genel')
  const [g, setG] = useState<RaporGorunumu | null>(null)
  const [yil, setYil] = useState<number | null>(null)
  const [y, setY] = useState<YilOzeti | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [mesaj, setMesaj] = useState<string | null>(null)
  const [kapat, setKapat] = useState<string | null>(null)
  const [bekliyor, setBekliyor] = useState(false)

  const yukle = () =>
    cagir('rapor:gorunum', { donem, karsilastir: donem === 'guncel' ? karsilastir : karsilastir === 'onceki_gun' ? 'yok' : karsilastir })
      .then((r) => {
        setG(r)
        setYil((v) => v ?? Number(r.buAy.slice(0, 4)))
        setHata(null)
      })
      .catch((e) => setHata(hataMesaji(e)))

  useEffect(() => {
    void yukle()
  }, [donem, karsilastir])

  useEffect(() => {
    if (gorunum !== 'yil' || yil === null) return
    Promise.all([cagir('rapor:yil', { yil }), cagir('rapor:yil', { yil: yil - 1 })])
      .then(([b, o]) => (setY(b), setOncekiYil(o)))
      .catch((e) => setHata(hataMesaji(e)))
  }, [gorunum, yil])

  useEffect(() => {
    Promise.all([cagir('ayar:uygulama'), cagir('ayar:raporSecenekleri')])
      .then(([a, s]) => (setFirma(a.firmaAdi), setSec(s)))
      .catch(() => {})
  }, [])

  async function olustur() {
    if (!cikti || !g) return
    await cagir('ayar:raporSecenekleriKaydet', sec).catch(() => {})
    if (cikti === 'pdf') {
      await islem(() => cagir('rapor:pdf', { dosyaAdi: pdfAdi }), (k) => (k ? (setCikti(null), `${k.ad} kaydedildi.`) : null))
    } else {
      await islem(
        async () => {
          const kok = document.getElementById('rapor-icerik')
          const grafikler = sec.grafikler && kok ? await grafikleriGoruntule(kok) : []
          return cagir('rapor:excel', { donem, karsilastir: g.onceki ? karsilastir : 'yok', secenekler: sec, grafikler })
        },
        (k) => (k ? (setCikti(null), `${k.ad} kaydedildi.`) : null)
      )
    }
  }

  const yillar = useMemo(() => {
    if (!g) return []
    const s = new Set([Number(g.buAy.slice(0, 4)), ...g.kapaliAylar.map((a) => Number(a.slice(0, 4)))])
    return [...s].sort((a, b) => b - a)
  }, [g])

  async function islem<T>(fn: () => Promise<T>, basari: (t: T) => string | null) {
    setBekliyor(true)
    setHata(null)
    setMesaj(null)
    try {
      const m = basari(await fn())
      if (m) setMesaj(m)
    } catch (e) {
      setHata(hataMesaji(e))
    } finally {
      setBekliyor(false)
    }
  }

  const pdfAdi = gorunum === 'yil' ? `Yıl Sonu Raporu ${yil}` : `Aylık Rapor ${g ? (donem === 'guncel' ? g.buAy : donem) : ''}`

  return (
    <>
      <div className="px-1 flex flex-wrap items-end justify-between gap-3 print:hidden">
        <div>
          <div className="text-[13px] text-soluk">{gorunum === 'yil' ? 'Yıl sonu' : g?.baslik ?? 'Rapor'}</div>
          <h1 className="font-rakam text-[32px] font-bold m-0">{gorunum === 'yil' ? `${yil ?? ''} yıl sonu raporu` : 'Aylık model ve danışman raporu'}</h1>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          {gorunum === 'aylik' && donem === 'guncel' && g && (
            <Dugme tur="ikincil" onClick={() => setKapat(g.buAy)} disabled={bekliyor}>
              Ayı kapat
            </Dugme>
          )}
          <Dugme tur="ikincil" disabled={bekliyor || !g} onClick={() => setCikti('pdf')}>
            PDF…
          </Dugme>
          {gorunum === 'aylik' && (
            <Dugme disabled={bekliyor || !g} onClick={() => setCikti('excel')}>
              Excel'e aktar…
            </Dugme>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <div className="flex bg-iz rounded-xl p-1 gap-1" role="tablist" aria-label="Rapor türü">
          <Sekme secili={gorunum === 'aylik'} onClick={() => setGorunum('aylik')}>Aylık</Sekme>
          <Sekme secili={gorunum === 'yil'} onClick={() => setGorunum('yil')}>Yıl sonu</Sekme>
        </div>
        {gorunum === 'aylik' && g && (
          <>
            <Secim
              etiket="Dönem"
              deger={donem}
              onChange={setDonem}
              secenekler={[['guncel', `Güncel (${donemAdi(g.buAy)})`], ...g.kapaliAylar.map((a): [string, string] => [a, `${donemAdi(a)} · ay sonu`])]}
            />
            <Secim<Karsilastirma>
              etiket="Karşılaştır"
              deger={donem !== 'guncel' && karsilastir === 'onceki_gun' ? 'yok' : karsilastir}
              onChange={setKarsilastir}
              secenekler={[
                ['yok', 'Karşılaştırma yok'],
                ...(donem === 'guncel' ? [['onceki_gun', 'Önceki gün'] as [Karsilastirma, string]] : []),
                ['onceki_ay', 'Önceki ay sonu']
              ]}
            />
          </>
        )}
        {gorunum === 'yil' && yil !== null && (
          <Secim etiket="Yıl" deger={String(yil)} onChange={(v) => setYil(Number(v))} secenekler={yillar.map((x): [string, string] => [String(x), String(x)])} />
        )}
      </div>

      {hata && <Uyari tur="hata">{hata}</Uyari>}
      {mesaj && <Uyari tur="ok">{mesaj}</Uyari>}
      {cikti && (
        <CiktiPaneli
          tur={cikti}
          sec={sec}
          setSec={setSec}
          onOlustur={() => void olustur()}
          onKapat={() => setCikti(null)}
          bekliyor={bekliyor}
          yil={gorunum === 'yil'}
        />
      )}

      {kapat && g && (
        <Kart className="flex flex-col gap-3 max-w-xl print:hidden">
          <h2 className="text-base font-semibold m-0">Ay sonu kaydı</h2>
          <p className="text-[13px] text-soluk m-0">
            Güncel rapor seçilen ayın ay sonu olarak saklanır. Ay sonu ve yıl sonu raporları bu kayıtlardan çıkar. Aynı ay yeniden kapatılırsa kayıt güncellenir.
          </p>
          <Secim
            etiket="Ay"
            deger={kapat}
            onChange={setKapat}
            secenekler={[g.buAy, oncekiDonem(g.buAy)].map((a): [string, string] => [a, `${donemAdi(a)}${g.kapaliAylar.includes(a) ? ' (kapatılmış, güncellenecek)' : ''}`])}
          />
          <div className="flex gap-3">
            <Dugme
              disabled={bekliyor}
              onClick={() =>
                void islem(
                  () => cagir('rapor:ayiKapat', { donem: kapat }),
                  (r) => {
                    setKapat(null)
                    void yukle()
                    return `${donemAdi(r.donem)} ay sonu ${r.uzerineYazildi ? 'güncellendi' : 'kaydedildi'}.`
                  }
                )
              }
            >
              {donemAdi(kapat)} ayını kapat
            </Dugme>
            <Dugme tur="ikincil" onClick={() => setKapat(null)}>
              Vazgeç
            </Dugme>
          </div>
        </Kart>
      )}

      <div id="rapor-icerik" className={`flex flex-col gap-4 ${sec.degisimRenkleri ? '' : 'print-renksiz'}`}>
      {g && <Kunye firma={firma} baslik={gorunum === 'yil' ? `${yil} yıl sonu raporu` : g.baslik} kullanici={kullaniciAdi} />}
      {gorunum === 'aylik' && g && (
        <>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-soluk px-1">
            {g.zaman && <span>Kapanış: {tarihBicim(g.zaman, true)}</span>}
            {g.onceki ? (
              <>
                <span>
                  Karşılaştırma: <b className="text-yazi">{g.onceki.etiket}</b>
                </span>
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-ok-zemin border border-cizgi" />arttı</span>
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-hata-zemin border border-cizgi" />azaldı</span>
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-[rgba(245,180,0,0.22)] border border-cizgi" />danışman hücresi değişti</span>
              </>
            ) : (
              (donem === 'guncel' ? karsilastir !== 'yok' : karsilastir === 'onceki_ay') && <span className="print:hidden">Karşılaştırılacak kayıt yok.</span>
            )}
          </div>
          <AylikGorunum g={g} tablo={tablo} setTablo={setTablo} sec={sec} />
        </>
      )}
      {gorunum === 'yil' && y && <YilGorunum y={y} onceki={oncekiYil} />}
      </div>
    </>
  )
}
