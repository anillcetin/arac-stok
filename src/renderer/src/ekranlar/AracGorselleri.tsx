import { useEffect, useState } from 'react'
import { cagir, hataMesaji } from '../api'
import { Dugme, Kart, Uyari } from '../bilesenler/ui'
import { AracCizimi } from '../bilesenler/arac'
import { useGorseller } from '../gorseller'

/** Model grubu görseli ve isteğe bağlı renk görselleri. Araçta önce model + renk görseli, yoksa model görseli kullanılır. */
export function AracGorselleri() {
  const { liste, guncelle } = useGorseller()
  const [hata, setHata] = useState<string | null>(null)
  const [bekleyen, setBekleyen] = useState<string | null>(null)
  const [acik, setAcik] = useState<number | null>(null)

  // Renk listesi stoktaki araçlardan gelir; ekrana her girişte tazelenir
  useEffect(() => {
    cagir('gorsel:liste').then(guncelle).catch(() => {})
  }, [])

  async function yukle(sira: number, renk?: string) {
    setHata(null)
    setBekleyen(`${sira}|${renk ?? ''}`)
    try {
      guncelle(await cagir('gorsel:yukle', { sira, ...(renk ? { renk } : {}) }))
    } catch (e) {
      setHata(hataMesaji(e))
    } finally {
      setBekleyen(null)
    }
  }

  async function sil(sira: number, renk?: string) {
    setHata(null)
    try {
      guncelle(await cagir('gorsel:sil', { sira, ...(renk ? { renk } : {}) }))
    } catch (e) {
      setHata(hataMesaji(e))
    }
  }

  const secili = liste.find((g) => g.sira === acik) ?? null

  return (
    <>
      <div className="px-1">
        <div className="text-[13px] text-soluk">Veri</div>
        <h1 className="font-rakam text-[32px] font-bold m-0">Araç Görselleri</h1>
        <p className="text-[13px] text-soluk mt-1.5 mb-0 max-w-3xl">
          Her model grubu için bir görsel yükleyin. İsterseniz "Renkler" ile o modelin renklerine ayrı görsel ekleyin: araçta önce model + renk görseli,
          yoksa model görseli gösterilir. Görseller küçültülüp veri klasörüne kaydedilir.
        </p>
      </div>
      {hata && <Uyari tur="hata">{hata}</Uyari>}

      {secili && (
        <Kart className="flex flex-col gap-3">
          <div className="flex justify-between items-center">
            <h2 className="text-base font-semibold m-0">{secili.ad} · renkler</h2>
            <Dugme tur="ikincil" onClick={() => setAcik(null)}>
              Kapat
            </Dugme>
          </div>
          {secili.renkler.length === 0 && <p className="text-[13px] text-soluk m-0">Bu modelde stokta renk bilgisi olan araç yok.</p>}
          <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3">
            {secili.renkler.map((r) => (
              <div key={r.anahtar} className="border border-cizgi rounded-2xl overflow-hidden flex flex-col">
                <div className="aspect-[16/10] bg-zemin flex items-center justify-center">
                  {r.veriUrl ? (
                    <img src={r.veriUrl} alt={`${secili.ad} ${r.ad}`} className="w-full h-full object-cover" />
                  ) : secili.veriUrl ? (
                    <img src={secili.veriUrl} alt="" className="w-full h-full object-cover opacity-40" />
                  ) : (
                    <AracCizimi renk={r.ad} genislik={110} />
                  )}
                </div>
                <div className="p-3 flex flex-col gap-2">
                  <div className="text-[13px] font-semibold">
                    {r.ad} <span className="text-soluk font-normal">· {r.aracSayisi} araç</span>
                  </div>
                  <div className="flex gap-1.5">
                    <Dugme tur={r.veriUrl ? 'ikincil' : 'ana'} className="flex-1 !h-9" disabled={bekleyen !== null} onClick={() => void yukle(secili.sira, r.ad)}>
                      {bekleyen === `${secili.sira}|${r.ad}` ? 'Bekleyin…' : r.veriUrl ? 'Değiştir' : 'Yükle'}
                    </Dugme>
                    {r.veriUrl && (
                      <Dugme tur="ikincil" className="!h-9" onClick={() => void sil(secili.sira, r.ad)}>
                        Kaldır
                      </Dugme>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Kart>
      )}

      <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-4">
        {liste.map((g) => (
          <Kart key={g.sira} className={`!p-0 overflow-hidden flex flex-col ${acik === g.sira ? 'ring-2 ring-vurgu' : ''}`}>
            <div className="aspect-[16/10] bg-zemin flex items-center justify-center">
              {g.veriUrl ? <img src={g.veriUrl} alt={g.ad} className="w-full h-full object-cover" /> : <AracCizimi renk={null} genislik={140} />}
            </div>
            <div className="p-4 flex flex-col gap-3">
              <div className="font-semibold text-[15px]">{g.ad}</div>
              <div className="flex gap-2">
                <Dugme tur={g.veriUrl ? 'ikincil' : 'ana'} className="flex-1 !h-10" disabled={bekleyen !== null} onClick={() => void yukle(g.sira)}>
                  {bekleyen === `${g.sira}|` ? 'Bekleyin…' : g.veriUrl ? 'Değiştir' : 'Görsel yükle'}
                </Dugme>
                {g.veriUrl && (
                  <Dugme tur="ikincil" className="!h-10" onClick={() => void sil(g.sira)}>
                    Kaldır
                  </Dugme>
                )}
              </div>
              <button type="button" className="text-[13px] text-vurgu text-left" onClick={() => setAcik(acik === g.sira ? null : g.sira)}>
                Renkler ({g.renkler.length}) · {g.renkler.filter((r) => r.veriUrl).length} görselli
              </button>
            </div>
          </Kart>
        ))}
      </div>
    </>
  )
}
