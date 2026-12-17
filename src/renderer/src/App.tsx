import { useEffect, useState } from 'react'
import type { AuthDurum, UygulamaBilgi } from '@shared/ipc'
import { cagir } from './api'
import { Kabuk, type Sayfa } from './kabuk/Kabuk'
import { Giris } from './ekranlar/Giris'
import { Ayarlar } from './ekranlar/Ayarlar'
import { GenelBakis } from './ekranlar/GenelBakis'
import { AracStoku } from './ekranlar/AracStoku'
import { ExcelAktarim } from './ekranlar/ExcelAktarim'
import { AracGorselleri } from './ekranlar/AracGorselleri'
import { BodrumOkuma } from './ekranlar/BodrumOkuma'
import { Raporlar } from './ekranlar/Raporlar'
import { GorselSaglayici } from './gorseller'


export function App() {
  const [durum, setDurum] = useState<AuthDurum | null>(null)
  const [bilgi, setBilgi] = useState<UygulamaBilgi | null>(null)
  const [sayfa, setSayfa] = useState<Sayfa>('genel')
  const [baslangicHatasi, setBaslangicHatasi] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([cagir('auth:durum'), cagir('uygulama:bilgi')])
      .then(([d, b]) => {
        setDurum(d)
        setBilgi(b)
      })
      .catch(() => setBaslangicHatasi('Uygulama verilerine ulaşılamadı. Uygulamayı yeniden başlatın.'))
  }, [])

  const oturumAcik = !!durum?.oturum
  // Hareketsizlikte oturumu kapat (Ayarlar > Uygulama; 0 = kapalı)
  useEffect(() => {
    if (!oturumAcik) return
    let zamanlayici: ReturnType<typeof setTimeout> | undefined
    let dakika = 0
    const kur = () => {
      clearTimeout(zamanlayici)
      if (dakika > 0)
        zamanlayici = setTimeout(() => {
          void cagir('auth:cikis').then((d) => {
            setDurum(d)
            setSayfa('genel')
          })
        }, dakika * 60_000)
    }
    const olaylar = ['mousemove', 'keydown', 'mousedown', 'wheel'] as const
    cagir('ayar:uygulama')
      .then((a) => {
        dakika = a.kilitDakika
        kur()
      })
      .catch(() => {})
    for (const o of olaylar) window.addEventListener(o, kur, { passive: true })
    return () => {
      clearTimeout(zamanlayici)
      for (const o of olaylar) window.removeEventListener(o, kur)
    }
  }, [oturumAcik])

  if (baslangicHatasi) {
    return <div className="h-full flex items-center justify-center text-hata-yazi p-8">{baslangicHatasi}</div>
  }
  if (!durum) return null

  if (!durum.oturum) {
    return <Giris kurulum={durum.kurulumGerekli} bilgi={bilgi} onGiris={setDurum} />
  }

  async function cikis() {
    setDurum(await cagir('auth:cikis'))
    setSayfa('genel')
  }

  return (
    <GorselSaglayici>
    <Kabuk
      aktif={sayfa}
      onSec={setSayfa}
      kullaniciAdi={durum.oturum.kullaniciAdi}
      bilgi={bilgi}
      onCikis={cikis}
    >
      {sayfa === 'ayar' ? (
        <Ayarlar bilgi={bilgi} onOturum={setDurum} />
      ) : sayfa === 'genel' ? (
        <GenelBakis onExcel={() => setSayfa('excel')} />
      ) : sayfa === 'stok' ? (
        <AracStoku onExcel={() => setSayfa('excel')} />
      ) : sayfa === 'excel' ? (
        <ExcelAktarim onAracStoku={() => setSayfa('stok')} />
      ) : sayfa === 'gorsel' ? (
        <AracGorselleri />
      ) : sayfa === 'bodrum' ? (
        <BodrumOkuma onAracStoku={() => setSayfa('stok')} />
      ) : (
        <Raporlar kullaniciAdi={durum.oturum.kullaniciAdi} />
      )}
    </Kabuk>
    </GorselSaglayici>
  )
}
