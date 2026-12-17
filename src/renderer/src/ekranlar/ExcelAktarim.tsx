import { useState, type FormEvent } from 'react'
import type { AktarimSonucu, ExcelOnizleme, SecilenDosya } from '@shared/ipc'
import { DURUMLAR, DURUM_ADI, type AtlananKayit } from '@shared/arac'
import { cagir, hataMesaji } from '../api'
import { Alan, Dugme, Kart, Uyari } from '../bilesenler/ui'
import { DURUM_RENGI } from '../bilesenler/arac'
import { sayiBicim } from '../bicim'

type Asama =
  | { tur: 'bos' }
  | { tur: 'sifre'; dosya: SecilenDosya; hata?: string }
  | { tur: 'okunuyor'; dosya: SecilenDosya }
  | { tur: 'onizleme'; dosya: SecilenDosya; onizleme: ExcelOnizleme; sifre?: string }
  | { tur: 'aktariliyor'; dosya: SecilenDosya; onizleme: ExcelOnizleme }
  | { tur: 'bitti'; sonuc: AktarimSonucu; onizleme: ExcelOnizleme }

export function Istatistik({ etiket, deger, aciklama }: { etiket: string; deger: number; aciklama?: string }) {
  return (
    <div className="bg-zemin rounded-2xl p-4 flex flex-col gap-1">
      <span className="text-[13px] text-soluk">{etiket}</span>
      <span className="font-rakam text-3xl font-bold">{sayiBicim(deger)}</span>
      {aciklama && <span className="text-xs text-soluk">{aciklama}</span>}
    </div>
  )
}

