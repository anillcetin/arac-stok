import { useEffect, useState, type FormEvent } from 'react'
import type { AktarimSonucu, BodrumDurumu, BodrumOnizleme } from '@shared/ipc'
import { DURUMLAR, DURUM_ADI } from '@shared/arac'
import { cagir, hataMesaji } from '../api'
import { Alan, Dugme, Kart, Uyari } from '../bilesenler/ui'
import { DURUM_RENGI } from '../bilesenler/arac'
import { tarihBicim } from '../bicim'
import { AtlananTablosu, Istatistik } from './ExcelAktarim'

type Asama =
  | { tur: 'bos' }
  | { tur: 'sifre'; hata?: string }
  | { tur: 'okunuyor' }
  | { tur: 'onizleme'; onizleme: BodrumOnizleme; sifre?: string }
  | { tur: 'uygulaniyor'; onizleme: BodrumOnizleme }
  | { tur: 'bitti'; sonuc: AktarimSonucu; onizleme: BodrumOnizleme }

/** Bodrum şubesinin stok dosyasını okur ve Bodrum stokunu dosyayla eşitler (IS-KURALLARI §11). */
export function BodrumOkuma({ onAracStoku }: { onAracStoku: () => void }) {
  const [durum, setDurum] = useState<BodrumDurumu | null>(null)
  const [asama, setAsama] = useState<Asama>({ tur: 'bos' })
  const [sifre, setSifre] = useState('')
  const [hata, setHata] = useState<string | null>(null)
  const mesgul = asama.tur === 'okunuyor' || asama.tur === 'uygulaniyor'

  useEffect(() => {
    cagir('bodrum:durum')
      .then(setDurum)
      .catch((e) => setHata(hataMesaji(e)))
  }, [])

  async function dosyaSec() {
    setHata(null)
    try {
      setDurum(await cagir('bodrum:dosyaSec'))
      setAsama({ tur: 'bos' })
    } catch (e) {
      setHata(hataMesaji(e))
    }
  }

  async function oku(sifreDegeri?: string, sayfa?: string) {
    setHata(null)
    setAsama({ tur: 'okunuyor' })
    try {
      const sonuc = await cagir('bodrum:onizle', {
        ...(sifreDegeri ? { sifre: sifreDegeri } : {}),
        ...(sayfa ? { sayfa } : {})
      })
      if (sonuc.durum === 'hazir') {
        setAsama({ tur: 'onizleme', onizleme: sonuc.onizleme, ...(sifreDegeri ? { sifre: sifreDegeri } : {}) })
      } else {
        setSifre('')
        setAsama({ tur: 'sifre', ...(sonuc.durum === 'sifreHatali' ? { hata: sonuc.mesaj } : {}) })
      }
    } catch (e) {
      setHata(hataMesaji(e))
      setAsama({ tur: 'bos' })
    }
  }

  async function uygula(onizleme: BodrumOnizleme) {
    setAsama({ tur: 'uygulaniyor', onizleme })
    try {
      const { durum: yeniDurum, ...sonuc } = await cagir('bodrum:uygula', { onizlemeId: onizleme.onizlemeId })
      setDurum(yeniDurum)
      setAsama({ tur: 'bitti', sonuc, onizleme })
    } catch (e) {
      setHata(hataMesaji(e))
      setAsama({ tur: 'onizleme', onizleme })
    }
  }

  const son = durum?.sonOkuma ?? null

  return (
    <>
      <div className="px-1 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[13px] text-soluk">Veri</div>
          <h1 className="font-rakam text-[32px] font-bold m-0">Bodrum Okuma</h1>
        </div>
        <div className="flex gap-2">
          <Dugme tur="ikincil" onClick={dosyaSec} disabled={mesgul}>
            {durum?.dosya ? 'Dosyayı değiştir' : 'Bodrum dosyasını seç'}
          </Dugme>
          <Dugme onClick={() => void oku()} disabled={mesgul || !durum?.dosya}>
            Bodrum'u oku
          </Dugme>
        </div>
      </div>

      {hata && <Uyari tur="hata">{hata}</Uyari>}

      <div className="flex flex-wrap gap-4">
        <Kart className="flex-[2_1_380px] min-w-0 flex flex-col gap-2">
          <div className="text-[13px] text-soluk">Bodrum dosyası</div>
          {durum?.dosya ? (
            <>
              <div className="text-base font-semibold break-all">{durum.dosya.ad}</div>
              <div className="text-[13px] text-soluk break-all">{durum.dosya.klasor}</div>
              {!durum.dosya.erisilebilir && (
                <Uyari tur="hata">Dosyaya şu an ulaşılamıyor. Paylaşılan klasöre bu bilgisayarın erişimi olduğundan emin olun.</Uyari>
              )}
            </>
          ) : (
            <p className="text-sm text-soluk m-0">
              Henüz seçilmedi. "2-YENİ BODRUM STOK.xlsm" dosyasını (ağ klasörü ya da senkronize klasör olabilir) bir kez
              seçin; uygulama yolu hatırlar.
            </p>
          )}
        </Kart>
        <Kart className="flex-[1_1_260px] min-w-0 flex flex-col gap-2">
          <div className="text-[13px] text-soluk">Son okuma</div>
          {son ? (
            <>
              <div className="text-base font-semibold">{tarihBicim(son.zaman, true)}</div>
              <div className="text-[13px] text-soluk">
                {son.sayfa} · {son.aracSayisi} araç{son.atlanan ? ` · ${son.atlanan} atlanan` : ''}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {DURUMLAR.map((d) => (
                  <span key={d} className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zemin text-xs">
                    <span className="w-2 h-2 rounded-[3px]" style={{ background: DURUM_RENGI[d] }} />
                    {DURUM_ADI[d]} <b>{son.durumlar[d]}</b>
                  </span>
                ))}
              </div>
            </>
          ) : (
            <p className="text-sm text-soluk m-0">Bodrum henüz okunmadı.</p>
          )}
        </Kart>
      </div>

      {asama.tur === 'bos' && (
        <Kart className="flex flex-col gap-2 py-8 items-center text-center">
          <div className="text-base font-semibold">Bodrum stoku dosyadan okunur</div>
          <p className="text-sm text-soluk max-w-xl m-0">
            En yeni ay sayfası (ör. "ARALIK-2026") okunur ve önce önizleme gösterilir. Onaylayınca Bodrum stoku dosyayla
            eşitlenir: yeni araçlar eklenir, değişenler güncellenir, dosyada artık olmayan Bodrum araçları stoktan
            çıkarılır. Öncesinde otomatik yedek alınır. Altunizade stoku etkilenmez.
          </p>
        </Kart>
      )}

      {asama.tur === 'sifre' && (
        <Kart className="max-w-md">
          <form
            className="flex flex-col gap-3.5"
            onSubmit={(e: FormEvent) => {
              e.preventDefault()
              void oku(sifre)
            }}
          >
            <div>
              <h2 className="text-base font-semibold m-0">{durum?.dosya?.ad}</h2>
              <p className="text-[13px] text-soluk mt-1 mb-0">Bu dosya şifreli. Şifre yalnızca okumak için kullanılır, saklanmaz.</p>
            </div>
            {asama.hata && <Uyari tur="hata">{asama.hata}</Uyari>}
            <Alan etiket="Dosya şifresi" type="password" autoFocus value={sifre} onChange={(e) => setSifre(e.target.value)} />
            <Dugme type="submit" disabled={!sifre}>
              Dosyayı oku
            </Dugme>
          </form>
        </Kart>
      )}

      {asama.tur === 'okunuyor' && (
        <Kart className="flex flex-col items-center gap-3 py-12 text-center">
          <div className="w-9 h-9 rounded-full border-4 border-iz border-t-vurgu animate-spin" aria-hidden="true" />
          <div className="font-semibold">Bodrum dosyası okunuyor…</div>
        </Kart>
      )}

      {(asama.tur === 'onizleme' || asama.tur === 'uygulaniyor') && (
        <>
          <Kart className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold m-0">Önizleme · {asama.onizleme.dosya}</h2>
                <p className="text-[13px] text-soluk mt-1 mb-0">Henüz hiçbir şey kaydedilmedi.</p>
              </div>
              <label className="flex items-center gap-2 text-[13px]">
                <span className="text-soluk">Ay sayfası</span>
                <select
                  value={asama.onizleme.sayfa}
                  onChange={(e) => void oku(asama.tur === 'onizleme' ? asama.sifre : undefined, e.target.value)}
                  disabled={asama.tur === 'uygulaniyor'}
                  className="h-10 px-3 rounded-xl border border-cizgi bg-kart text-yazi"
                >
                  {asama.onizleme.aySayfalari.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-3">
              <Istatistik etiket="Okunan araç" deger={asama.onizleme.aracSayisi} />
              <Istatistik etiket="Yeni eklenecek" deger={asama.onizleme.yeni} />
              <Istatistik etiket="Güncellenecek" deger={asama.onizleme.guncellenecek} aciklama="Şasisi zaten kayıtlı" />
              <Istatistik etiket="Stoktan çıkacak" deger={asama.onizleme.cikarilacak} aciklama="Bodrum dosyasında artık yok" />
            </div>
            <div className="flex flex-wrap gap-2">
              {DURUMLAR.map((d) => (
                <span key={d} className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-zemin text-[13px]">
                  <span className="w-2.5 h-2.5 rounded-[3px]" style={{ background: DURUM_RENGI[d] }} />
                  {DURUM_ADI[d]} <b>{asama.onizleme.durumlar[d]}</b>
                </span>
              ))}
            </div>
            <div className="flex gap-3">
              <Dugme
                onClick={() => void uygula(asama.onizleme)}
                disabled={asama.tur === 'uygulaniyor' || asama.onizleme.aracSayisi === 0}
              >
                {asama.tur === 'uygulaniyor' ? 'Güncelleniyor…' : 'Bodrum stokunu güncelle'}
              </Dugme>
              <Dugme tur="ikincil" onClick={() => setAsama({ tur: 'bos' })} disabled={asama.tur === 'uygulaniyor'}>
                Vazgeç
              </Dugme>
            </div>
          </Kart>
          <AtlananTablosu atlananlar={asama.onizleme.atlananlar} />
        </>
      )}

      {asama.tur === 'bitti' && (
        <Kart className="flex flex-col gap-4">
          <Uyari tur="ok">
            {asama.onizleme.sayfa} okundu: {asama.sonuc.eklenen} yeni araç, {asama.sonuc.guncellenen} güncellenen
            {asama.sonuc.durumuDegisen ? `, ${asama.sonuc.durumuDegisen} durum değişikliği` : ''}
            {asama.sonuc.cikarilan ? `, ${asama.sonuc.cikarilan} araç stoktan çıktı` : ''}.
          </Uyari>
          <div className="flex gap-3">
            <Dugme onClick={onAracStoku}>Araç stokuna git</Dugme>
            <Dugme tur="ikincil" onClick={() => setAsama({ tur: 'bos' })}>
              Tamam
            </Dugme>
          </div>
        </Kart>
      )}
    </>
  )
}
