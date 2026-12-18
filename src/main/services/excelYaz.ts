import ExcelJS from 'exceljs'
import type { RaporGorunumu, RaporSecenekleri } from '@shared/ipc'
import { DURUM_ADI, KANAL_ADI, SUBE_ADI, type AracOzeti } from '@shared/arac'
import { donemAyristir, AY_ADLARI, hizala, hucreDegisimi, sayiDegisimi, type Degisim } from '../../domain/donem'
import { yoneticiOzeti } from '../../domain/ozet'
import type { RaporTablosu, BostaTablosu, SubeIkilisi } from '../../domain/rapor'

/** Excel çıktıları: rapor + stok listesi ve içe aktarılabilir boş stok şablonu. Dosya yazmaz; kitap döner. */

const BASLIK_DOLGU: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F3146' } }
const TOPLAM_DOLGU: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } }
const DURUM_DOLGU = { SATIS: 'FFFF0000', OPSIYON: 'FFFFFF00', BOSTA: 'FF00B050' } as const
const dolgu = (argb: string): ExcelJS.Fill => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } })
// Değişim renkleri (§5): arttı yeşil, azaldı kırmızı, danışman hücresi değişti sarı
const DEGISIM_DOLGU: Record<Exclude<Degisim, null>, string> = { artti: 'FFC6EFCE', azaldi: 'FFFFC7CE', degisti: 'FFFFEB9C' }

export interface RaporKitabiSecenek {
  secenekler: RaporSecenekleri
  grafikler: { baslik: string; png: string }[]
  firma: string
  kullanici: string
  zaman?: Date
}

function renklendir(c: ExcelJS.Cell, d: Degisim, renkli: boolean): void {
  if (d && renkli) c.fill = dolgu(DEGISIM_DOLGU[d])
}

/** Her sayfanın başındaki künye: firma, rapor adı, dönem, hazırlanma, hazırlayan. */
function kunye(ws: ExcelJS.Worksheet, g: RaporGorunumu, o: RaporKitabiSecenek, baslik: string): void {
  ws.addRow([o.firma]).getCell(1).font = { bold: true, size: 16, color: { argb: 'FF1D4ED8' } }
  ws.addRow([`${baslik} — Altunizade / Bodrum`]).getCell(1).font = { bold: true, size: 13 }
  ws.addRow([g.baslik + (g.onceki && o.secenekler.degisimRenkleri ? ` · karşılaştırma: ${g.onceki.etiket}` : '')])
  const t = (o.zaman ?? new Date()).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' })
  ws.addRow([`Hazırlanma: ${t} · Hazırlayan: ${o.kullanici}`]).getCell(1).font = { color: { argb: 'FF5B6576' } }
}

function baslikSatiri(ws: ExcelJS.Worksheet, degerler: (string | number)[]): void {
  const r = ws.addRow(degerler)
  r.eachCell((c) => {
    c.fill = BASLIK_DOLGU
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } }
    c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
  })
}

function bolumBasligi(ws: ExcelJS.Worksheet, metin: string): void {
  ws.addRow([])
  const r = ws.addRow([metin])
  r.getCell(1).font = { bold: true, size: 13 }
}

function toplamYap(r: ExcelJS.Row): void {
  r.eachCell((c) => {
    c.fill = TOPLAM_DOLGU
    c.font = { bold: true }
  })
}

function modelTablosu(ws: ExcelJS.Worksheet, ad: string, tablo: 'genel' | 'ab' | 'portal', g: RaporGorunumu, renkli: boolean): void {
  const t = g.rapor[tablo]
  const o = g.onceki
  const h = o ? hizala(g, o) : null
  bolumBasligi(ws, ad)
  baslikSatiri(ws, ['MODEL', ...g.rapor.danismanlar, 'ALTUNİZADE SATIŞ', 'BODRUM SATIŞ', 'ALTUNİZADE OPSİYON', 'BODRUM OPSİYON', 'TOPLAM'])
  const n = g.rapor.danismanlar.length
  const satir = (etiket: string, s: RaporTablosu['toplam'], e: RaporTablosu['toplam'] | undefined) => {
    const r = ws.addRow([etiket, ...s.danisman.map((d) => `${d.fatura}/${d.opsiyon}`), s.altunizadeSatis, s.bodrumSatis, s.altunizadeOpsiyon, s.bodrumOpsiyon, s.toplam])
    if (e) {
      s.danisman.forEach((d, i) => {
        const j = h?.danisman(i)
        const ed = j === undefined ? undefined : e.danisman[j]
        renklendir(r.getCell(i + 2), hucreDegisimi(`${d.fatura}/${d.opsiyon}`, ed ? `${ed.fatura}/${ed.opsiyon}` : undefined), renkli)
      })
      ;(['altunizadeSatis', 'bodrumSatis', 'altunizadeOpsiyon', 'bodrumOpsiyon', 'toplam'] as const).forEach((k, i) =>
        renklendir(r.getCell(n + 2 + i), sayiDegisimi(s[k], e[k]), renkli)
      )
    }
    return r
  }
  t.satirlar.forEach((s, i) => {
    const j = h?.model(i)
    satir(g.modeller[i] ?? '', s, o && j !== undefined ? o.rapor[tablo].satirlar[j] : undefined)
  })
  toplamYap(satir('TOPLAM', t.toplam, o?.rapor[tablo].toplam))
}