export function ExcelAktarim({ onAracStoku }: { onAracStoku: () => void }) {
  const [asama, setAsama] = useState<Asama>({ tur: 'bos' })
  const [sifre, setSifre] = useState('')
  const [hata, setHata] = useState<string | null>(null)
  const [bilgi, setBilgi] = useState<string | null>(null)

  async function oku(dosya: SecilenDosya, sifreDegeri?: string, sayfa?: string) {
    setHata(null)
    setAsama({ tur: 'okunuyor', dosya })
    try {
      const sonuc = await cagir('excel:onizle', {
        dosyaId: dosya.dosyaId,
        ...(sifreDegeri ? { sifre: sifreDegeri } : {}),
        ...(sayfa ? { sayfa } : {})
      })
      if (sonuc.durum === 'hazir') {
        setAsama({ tur: 'onizleme', dosya, onizleme: sonuc.onizleme, ...(sifreDegeri ? { sifre: sifreDegeri } : {}) })
      } else {
        setAsama({ tur: 'sifre', dosya, ...(sonuc.durum === 'sifreHatali' ? { hata: sonuc.mesaj } : {}) })
      }
    } catch (e) {
      setHata(hataMesaji(e))
      setAsama({ tur: 'bos' })
    }
  }

  async function dosyaSec() {
    setHata(null)
    try {
      const dosya = await cagir('excel:dosyaSec')
      if (!dosya) return
      setSifre('')
      if (dosya.sifreli) setAsama({ tur: 'sifre', dosya })
      else await oku(dosya)
    } catch (e) {
      setHata(hataMesaji(e))
    }
  }

  async function aktar(dosya: SecilenDosya, onizleme: ExcelOnizleme, danismanListesiGuncelle: boolean) {
    setAsama({ tur: 'aktariliyor', dosya, onizleme })
    try {
      const sonuc = await cagir('excel:aktar', { onizlemeId: onizleme.onizlemeId, danismanListesiGuncelle })
      setAsama({ tur: 'bitti', sonuc, onizleme })
    } catch (e) {
      setHata(hataMesaji(e))
      setAsama({ tur: 'onizleme', dosya, onizleme })
    }
  }

  return (
    <>
      <div className="px-1 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[13px] text-soluk">Veri</div>
          <h1 className="font-rakam text-[32px] font-bold m-0">Excel Aktarım</h1>
        </div>
        <div className="flex gap-2">
          <Dugme
            tur="ikincil"
            onClick={() =>
              void cagir('excel:sablon')
                .then((k) => k && setBilgi(`${k.ad} kaydedildi (Belgeler).`))
                .catch((e) => setHata(hataMesaji(e)))
            }
          >
            Boş şablon indir
          </Dugme>
          <Dugme onClick={dosyaSec} disabled={asama.tur === 'okunuyor' || asama.tur === 'aktariliyor'}>
            Excel dosyası seç
          </Dugme>
        </div>
      </div>
      {bilgi && <Uyari tur="ok">{bilgi}</Uyari>}

      {hata && <Uyari tur="hata">{hata}</Uyari>}

      {asama.tur === 'bos' && (
        <Kart className="flex flex-col gap-2 py-10 items-center text-center">
          <div className="text-base font-semibold">Stok Excel'inden araç yükleyin</div>
          <p className="text-sm text-soluk max-w-xl m-0">
            Mevcut stok dosyasını (<b>.xlsm</b> ya da <b>.xlsx</b>) seçin. Şifreliyse şifresi sorulur. En yeni
            "YIL AY STOK" sayfası okunur, önce önizleme gösterilir; onaylamadan hiçbir şey kaydedilmez. Aynı şasi
            tekrar yüklenirse araç güncellenir, durum değiştiyse geçmişe yazılır.
          </p>
        </Kart>
      )}

      {asama.tur === 'sifre' && (
        <Kart className="max-w-md">
          <form
            className="flex flex-col gap-3.5"
            onSubmit={(e: FormEvent) => {
              e.preventDefault()
              void oku(asama.dosya, sifre)
            }}
          >
            <div>
              <h2 className="text-base font-semibold m-0">{asama.dosya.ad}</h2>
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
          <div className="font-semibold">{asama.dosya.ad} okunuyor…</div>
          <p className="text-[13px] text-soluk m-0">Büyük dosyalarda 10–20 saniye sürebilir.</p>
        </Kart>
      )}

      {(asama.tur === 'onizleme' || asama.tur === 'aktariliyor') && (
        <Onizleme
          onizleme={asama.onizleme}
          bekliyor={asama.tur === 'aktariliyor'}
          onSayfa={(s) => void oku(asama.dosya, asama.tur === 'onizleme' ? asama.sifre : undefined, s)}
          onAktar={(liste) => void aktar(asama.dosya, asama.onizleme, liste)}
          onVazgec={() => setAsama({ tur: 'bos' })}
        />
      )}

      {asama.tur === 'bitti' && (
        <Kart className="flex flex-col gap-4">
          <Uyari tur="ok">
            {asama.onizleme.sayfa} aktarıldı: {asama.sonuc.eklenen} yeni araç eklendi, {asama.sonuc.guncellenen} araç
            güncellendi{asama.sonuc.durumuDegisen ? `, ${asama.sonuc.durumuDegisen} aracın durumu değişti` : ''}.
          </Uyari>
          <div className="flex gap-3">
            <Dugme onClick={onAracStoku}>Araç stokuna git</Dugme>
            <Dugme tur="ikincil" onClick={() => setAsama({ tur: 'bos' })}>
              Başka dosya yükle
            </Dugme>
          </div>
        </Kart>
      )}
    </>
  )
}

