import { VARSAYILAN_MODEL_KURALLARI, type ModelKurali } from '../shared/arac'
import { modelAnahtari } from './metin'

/** Model metninin grup sırasını döner; hiçbir gruba uymuyorsa -1 (IS-KURALLARI §3). */
export function modelGrubuBul(metin: string, kurallar: readonly ModelKurali[] = VARSAYILAN_MODEL_KURALLARI): number {
  const m = modelAnahtari(metin)
  if (!m) return -1
  for (const k of kurallar) {
    if (k.hepsi.every((parca) => m.includes(parca))) return k.sira
  }
  return -1
}