function bostaTablosu(ws: ExcelJS.Worksheet, ad: string, tablo: 'bostaAb' | 'bostaPortal', g: RaporGorunumu, renkli: boolean): void {
  const t = g.rapor[tablo]
  const o = g.onceki
  const h = o ? hizala(g, o) : null
  bolumBasligi(ws, ad)
  baslikSatiri(ws, ['MODEL', 'ALTUNİZADE', 'BODRUM', 'TOPLAM'])
  const satir = (etiket: string, s: SubeIkilisi, e: SubeIkilisi | undefined) => {
    const r = ws.addRow([etiket, s.altunizade, s.bodrum, s.toplam])
    if (e) (['altunizade', 'bodrum', 'toplam'] as const).forEach((k, i) => renklendir(r.getCell(i + 2), sayiDegisimi(s[k], e[k]), renkli))
    return r
  }
  t.satirlar.forEach((s, i) => {
    const j = h?.model(i)
    satir(g.modeller[i] ?? '', s, o && j !== undefined ? o.rapor[tablo].satirlar[j] : undefined)
  })
  toplamYap(satir('TOPLAM', t.toplam, o?.rapor[tablo].toplam))
}

export function raporKitabi(g: RaporGorunumu, araclar: AracOzeti[] | null, o: RaporKitabiSecenek): ExcelJS.Workbook {
  const sec = o.secenekler
  const renkli = sec.degisimRenkleri
  const kitap = new ExcelJS.Workbook()
  kitap.created = o.zaman ?? new Date()
  kitap.creator = o.kullanici
  kitap.company = o.firma
  kitap.title = `Altunizade / Bodrum stok raporu — ${g.baslik}`
  const ws = kitap.addWorksheet('Aylık Rapor', { views: [{ state: 'frozen', ySplit: 4 }] })
  kunye(ws, g, o, 'AYLIK MODEL VE DANIŞMAN RAPORU')
  const r = g.rapor
  const s = r.genelStok
  const e = g.onceki?.rapor.genelStok

  if (sec.yoneticiOzeti) {
    bolumBasligi(ws, 'YÖNETİCİ ÖZETİ')
    baslikSatiri(ws, ['', 'SATIŞ', 'OPSİYON', 'BOŞTA', 'NET STOK'])
    ws.addRow(['Altunizade', s.toplamSatis.altunizade, s.toplamOpsiyon.altunizade, s.toplamBosta.altunizade, s.netStok.altunizade])
    ws.addRow(['Bodrum', s.toplamSatis.bodrum, s.toplamOpsiyon.bodrum, s.toplamBosta.bodrum, s.netStok.bodrum])
    toplamYap(ws.addRow(['Toplam', s.toplamSatis.toplam, s.toplamOpsiyon.toplam, s.toplamBosta.toplam, s.netStok.toplam]))
    if (e) ws.addRow(['Fark', s.toplamSatis.toplam - e.toplamSatis.toplam, s.toplamOpsiyon.toplam - e.toplamOpsiyon.toplam, s.toplamBosta.toplam - e.toplamBosta.toplam, s.netStok.toplam - e.netStok.toplam])
    for (const c of yoneticiOzeti(g, g.onceki)) ws.addRow([`• ${c}`])
  }
  if (sec.genel) modelTablosu(ws, 'GENEL RAPOR', 'genel', g, renkli)
  if (sec.ab) modelTablosu(ws, 'AB RAPORU', 'ab', g, renkli)
  if (sec.portal) modelTablosu(ws, 'PORTAL RAPORU', 'portal', g, renkli)
  if (sec.bosta) {
    bostaTablosu(ws, 'AB BOŞTA ARAÇLAR', 'bostaAb', g, renkli)
    bostaTablosu(ws, 'PORTAL BOŞTA ARAÇLAR', 'bostaPortal', g, renkli)
  }

  if (sec.genelStok) {
    bolumBasligi(ws, 'GENEL STOK ÖZETİ')
    baslikSatiri(ws, ['DURUM', 'ALTUNİZADE', 'BODRUM', 'TOPLAM'])
    const ozet: [string, keyof typeof s, boolean][] = [
      ['AB SATIŞ', 'abSatis', false],
      ['PORTAL SATIŞ', 'portalSatis', false],
      ['TOPLAM SATIŞ', 'toplamSatis', true],
      ['AB OPSİYON', 'abOpsiyon', false],
      ['PORTAL OPSİYON', 'portalOpsiyon', false],
      ['TOPLAM OPSİYON', 'toplamOpsiyon', true],
      ['AB BOŞTA', 'abBosta', false],
      ['PORTAL BOŞTA', 'portalBosta', false],
      ['TOPLAM BOŞTA', 'toplamBosta', true],
      ['NET STOK (OPSİYON + BOŞTA)', 'netStok', true]
    ]
    for (const [ad, k, kalin] of ozet) {
      const d = s[k]
      const satir = ws.addRow([ad, d.altunizade, d.bodrum, d.toplam])
      if (kalin) toplamYap(satir)
      if (e) (['altunizade', 'bodrum', 'toplam'] as const).forEach((x, i) => renklendir(satir.getCell(i + 2), sayiDegisimi(d[x], e[k][x]), renkli))
    }
  }

  if (sec.danisman) {
    bolumBasligi(ws, 'DANIŞMAN SATIŞ ÖZETİ')
    baslikSatiri(ws, ['DANIŞMAN', 'FATURA', 'OPSİYON', 'TOPLAM'])
    ws.addRow(['ALTUNİZADE']).getCell(1).font = { bold: true }
    r.danismanlar.forEach((ad, i) => {
      const d = r.genel.toplam.danisman[i]!
      ws.addRow([ad, d.fatura, d.opsiyon, d.fatura + d.opsiyon])
    })
    const at = r.genel.toplam.danisman.reduce((t, d) => ({ f: t.f + d.fatura, o: t.o + d.opsiyon }), { f: 0, o: 0 })
    toplamYap(ws.addRow(['ALTUNİZADE TOPLAM', at.f, at.o, at.f + at.o]))
    ws.addRow(['BODRUM']).getCell(1).font = { bold: true }
    for (const d of r.bodrumDanismanlari) ws.addRow([d.ad, d.fatura, d.opsiyon, d.toplam])
    const bt = r.bodrumDanismanToplam
    toplamYap(ws.addRow(['BODRUM TOPLAM', bt.fatura, bt.opsiyon, bt.toplam]))
    toplamYap(ws.addRow(['İKİ ŞUBE GENEL TOPLAM', at.f + bt.fatura, at.o + bt.opsiyon, at.f + at.o + bt.toplam]))
  }

  if (sec.maliyet && g.maliyet) {
    const m = g.maliyet
    bolumBasligi(ws, 'MALİYET ÖZETİ (STOKTAKİ ARAÇLAR)')
    baslikSatiri(ws, ['ŞUBE', 'ARAÇ', 'MALİYETİ BİLİNEN', 'TOPLAM MALİYET (TL)', 'BOŞTAKİLERİN MALİYETİ (TL)', 'TÜM PRİMLER DAHİL KÂR (TL)'])
    const tl = (k: number | null) => (k === null ? '' : k / 100)
    const satirlar = [
      ws.addRow(['Altunizade', m.altunizade.arac, m.altunizade.maliyetli, tl(m.altunizade.toplamMaliyetKurus), tl(m.altunizade.bostaMaliyetKurus), tl(m.altunizade.karKurus)]),
      ws.addRow(['Bodrum', m.bodrum.arac, m.bodrum.maliyetli, tl(m.bodrum.toplamMaliyetKurus), tl(m.bodrum.bostaMaliyetKurus), '']),
      ws.addRow([
        'Toplam', m.altunizade.arac + m.bodrum.arac, m.altunizade.maliyetli + m.bodrum.maliyetli,
        tl(m.altunizade.toplamMaliyetKurus + m.bodrum.toplamMaliyetKurus), tl(m.altunizade.bostaMaliyetKurus + m.bodrum.bostaMaliyetKurus),
        tl(m.altunizade.karKurus)
      ])
    ]
    toplamYap(satirlar[2]!)
    for (const s of satirlar) for (const c of [4, 5, 6]) s.getCell(c).numFmt = '#,##0.00'
    ws.addRow(['Altunizade maliyeti uygulamadaki hesapla, Bodrum maliyeti Bodrum dosyasından. Bilgisi eksik araçlar toplama girmez.'])
  }

  ws.getColumn(1).width = 30
  for (let c = 2; c <= r.danismanlar.length + 6; c++) ws.getColumn(c).width = 13
  if (sec.maliyet && g.maliyet) for (const c of [4, 5, 6]) ws.getColumn(c).width = Math.max(ws.getColumn(c).width ?? 13, 18)

  if (sec.grafikler && o.grafikler.length) {
    const gs = kitap.addWorksheet('Grafikler')
    kunye(gs, g, o, 'GRAFİKLER')
    let satir = 6
    for (const gr of o.grafikler) {
      const resim = Buffer.from(gr.png, 'base64')
      // PNG genişlik/yükseklik başlıktan okunur (IHDR)
      const w = resim.readUInt32BE(16) / 2
      const hgt = resim.readUInt32BE(20) / 2
      gs.getCell(satir, 1).value = gr.baslik
      gs.getCell(satir, 1).font = { bold: true, size: 13 }
      const id = kitap.addImage({ base64: gr.png, extension: 'png' })
      gs.addImage(id, { tl: { col: 0, row: satir }, ext: { width: w, height: hgt } })
      satir += Math.ceil(hgt / 20) + 3
    }
    gs.getColumn(1).width = 14
  }

  if (araclar && sec.stokListesi) {
    const st = kitap.addWorksheet('Stok Listesi', { views: [{ state: 'frozen', ySplit: 5 }] })
    kunye(st, g, o, 'STOK LİSTESİ')
    baslikSatiri(st, ['Şube', 'Kanal', 'Durum', 'Model grubu', 'Araç modeli', 'Şasi no', 'Renk', 'Yıl', 'Danışman', 'Müşteri', 'Lokasyon', 'Düşüm ayı', 'Maliyet (TL)'])
    for (const a of araclar) {
      const satir = st.addRow([
        SUBE_ADI[a.sube], KANAL_ADI[a.kanal], DURUM_ADI[a.durum], a.modelGrubu ?? '', a.modelMetni, a.sasi, a.renk ?? '',
        a.modelYili ?? '', a.danisman ?? '', a.musteriAdi ?? '', a.lokasyon ?? '', a.dusumAyi ?? '',
        a.maliyetKurus === null ? '' : a.maliyetKurus / 100
      ])
      satir.getCell(3).fill = dolgu(DURUM_DOLGU[a.durum])
      satir.getCell(13).numFmt = '#,##0.00'
    }
    ;[11, 8, 10, 24, 40, 22, 18, 7, 16, 24, 14, 10, 16].forEach((w, i) => (st.getColumn(i + 1).width = w))
    st.autoFilter = { from: 'A5', to: 'M5' }
  }
  return kitap
}

