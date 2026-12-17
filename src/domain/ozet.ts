import type { RaporAnligi } from './donem'

/**
 * Yönetici özeti (IS-KURALLARI §14): rapordan otomatik, kısa ve sade cümleler. Saf hesap.
 */

const isaretli = (n: number): string => (n > 0 ? `+${n}` : String(n))

function enBuyuk<T>(dizi: T[], deger: (t: T) => number): T | null {
  let en: T | null = null
  for (const x of dizi) if (deger(x) > 0 && (en === null || deger(x) > deger(en))) en = x
  return en
}

export function yoneticiOzeti(g: RaporAnligi, onceki: (RaporAnligi & { etiket: string }) | null): string[] {
  const r = g.rapor
  const s = r.genelStok
  const c: string[] = []
  c.push(
    `Toplam ${s.toplamSatis.toplam} fatura (Altunizade ${s.toplamSatis.altunizade}, Bodrum ${s.toplamSatis.bodrum}), ` +
      `${s.toplamOpsiyon.toplam} opsiyon ve ${s.toplamBosta.toplam} boşta araç var; net stok ${s.netStok.toplam}.`
  )
  if (onceki) {
    const e = onceki.rapor.genelStok
    c.push(
      `${onceki.etiket} kaydına göre fatura ${isaretli(s.toplamSatis.toplam - e.toplamSatis.toplam)}, ` +
        `opsiyon ${isaretli(s.toplamOpsiyon.toplam - e.toplamOpsiyon.toplam)}, net stok ${isaretli(s.netStok.toplam - e.netStok.toplam)}.`
    )
  }
  const modeller = r.genel.satirlar.map((x, i) => ({
    ad: g.modeller[i] ?? '',
    satis: x.altunizadeSatis + x.bodrumSatis,
    opsiyon: x.altunizadeOpsiyon + x.bodrumOpsiyon,
    bosta: (r.bostaAb.satirlar[i]?.toplam ?? 0) + (r.bostaPortal.satirlar[i]?.toplam ?? 0)
  }))
  const enCokSatan = enBuyuk(modeller, (m) => m.satis)
  const enCokBosta = enBuyuk(modeller, (m) => m.bosta)
  if (enCokSatan) c.push(`En çok fatura ${enCokSatan.ad} modelinde (${enCokSatan.satis} araç, ${enCokSatan.opsiyon} opsiyon).`)
  if (enCokBosta) c.push(`En çok boşta bekleyen ${enCokBosta.ad} (${enCokBosta.bosta} araç).`)

  const alt = enBuyuk(
    r.danismanlar.map((ad, i) => ({ ad, f: r.genel.toplam.danisman[i]?.fatura ?? 0, o: r.genel.toplam.danisman[i]?.opsiyon ?? 0 })),
    (d) => d.f + d.o
  )
  const bod = enBuyuk(r.bodrumDanismanlari, (d) => d.toplam)
  if (alt || bod) {
    const parca = [alt && `Altunizade'de ${alt.ad} (${alt.f} fatura, ${alt.o} opsiyon)`, bod && `Bodrum'da ${bod.ad} (${bod.fatura} fatura, ${bod.opsiyon} opsiyon)`]
    c.push(`Danışmanlarda öne çıkan: ${parca.filter(Boolean).join('; ')}.`)
  }
  if (r.danismaniEslesmeyen > 0) c.push(`Dikkat: ${r.danismaniEslesmeyen} satış/opsiyonun danışmanı rapor listesinde değil.`)
  return c
}
