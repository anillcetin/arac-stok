import { contextBridge, ipcRenderer } from 'electron'
import { KANALLAR } from '@shared/kanallar'
import type { Api } from '@shared/ipc'

const izinli = new Set<string>(KANALLAR)

const api: Api = {
  cagir: (kanal, ...girdi) => {
    if (!izinli.has(kanal)) {
      return Promise.resolve({ ok: false as const, hata: 'Bilinmeyen işlem.' })
    }
    return ipcRenderer.invoke(kanal, ...girdi)
  }
}

contextBridge.exposeInMainWorld('api', api)