/**
 * İçe aktarılabilir boş stok şablonu. Başlıklar içe aktarmanın aradığı adlarla birebir aynıdır
 * (IS-KURALLARI §7); durum "Araç Modeli" hücresinin dolgu rengiyle verilir.
 */
export const SABLON_BASLIKLARI = [
  'Ödeme Türü', 'Tahsis', 'Animasyon', 'Ab-Portal', 'Düşüm Ayı', 'Fatura Tarihi', 'Fatura Tutarı', 'Yılı', 'Araç Modeli',
  'Şasi No', 'Araç Rengi', 'Ötv Oranı', 'Fiyat 1', 'Fiyat 2', 'Fiyat 3', 'Kredi', 'Po Tutarı', 'Tahmini Gelecek Katılım',
  'Not', 'Yapılacak Uygulama', 'İşleme Başlama Tarihi', 'Ödeme Tutarı', 'Müşteri Adı', 'Satıcı', 'Lokasyon',
  'Kampanya Katılımı', 'Ek Katılım', 'Toplam Prim'
] as const
export const SABLON_SATIR_ADEDI = 300

export function sablonSayfaAdi(donem: string): string {
  const d = donemAyristir(donem)
  if (!d) throw new Error(`Geçersiz dönem: ${donem}`)
  return `${d.yil} ${AY_ADLARI[d.ay - 1]!.toLocaleUpperCase('tr-TR')} STOK`
}

