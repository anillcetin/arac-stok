import { readFileSync } from 'node:fs'
import ExcelJS from 'exceljs'
import { decrypt, isEncrypted } from 'officecrypto-tool'
import type { Hucre, Izgara } from '../../domain/excelStok'
import { enYeniStokSayfasi } from '../../domain/excelStok'
import { bodrumAySayfalari } from '../../domain/bodrumStok'
import { baslikAnahtari, bosluklariSadelestir } from '../../domain/metin'

/**
 * Excel dosyasını (şifreli .xlsm dahil) okuyup stok sayfasının ızgarasını çıkarır.
 * Ağır iş olduğu için uygulamada ayrı iş parçacığında (worker) çalışır.
 */

export type OkumaSonucu =
  | {
      ok: true
      sayfa: string
      sayfalar: string[]
      izgara: Izgara
      danismanListesi: string[] | null
    }
  | { ok: false; tur: 'sifreGerekli' | 'sifreHatali' | 'sayfaYok' | 'hata'; mesaj: string }

function hucreDegeri(deger: ExcelJS.CellValue): Hucre | null {
  if (deger === null || deger === undefined) return null
  if (deger instanceof Date) return { v: deger.toISOString(), tarih: true }
  if (typeof deger === 'number' || typeof deger === 'string' || typeof deger === 'boolean') return { v: deger }
  if (typeof deger === 'object') {
    if ('formula' in deger || 'sharedFormula' in deger) {
      const sonuc = (deger as ExcelJS.CellFormulaValue).result
      if (sonuc === undefined || sonuc === null || (typeof sonuc === 'object' && !(sonuc instanceof Date))) {
        return { v: null, formul: true }
      }
      return sonuc instanceof Date ? { v: sonuc.toISOString(), tarih: true, formul: true } : { v: sonuc, formul: true }
    }
    if ('richText' in deger) return { v: deger.richText.map((p) => p.text).join('') }
    if ('text' in deger) return { v: String((deger as ExcelJS.CellHyperlinkValue).text) }
    if ('error' in deger) return null
  }
  return null
}

function dolguRengi(hucre: ExcelJS.Cell): string | undefined {
  const f = hucre.fill
  if (f && f.type === 'pattern' && f.pattern === 'solid') {
    const argb = f.fgColor?.argb
    if (argb && argb.length >= 6) return argb.slice(-6).toUpperCase()
  }
  return undefined
}

export function izgaraCikar(sayfa: ExcelJS.Worksheet): Izgara {
  const izgara: Izgara = {}
  sayfa.eachRow({ includeEmpty: false }, (satir, r) => {
    const s: Record<number, Hucre> = {}
    satir.eachCell({ includeEmpty: false }, (hucre, c) => {
      // Birleştirilmiş hücrede değer yalnızca ilk (ana) hücrededir; ExcelJS diğerlerine de kopyalar.
      if (hucre.isMerged && hucre.master.address !== hucre.address) return
      const h = hucreDegeri(hucre.value)
      const renk = dolguRengi(hucre)
      if (h || renk) s[c] = { ...(h ?? { v: null }), ...(renk ? { renk } : {}) }
    })
    izgara[r] = s
  })
  return izgara
}

function danismanListesiOku(kitap: ExcelJS.Workbook): string[] | null {
  const sayfa = kitap.worksheets.find((w) => baslikAnahtari(w.name) === 'DANISMANLISTESI')
  if (!sayfa) return null
  const adlar: string[] = []
  sayfa.getColumn(1).eachCell({ includeEmpty: false }, (hucre, r) => {
    if (r < 2) return
    const h = hucreDegeri(hucre.value)
    const ad = h && h.v !== null ? bosluklariSadelestir(String(h.v)) : ''
    if (ad) adlar.push(ad)
  })
  return adlar
}

export type DosyaTuru = 'altunizade' | 'bodrum'

export async function excelOku(
  yol: string,
  sifre?: string,
  sayfaAdi?: string,
  tur: DosyaTuru = 'altunizade'
): Promise<OkumaSonucu> {
  let veri: Buffer = readFileSync(yol)
  if (isEncrypted(veri)) {
    if (!sifre) return { ok: false, tur: 'sifreGerekli', mesaj: 'Bu dosya şifreli. Lütfen şifresini girin.' }
    try {
      veri = await decrypt(veri, { password: sifre })
    } catch {
      return { ok: false, tur: 'sifreHatali', mesaj: 'Dosya şifresi hatalı.' }
    }
  }

  const kitap = new ExcelJS.Workbook()
  try {
    await kitap.xlsx.load(veri as unknown as ArrayBuffer)
  } catch {
    return { ok: false, tur: 'hata', mesaj: 'Dosya okunamadı. Geçerli bir Excel dosyası (.xlsx / .xlsm) seçin.' }
  }

  const sayfalar = kitap.worksheets.map((w) => w.name)
  const secilen = sayfaAdi ?? (tur === 'bodrum' ? (bodrumAySayfalari(sayfalar)[0] ?? null) : enYeniStokSayfasi(sayfalar))
  const sayfa = secilen ? kitap.getWorksheet(secilen) : undefined
  if (!sayfa) {
    const ornek = tur === 'bodrum' ? '"ARALIK-2026"' : '"2026 ARALIK STOK"'
    return { ok: false, tur: 'sayfaYok', mesaj: `Dosyada ${ornek} biçiminde bir stok sayfası bulunamadı.` }
  }

  return {
    ok: true,
    sayfa: sayfa.name,
    sayfalar,
    izgara: izgaraCikar(sayfa),
    danismanListesi: tur === 'altunizade' ? danismanListesiOku(kitap) : null
  }
}
