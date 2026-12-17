/**
 * SVG grafikler. Renkler sabit (dışa aktarımda görüntüye çevrilebilsin); yazılar currentColor.
 * `data-grafik` taşıyan her grafik Excel'e görüntü olarak eklenebilir (svgPng).
 */

export const RENK = {
  satis: '#EF4F55',
  satisAcik: '#F7A3A6',
  opsiyon: '#F5B400',
  opsiyonAcik: '#F9DB80',
  bosta: '#22A565',
  bostaAcik: '#8FD3B0',
  vurgu: '#3B6EF5',
  soluk: '#98A3B6'
}

const YAZI = { fontFamily: 'Inter, Segoe UI, sans-serif', fill: 'currentColor' } as const

export interface Parca {
  ad: string
  deger: number
  renk: string
}

function Lejant({ parcalar, y, x = 0 }: { parcalar: { ad: string; renk: string }[]; y: number; x?: number }) {
  let px = x
  return (
    <g>
      {parcalar.map((p) => {
        const g = (
          <g key={p.ad} transform={`translate(${px},${y})`}>
            <rect width={10} height={10} rx={3} fill={p.renk} />
            <text x={15} y={9} fontSize={12} {...YAZI} opacity={0.75}>
              {p.ad}
            </text>
          </g>
        )
        px += 26 + p.ad.length * 6.6
        return g
      })}
    </g>
  )
}