export function sablonKitabi(donem: string, danismanlar: string[]): ExcelJS.Workbook {
  const kitap = new ExcelJS.Workbook()
  const ws = kitap.addWorksheet(sablonSayfaAdi(donem), { views: [{ state: 'frozen', ySplit: 2 }] })
  baslikSatiri(ws, [...SABLON_BASLIKLARI])
  ws.addRow([])
  const sutun = (ad: (typeof SABLON_BASLIKLARI)[number]) => SABLON_BASLIKLARI.indexOf(ad) + 1
  const ilk = 3
  const son = ilk + SABLON_SATIR_ADEDI - 1
  for (let r = ilk; r <= son; r++) {
    ws.getCell(r, sutun('Ab-Portal')).dataValidation = {
      type: 'list', allowBlank: true, formulae: ['"AB,PORTAL"'], showErrorMessage: true, error: 'AB ya da PORTAL seçin.'
    }
    if (danismanlar.length) {
      ws.getCell(r, sutun('Satıcı')).dataValidation = {
        type: 'list', allowBlank: true, formulae: [`'DANIŞMAN LİSTESİ'!$A$2:$A$${danismanlar.length + 1}`]
      }
    }
    ws.getCell(r, sutun('Fatura Tarihi')).numFmt = 'dd.mm.yyyy'
    ws.getCell(r, sutun('İşleme Başlama Tarihi')).numFmt = 'dd.mm.yyyy'
  }
  const bitis = ws.getCell(son + 1, 1)
  bitis.value = 'STOK BİTİŞİ'
  bitis.font = { bold: true }
  SABLON_BASLIKLARI.forEach((ad, i) => (ws.getColumn(i + 1).width = ad === 'Araç Modeli' ? 36 : ad === 'Şasi No' ? 22 : 15))

  const dl = kitap.addWorksheet('DANIŞMAN LİSTESİ')
  baslikSatiri(dl, ['DANIŞMAN'])
  for (const ad of danismanlar) dl.addRow([ad])
  dl.getColumn(1).width = 24

  const n = kitap.addWorksheet('NASIL DOLDURULUR')
  n.getColumn(1).width = 16
  n.getColumn(2).width = 90
  n.addRow(['Stok şablonu']).getCell(1).font = { bold: true, size: 14 }
  const satirlar: [string, string][] = [
    ['1', `Araçları "${ws.name}" sayfasına 3. satırdan başlayarak girin. "STOK BİTİŞİ" satırının altı okunmaz.`],
    ['2', 'Zorunlu alanlar: Ab-Portal (AB / PORTAL), Araç Modeli, Şasi No. Satış ve opsiyonda Satıcı da girilmeli.'],
    ['3', 'Aracın durumu "Araç Modeli" hücresinin dolgu rengidir:'],
    ['Kırmızı', 'Satış (fatura)'],
    ['Sarı', 'Opsiyon'],
    ['Yeşil', 'Boşta'],
    ['4', 'Satıcı adları "DANIŞMAN LİSTESİ" sayfasındaki adlarla aynı olmalı; rapor sütunları bu listenin sırasıyla gelir.'],
    ['5', 'Tutarlar TL, tarihler gün.ay.yıl. Prim kalemleri "Kampanya Katılımı" ile "Toplam Prim" arasındadır; araya yeni prim sütunu eklenebilir.'],
    ['6', 'Dosyayı uygulamada Excel Aktarım ekranından yükleyin; önce önizleme gösterilir, atlanan satırlar nedeniyle listelenir.']
  ]
  for (const [a, b] of satirlar) {
    const r = n.addRow([a, b])
    r.getCell(2).alignment = { wrapText: true }
    if (a === 'Kırmızı') r.getCell(1).fill = dolgu(DURUM_DOLGU.SATIS)
    if (a === 'Sarı') r.getCell(1).fill = dolgu(DURUM_DOLGU.OPSIYON)
    if (a === 'Yeşil') r.getCell(1).fill = dolgu(DURUM_DOLGU.BOSTA)
  }
  return kitap
}
