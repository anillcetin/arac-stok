import type { MaliyetSonucu } from '../../../domain/maliyet'

/** Maliyet / ÖTV / kâr sonucunu gösterir (form önizlemesi, araç detayı, hesap makinesi). */

const tl = (k: number | null) =>
  k === null ? '—' : (k / 100).toLocaleString('tr-TR', { style: 'currency', currency: 'TRY', minimumFractionDigits: 2 })
const yuzde = (o: number | null) => (o === null ? '—' : `%${(o * 100).toLocaleString('tr-TR', { maximumFractionDigits: 2 })}`)

export function MaliyetSonucuGoster({ r, tam = false }: { r: MaliyetSonucu; tam?: boolean }) {
  if (r.eksik.length) {
    return <p className="text-[13px] text-soluk m-0">Hesap için eksik: {r.eksik.join(', ')}.</p>
  }
  const satirlar: [string, string, 'kalin' | 'kar' | ''][] = tam
    ? [
        ['Net alış (vergisiz)', tl(r.netAlis), ''],
        ['%10 sınırından kalan', tl(r.sinirdanKalan), ''],
        ['Asgari ÖTV matrahı', tl(r.asgariMatrah), ''],
        ['Toplam masraf', tl(r.toplamMasraf), ''],
        ['Fatura bedeli', tl(r.faturaBedeli), ''],
        ['Satış KDV matrahı', tl(r.kdvMatrahi), ''],
        ['Alış ÖTV oranı', yuzde(r.alisOtvOrani), ''],
        ['Satış ÖTV oranı', yuzde(r.satisOtvOrani), 'kalin'],
        ['Geriye hesaplanan matrah', tl(r.geriMatrah), ''],
        ['Nihai satış ÖTV matrahı', tl(r.nihaiMatrah), ''],
        ['Satış ÖTV tutarı', tl(r.satisOtv), 'kalin'],
        ['Net satış', tl(r.netSatis), ''],
        ['Normal kâr / zarar', tl(r.normalKar), 'kar'],
        ['Risturn hariç kâr / zarar', tl(r.risturnHaricKar), 'kar'],
        ['Tüm primler dahil kâr / zarar', tl(r.tumPrimlerDahilKar), 'kar'],
        ['Toplam maliyet (vergili)', tl(r.toplamMaliyet), 'kalin']
      ]
    : [
        ['Satış ÖTV oranı', yuzde(r.satisOtvOrani), ''],
        ['Satış ÖTV tutarı', tl(r.satisOtv), ''],
        ['Toplam maliyet (vergili)', tl(r.toplamMaliyet), ''],
        ['Normal kâr / zarar', tl(r.normalKar), 'kar'],
        ['Tüm primler dahil kâr / zarar', tl(r.tumPrimlerDahilKar), 'kar']
      ]
  const karRengi = (k: number | null) => (k === null ? '' : k < 0 ? 'text-hata-yazi' : 'text-ok-yazi')
  const deger: Record<string, number | null> = {
    'Normal kâr / zarar': r.normalKar,
    'Risturn hariç kâr / zarar': r.risturnHaricKar,
    'Tüm primler dahil kâr / zarar': r.tumPrimlerDahilKar
  }
  return (
    <div className="flex flex-col gap-2">
      {r.uyarilar.length > 0 && (
        <div className="text-[12.5px] text-hata-yazi bg-hata-zemin rounded-lg px-2.5 py-1.5">
          Satış ÖTV'si hesaplanamadı: {r.uyarilar.join(' ')}
        </div>
      )}
      <dl className="m-0 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-[13px]">
        {satirlar.map(([ad, d, t]) => (
          <div key={ad} className="contents">
            <dt className="text-soluk">{ad}</dt>
            <dd className={`m-0 text-right tabular-nums ${t === 'kalin' ? 'font-semibold' : ''} ${t === 'kar' ? `font-semibold ${karRengi(deger[ad] ?? null)}` : ''}`}>{d}</dd>
          </div>
        ))}
      </dl>
      {r.varsayilanKullanildi.length > 0 && <p className="text-xs text-soluk m-0">Varsayılan kullanıldı: {r.varsayilanKullanildi.join(', ')}.</p>}
    </div>
  )
}
