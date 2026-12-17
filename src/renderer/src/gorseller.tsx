import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { ModelGorseli } from '@shared/ipc'
import { cagir } from './api'
import { AracCizimi } from './bilesenler/arac'
import { adAnahtari } from '../../domain/metin'

interface GorselBaglam {
  liste: ModelGorseli[]
  /** model grubu adı (+ renk) → görsel (data URL): önce model + renk, yoksa model görseli */
  adla: (ad: string | null, renk?: string | null) => string | null
  guncelle: (yeni: ModelGorseli[]) => void
}

const Baglam = createContext<GorselBaglam | null>(null)

/** Model görsellerini bir kez yükler, tüm ekranlara dağıtır. */
export function GorselSaglayici({ children }: { children: ReactNode }) {
  const [liste, setListe] = useState<ModelGorseli[]>([])

  useEffect(() => {
    cagir('gorsel:liste').then(setListe).catch(() => setListe([]))
  }, [])

  const adla = useCallback(
    (ad: string | null, renk?: string | null) => {
      const g = ad ? liste.find((x) => x.ad === ad) : undefined
      if (!g) return null
      const r = renk ? g.renkler.find((x) => x.anahtar === adAnahtari(renk))?.veriUrl : null
      return r ?? g.veriUrl
    },
    [liste]
  )

  return <Baglam.Provider value={{ liste, adla, guncelle: setListe }}>{children}</Baglam.Provider>
}

export function useGorseller(): GorselBaglam {
  const b = useContext(Baglam)
  if (!b) throw new Error('useGorseller GorselSaglayici içinde kullanılmalı')
  return b
}

/** Model grubunun yüklenmiş görseli; yoksa renge göre çizim. */
export function AracGorseli({ modelGrubu, renk, genislik }: { modelGrubu: string | null; renk: string | null; genislik: number }) {
  const { adla } = useGorseller()
  const url = adla(modelGrubu, renk)
  return url ? (
    <img src={url} alt={modelGrubu ?? ''} className="w-full h-full object-cover" />
  ) : (
    <AracCizimi renk={renk} genislik={genislik} />
  )
}
