import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Tema } from '@shared/sabitler'
import { cagir } from './api'

interface TemaBaglam {
  tema: Tema
  degistir: () => void
}

const Baglam = createContext<TemaBaglam | null>(null)

function uygula(tema: Tema): void {
  document.documentElement.classList.toggle('dark', tema === 'koyu')
}

export function TemaSaglayici({ children }: { children: ReactNode }) {
  const [tema, setTema] = useState<Tema>('acik')

  useEffect(() => {
    cagir('ayar:temaGetir')
      .then((t) => {
        setTema(t)
        uygula(t)
      })
      .catch(() => uygula('acik'))
  }, [])

  const degistir = useCallback(() => {
    setTema((eski) => {
      const yeni: Tema = eski === 'koyu' ? 'acik' : 'koyu'
      uygula(yeni)
      cagir('ayar:temaKaydet', yeni).catch(() => undefined)
      return yeni
    })
  }, [])

  return <Baglam.Provider value={{ tema, degistir }}>{children}</Baglam.Provider>
}

export function useTema(): TemaBaglam {
  const b = useContext(Baglam)
  if (!b) throw new Error('useTema TemaSaglayici içinde kullanılmalı')
  return b
}