function Onizleme({
  onizleme: o,
  bekliyor,
  onSayfa,
  onAktar,
  onVazgec
}: {
  onizleme: ExcelOnizleme
  bekliyor: boolean
  onSayfa: (s: string) => void
  onAktar: (danismanListesiGuncelle: boolean) => void
  onVazgec: () => void
}) {
  const [listeyiAl, setListeyiAl] = useState(false)
  return (
    <>
      <Kart className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold m-0">Önizleme · {o.dosya}</h2>
            <p className="text-[13px] text-soluk mt-1 mb-0">Henüz hiçbir şey kaydedilmedi.</p>
          </div>
          <label className="flex items-center gap-2 text-[13px]">
            <span className="text-soluk">Sayfa</span>
            <select
              value={o.sayfa}
              onChange={(e) => onSayfa(e.target.value)}
              disabled={bekliyor}
              className="h-10 px-3 rounded-xl border border-cizgi bg-kart text-yazi"
            >
              {o.stokSayfalari.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-3">
          <Istatistik etiket="Okunan araç" deger={o.aracSayisi} />
          <Istatistik etiket="Yeni eklenecek" deger={o.yeni} />
          <Istatistik etiket="Güncellenecek" deger={o.guncellenecek} aciklama="Şasisi zaten kayıtlı" />
          <Istatistik etiket="Dosyada olmayan" deger={o.dosyadaOlmayan} aciklama="Kayıtlı ama bu dosyada yok; dokunulmaz" />
        </div>
        <div className="flex flex-wrap gap-2">
          {DURUMLAR.map((d) => (
            <span key={d} className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-zemin text-[13px]">
              <span className="w-2.5 h-2.5 rounded-[3px]" style={{ background: DURUM_RENGI[d] }} />
              {DURUM_ADI[d]} <b>{o.durumlar[d]}</b>
            </span>
          ))}
        </div>
        {o.danismanListesi && (
          <p className="text-[13px] text-soluk m-0">
            Dosyadaki danışman listesi: <span className="text-yazi">{o.danismanListesi.join(', ')}</span>
          </p>
        )}
        {o.danismanListesi && o.danismanListesiFarkli && !o.raporListesiBos && (
          <label className="flex items-center gap-2 text-[13px]">
            <input type="checkbox" checked={listeyiAl} onChange={(e) => setListeyiAl(e.target.checked)} />
            Rapor danışman sütunlarını dosyadaki listeyle değiştir (uygulamadaki sıra ve liste yerine)
          </label>
        )}
        <div className="flex gap-3">
          <Dugme onClick={() => onAktar(o.raporListesiBos || listeyiAl)} disabled={bekliyor || o.aracSayisi === 0}>
            {bekliyor ? 'Aktarılıyor…' : `${o.aracSayisi} aracı içe aktar`}
          </Dugme>
          <Dugme tur="ikincil" onClick={onVazgec} disabled={bekliyor}>
            Vazgeç
          </Dugme>
        </div>
      </Kart>

      <AtlananTablosu atlananlar={o.atlananlar} />
    </>
  )
}

export function AtlananTablosu({ atlananlar }: { atlananlar: AtlananKayit[] }) {
  return (
    <Kart className="flex flex-col gap-3">
      <h2 className="text-base font-semibold m-0">Atlanan kayıtlar ({atlananlar.length})</h2>
      {atlananlar.length === 0 ? (
        <p className="text-[13px] text-soluk m-0">Atlanan kayıt yok; tüm satırlar okundu.</p>
      ) : (
        <div className="overflow-auto max-h-80">
          <table className="w-full text-[13px] border-separate border-spacing-0">
            <thead>
              <tr className="text-left text-soluk">
                <th scope="col" className="py-2 pr-3 font-semibold border-b border-cizgi">Satır</th>
                <th scope="col" className="py-2 pr-3 font-semibold border-b border-cizgi">Model</th>
                <th scope="col" className="py-2 pr-3 font-semibold border-b border-cizgi">Kanal</th>
                <th scope="col" className="py-2 pr-3 font-semibold border-b border-cizgi">Danışman</th>
                <th scope="col" className="py-2 font-semibold border-b border-cizgi">Neden</th>
              </tr>
            </thead>
            <tbody>
              {atlananlar.map((a) => (
                <tr key={a.satir}>
                  <td className="py-2 pr-3 border-b border-cizgi">{a.satir}</td>
                  <td className="py-2 pr-3 border-b border-cizgi">{a.model}</td>
                  <td className="py-2 pr-3 border-b border-cizgi">{a.kanal || '—'}</td>
                  <td className="py-2 pr-3 border-b border-cizgi">{a.danisman || '—'}</td>
                  <td className="py-2 border-b border-cizgi text-hata-yazi">{a.neden}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Kart>
  )
}
