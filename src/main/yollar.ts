import { app } from 'electron'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export interface Yollar {
  veriKlasoru: string
  veritabani: string
  yedekler: string
  gorseller: string
  ciktilar: string
  loglar: string
}

interface Yapilandirma {
  veriKlasoru?: string
}

const yapilandirmaDosyasi = (): string => join(app.getPath('userData'), 'yapilandirma.json')

function yapilandirmaOku(): Yapilandirma {
  try {
    return JSON.parse(readFileSync(yapilandirmaDosyasi(), 'utf8')) as Yapilandirma
  } catch {
    return {}
  }
}

export function varsayilanVeriKlasoru(): string {
  return join(app.getPath('documents'), 'Nissan Stok Verileri')
}

/** Veri klasörünü ve alt klasörlerini hazırlar. Klasör yeri yapilandirma.json'dan okunur. */
export function yollariHazirla(): Yollar {
  const kok = yapilandirmaOku().veriKlasoru ?? varsayilanVeriKlasoru()
  const yollar: Yollar = {
    veriKlasoru: kok,
    veritabani: join(kok, 'stok.db'),
    yedekler: join(kok, 'yedekler'),
    gorseller: join(kok, 'gorseller'),
    ciktilar: join(kok, 'ciktilar'),
    loglar: join(kok, 'loglar')
  }
  for (const k of [kok, yollar.yedekler, yollar.gorseller, yollar.ciktilar, yollar.loglar]) {
    if (!existsSync(k)) mkdirSync(k, { recursive: true })
  }
  if (!existsSync(yapilandirmaDosyasi())) {
    writeFileSync(yapilandirmaDosyasi(), JSON.stringify({ veriKlasoru: kok }, null, 2), 'utf8')
  }
  return yollar
}

/** Bir sonraki açılışta kullanılacak veri klasörünü yazar. */
export function veriKlasoruAyarla(klasor: string): void {
  writeFileSync(yapilandirmaDosyasi(), JSON.stringify({ ...yapilandirmaOku(), veriKlasoru: klasor }, null, 2), 'utf8')
}
