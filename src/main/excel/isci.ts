import { parentPort, workerData } from 'node:worker_threads'
import { excelOku, type DosyaTuru } from './okuyucu'

/** Excel okumayı arayüzü dondurmadan ayrı iş parçacığında yapar. */
const { yol, sifre, sayfa, tur } = workerData as { yol: string; sifre?: string; sayfa?: string; tur?: DosyaTuru }

excelOku(yol, sifre, sayfa, tur)
  .then((sonuc) => parentPort?.postMessage(sonuc))
  .catch((e: unknown) =>
    parentPort?.postMessage({
      ok: false,
      tur: 'hata',
      mesaj: `Dosya okunurken hata oluştu: ${e instanceof Error ? e.message : String(e)}`
    })
  )