/** Yığılmış yatay çubuklar (model, danışman). */
export function YatayCubuk({
  baslik,
  satirlar,
  lejant,
  etiketGenislik = 210
}: {
  baslik: string
  satirlar: { etiket: string; parcalar: Parca[] }[]
  lejant: { ad: string; renk: string }[]
  etiketGenislik?: number
}) {
  const G = 820
  const satirH = 26
  const ust = 30
  const alan = G - etiketGenislik - 50
  const enBuyuk = Math.max(1, ...satirlar.map((s) => s.parcalar.reduce((t, p) => t + p.deger, 0)))
  const H = ust + satirlar.length * satirH + 6
  return (
    <svg data-grafik={baslik} viewBox={`0 0 ${G} ${H}`} width="100%" role="img" aria-label={baslik}>
      <Lejant parcalar={lejant} y={2} />
      {satirlar.map((s, i) => {
        const y = ust + i * satirH
        const toplam = s.parcalar.reduce((t, p) => t + p.deger, 0)
        let x = etiketGenislik
        return (
          <g key={s.etiket + i}>
            <text x={0} y={y + 14} fontSize={12.5} {...YAZI}>
              {s.etiket.length > 30 ? `${s.etiket.slice(0, 29)}…` : s.etiket}
            </text>
            <rect x={etiketGenislik} y={y + 3} width={alan} height={14} rx={4} fill="currentColor" opacity={0.07} />
            {s.parcalar.map((p) => {
              const w = (p.deger / enBuyuk) * alan
              const r = (
                <rect key={p.ad} x={x} y={y + 3} width={w} height={14} fill={p.renk}>
                  <title>{`${s.etiket} · ${p.ad}: ${p.deger}`}</title>
                </rect>
              )
              x += w
              return r
            })}
            <text x={G - 4} y={y + 14} fontSize={12.5} fontWeight={700} textAnchor="end" {...YAZI}>
              {toplam}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

/** Halka (durum dağılımı) */
export function Halka({ baslik, parcalar, merkez, alt }: { baslik: string; parcalar: Parca[]; merkez: string; alt: string }) {
  const toplam = Math.max(1, parcalar.reduce((t, p) => t + p.deger, 0))
  const R = 70
  const C = 2 * Math.PI * R
  let bas = 0
  return (
    <svg data-grafik={baslik} viewBox="0 0 400 190" width="100%" role="img" aria-label={baslik}>
      <g transform="translate(95,95) rotate(-90)">
        <circle r={R} fill="none" stroke="currentColor" strokeOpacity={0.07} strokeWidth={26} />
        {parcalar.map((p) => {
          const uz = (p.deger / toplam) * C
          const c = <circle key={p.ad} r={R} fill="none" stroke={p.renk} strokeWidth={26} strokeDasharray={`${uz} ${C - uz}`} strokeDashoffset={-bas} />
          bas += uz
          return c
        })}
      </g>
      <text x={95} y={100} fontSize={30} fontWeight={700} textAnchor="middle" {...YAZI}>
        {merkez}
      </text>
      <text x={95} y={120} fontSize={11.5} textAnchor="middle" {...YAZI} opacity={0.7}>
        {alt}
      </text>
      {parcalar.map((p, i) => (
        <g key={p.ad} transform={`translate(205,${45 + i * 34})`}>
          <rect width={12} height={12} rx={3} fill={p.renk} />
          <text x={20} y={11} fontSize={13} {...YAZI}>
            {p.ad}
          </text>
          <text x={190} y={11} fontSize={14} fontWeight={700} textAnchor="end" {...YAZI}>
            {p.deger}
          </text>
          <text x={190} y={26} fontSize={11} textAnchor="end" {...YAZI} opacity={0.6}>
            %{Math.round((p.deger / toplam) * 100)}
          </text>
        </g>
      ))}
    </svg>
  )
}

/** İki şubeyi yan yana karşılaştıran gruplu çubuklar. */
export function SubeKarsilastirma({ baslik, gruplar }: { baslik: string; gruplar: { ad: string; altunizade: number; bodrum: number; renk: string; acik: string }[] }) {
  const G = 400
  const H = 190
  const enBuyuk = Math.max(1, ...gruplar.flatMap((g) => [g.altunizade, g.bodrum]))
  const alanH = 120
  const gw = (G - 20) / gruplar.length
  return (
    <svg data-grafik={baslik} viewBox={`0 0 ${G} ${H}`} width="100%" role="img" aria-label={baslik}>
      {gruplar.map((g, i) => {
        const x0 = 20 + i * gw
        const bw = Math.min(42, gw / 3)
        const cubuk = (deger: number, renk: string, dx: number, etiket: string) => {
          const h = (deger / enBuyuk) * alanH
          return (
            <g>
              <rect x={x0 + dx} y={14 + alanH - h} width={bw} height={Math.max(h, 1)} rx={4} fill={renk} />
              <text x={x0 + dx + bw / 2} y={10 + alanH - h} fontSize={12} fontWeight={700} textAnchor="middle" {...YAZI}>
                {deger}
              </text>
              <text x={x0 + dx + bw / 2} y={14 + alanH + 14} fontSize={10.5} textAnchor="middle" {...YAZI} opacity={0.6}>
                {etiket}
              </text>
            </g>
          )
        }
        return (
          <g key={g.ad}>
            {cubuk(g.altunizade, g.renk, gw / 2 - bw - 2, 'Alt.')}
            {cubuk(g.bodrum, g.acik, gw / 2 + 2, 'Bod.')}
            <text x={x0 + gw / 2} y={14 + alanH + 34} fontSize={13} fontWeight={600} textAnchor="middle" {...YAZI}>
              {g.ad}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

/** Aylık sütunlar (yığılmış) + isteğe bağlı karşılaştırma çizgisi (önceki yıl). */
export function AylikSutun({
  baslik,
  aylar,
  parcalar,
  cizgi
}: {
  baslik: string
  aylar: string[]
  parcalar: { ad: string; renk: string; degerler: (number | null)[] }[]
  cizgi?: { ad: string; degerler: (number | null)[] }
}) {
  const G = 820
  const H = 240
  const ust = 34
  const alanH = 160
  const toplamlar = aylar.map((_, i) => parcalar.reduce((t, p) => t + (p.degerler[i] ?? 0), 0))
  const enBuyuk = Math.max(1, ...toplamlar, ...(cizgi?.degerler.map((d) => d ?? 0) ?? []))
  const w = (G - 20) / aylar.length
  const y = (d: number) => ust + alanH - (d / enBuyuk) * alanH
  const noktalar = cizgi?.degerler.map((d, i) => (d === null ? null : `${20 + i * w + w / 2},${y(d)}`)).filter(Boolean)
  return (
    <svg data-grafik={baslik} viewBox={`0 0 ${G} ${H}`} width="100%" role="img" aria-label={baslik}>
      <Lejant parcalar={[...parcalar, ...(cizgi ? [{ ad: cizgi.ad, renk: RENK.vurgu }] : [])]} y={2} />
      {aylar.map((ay, i) => {
        let ustY = ust + alanH
        const x = 20 + i * w + w * 0.22
        const bw = w * 0.56
        return (
          <g key={ay}>
            {parcalar.map((p) => {
              const h = ((p.degerler[i] ?? 0) / enBuyuk) * alanH
              ustY -= h
              return <rect key={p.ad} x={x} y={ustY} width={bw} height={h} fill={p.renk} />
            })}
            {toplamlar[i]! > 0 && (
              <text x={x + bw / 2} y={ustY - 5} fontSize={12} fontWeight={700} textAnchor="middle" {...YAZI}>
                {toplamlar[i]}
              </text>
            )}
            <text x={x + bw / 2} y={ust + alanH + 18} fontSize={12} textAnchor="middle" {...YAZI} opacity={0.75}>
              {ay}
            </text>
          </g>
        )
      })}
      {noktalar && noktalar.length > 1 && <polyline points={noktalar.join(' ')} fill="none" stroke={RENK.vurgu} strokeWidth={2.5} strokeDasharray="6 4" />}
      {cizgi?.degerler.map((d, i) => (d === null ? null : <circle key={i} cx={20 + i * w + w / 2} cy={y(d)} r={4} fill={RENK.vurgu} />))}
    </svg>
  )
}

/** Sayfadaki `svg[data-grafik]` öğelerini beyaz zeminli PNG'ye çevirir (Excel'e eklemek için). */
export async function grafikleriGoruntule(kok: ParentNode, olcek = 2): Promise<{ baslik: string; png: string }[]> {
  const sonuc: { baslik: string; png: string }[] = []
  for (const svg of Array.from(kok.querySelectorAll<SVGSVGElement>('svg[data-grafik]'))) {
    const kutu = svg.viewBox.baseVal
    const kopya = svg.cloneNode(true) as SVGSVGElement
    kopya.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    kopya.setAttribute('width', String(kutu.width * olcek))
    kopya.setAttribute('height', String(kutu.height * olcek))
    kopya.setAttribute('color', '#101828')
    const zemin = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
    zemin.setAttribute('width', '100%')
    zemin.setAttribute('height', '100%')
    zemin.setAttribute('fill', '#FFFFFF')
    kopya.insertBefore(zemin, kopya.firstChild)
    const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(kopya))}`
    const img = new Image()
    await new Promise<void>((coz, reddet) => {
      img.onload = () => coz()
      img.onerror = () => reddet(new Error('Grafik görüntüye çevrilemedi.'))
      img.src = url
    })
    const tuval = document.createElement('canvas')
    tuval.width = kutu.width * olcek
    tuval.height = kutu.height * olcek
    tuval.getContext('2d')!.drawImage(img, 0, 0)
    sonuc.push({ baslik: svg.dataset['grafik'] ?? 'Grafik', png: tuval.toDataURL('image/png').split(',')[1]! })
  }
  return sonuc
}
