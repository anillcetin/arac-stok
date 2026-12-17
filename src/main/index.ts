import { app, BrowserWindow, dialog, ipcMain, nativeImage, shell, type IpcMainInvokeEvent } from 'electron'
import { basename, join, resolve, sep } from 'node:path'
import { copyFileSync, cpSync, existsSync, rmSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { Worker } from 'node:worker_threads'
import isciYolu from './excel/isci?modulePath'
import { is } from '@electron-toolkit/utils'
import { KANALLAR } from '@shared/ipc'
import { GELISTIREN, IS_KURALLARI, UYGULAMA_ADI, UYGULAMA_KIMLIGI } from '@shared/sabitler'
import { veritabaniAc, type Db } from './db/baglanti'
import { enYuksekSurum, migrate } from './db/migrations'
import { cagriIsle, type Isleyiciler } from './ipc/dagitici'
import { log, logKlasoru } from './log'
import { AuthServisi } from './services/auth'
import { ayarKaydet, maliyetAyarlari, maliyetAyarlariKaydet, panelAyarlari, panelAyarlariKaydet, raporSecenekleri, temaGetir, uygulamaAyarlari, uygulamaAyarlariKaydet } from './services/ayar'
import { islemKaydet } from './services/islemKaydi'
import { eskiYedekleriTemizle, yedekAdiGecerli, yedekAl, yedekDenetle, yedekleriListele } from './services/yedek'
import { aracDetayi, aracListesi, danismanListesi, panelOzeti, durumDegistir, genelOzet, tanimlariHazirla } from './services/arac'
import { ExcelAktarimServisi } from './services/excelAktarim'
import { BodrumServisi } from './services/bodrum'
import { aracFormu, aracKaydet, stogaGeriAl, stoktanCikar, topluGuncelle } from './services/aracKayit'
import { ayiKapat, aySonlari, aySonuGeriAl, raporGorunumu, yerelGun, yilOzeti } from './services/raporKaydi'
import { danismanKaydet, danismanTanimlari, kuralOnizle, kurallariKaydet, modelGrubuKaydet, modelGrubuTanimlari, modelKurallari, primKalemiAdDegistir, primKalemiTanimlari, raporListesiKaydet } from './services/tanim'
import { raporKitabi, sablonKitabi } from './services/excelYaz'
import { modelGorselleri, modelGorseliKaydet, modelGorseliSil } from './services/gorsel'
import { KullaniciHatasi } from './hatalar'
import type { DosyaTuru, OkumaSonucu } from './excel/okuyucu'
import { veriKlasoruAyarla, yollariHazirla, type Yollar } from './yollar'

let anaPencere: BrowserWindow | null = null
let db: Db | null = null
let yollar: Yollar | null = null

// Aynı veritabanına iki uygulama birden yazmasın.
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (anaPencere) {
      if (anaPencere.isMinimized()) anaPencere.restore()
      anaPencere.focus()
    }
  })
  app.whenReady().then(basla).catch((e) => {
    log('hata', 'Uygulama başlatılamadı', e)
    dialog.showErrorBox(UYGULAMA_ADI, `Uygulama başlatılamadı:\n${e instanceof Error ? e.message : String(e)}`)
    app.quit()
  })
}

function otomatikYedek(neden: string): void {
  if (!db || !yollar) return
  try {
    yedekAl(db, yollar.yedekler)
    eskiYedekleriTemizle(yollar.yedekler, uygulamaAyarlari(db).yedekSaklama)
  } catch (e) {
    log('hata', `Otomatik yedek alınamadı (${neden})`, e)
  }
}

async function basla(): Promise<void> {
  // Görev çubuğunda simge ve gruplama kurulu uygulamayla aynı olsun
  if (process.platform === 'win32') app.setAppUserModelId(UYGULAMA_KIMLIGI)
  yollar = yollariHazirla()
  logKlasoru(yollar.loglar)
  log('bilgi', `Başlatılıyor, sürüm ${app.getVersion()}, veri: ${yollar.veriKlasoru}`)

  db = veritabaniAc(yollar.veritabani)
  migrate(db)
  tanimlariHazirla(db)
  otomatikYedek('açılış')

  const auth = new AuthServisi(db)
  const excel = new ExcelAktarimServisi(db, excelIsciyleOku)
  const bodrum = new BodrumServisi(db, excelIsciyleOku)
  const veritabani = db
  const y = yollar

  const isleyiciler: Isleyiciler = {
    'uygulama:bilgi': () => ({
      ad: UYGULAMA_ADI,
      surum: app.getVersion(),
      gelistiren: GELISTIREN,
      isKurallari: IS_KURALLARI,
      veriKlasoru: y.veriKlasoru
    }),
    'auth:durum': () => auth.durum(),
    'auth:kurulum': (g) => auth.kurulum(g.kullaniciAdi, g.sifre),
    'auth:giris': (g) => auth.giris(g.kullaniciAdi, g.sifre),
    'auth:cikis': () => auth.cikis(),
    'auth:sifreDegistir': (g) => auth.sifreDegistir(g.eskiSifre, g.yeniSifre),
    'auth:sifirlamaTalebi': () => auth.sifirlamaTalebi(),
    'auth:sifirla': (g) => auth.sifirla(g.sifirlamaKodu, g.yeniSifre),
    'ayar:temaGetir': () => temaGetir(veritabani),
    'ayar:temaKaydet': (tema) => {
      ayarKaydet(veritabani, 'tema', tema)
      return true
    },
    'yedek:al': () => {
      const yedek = yedekAl(veritabani, y.yedekler)
      eskiYedekleriTemizle(y.yedekler, uygulamaAyarlari(veritabani).yedekSaklama)
      islemKaydet(veritabani, auth.aktifKullaniciId(), 'yedek.alindi', { dosya: yedek.dosya })
      return yedek
    },
    'yedek:liste': () => yedekleriListele(y.yedekler),
    'excel:dosyaSec': async () => {
      // Yalnızca geliştirme ortamında: uçtan uca testler dosya penceresini atlayabilsin
      const testDosyasi = is.dev ? process.env['STOK_TEST_DOSYA'] : undefined
      if (testDosyasi) return excel.dosyaKaydet(testDosyasi)
      const secim = await dialog.showOpenDialog(anaPencere!, {
        title: 'Stok Excel dosyasını seçin',
        filters: [{ name: 'Excel', extensions: ['xlsx', 'xlsm'] }],
        properties: ['openFile']
      })
      const yol = secim.filePaths[0]
      return secim.canceled || !yol ? null : excel.dosyaKaydet(yol)
    },
    'excel:onizle': (g) => excel.onizle(g.dosyaId, g.sifre, g.sayfa),
    'excel:aktar': (g) => excel.aktar(g.onizlemeId, auth.aktifKullaniciId(), g.danismanListesiGuncelle),
    'arac:liste': (g) => aracListesi(veritabani, g?.stokDisi ?? false),
    'arac:form': (g) => aracFormu(veritabani, g.id),
    'arac:kaydet': (g) => aracKaydet(veritabani, g.id, g.veri, auth.aktifKullaniciId()),
    'arac:stoktanCikar': (g) => stoktanCikar(veritabani, g.id, g.neden, g.tarih, g.not, auth.aktifKullaniciId()),
    'arac:stogaGeriAl': (g) => stogaGeriAl(veritabani, g.id, auth.aktifKullaniciId()),
    'arac:toplu': (g) => {
      const { idler, ...degisim } = g
      return topluGuncelle(veritabani, idler, degisim, auth.aktifKullaniciId())
    },
    'arac:detay': (g) => aracDetayi(veritabani, g.id),
    'arac:durumDegistir': (g) => durumDegistir(veritabani, g.id, g.durum, g.danismanId, auth.aktifKullaniciId()),
    'danisman:liste': () => danismanListesi(veritabani),
    'ozet:genel': () => genelOzet(veritabani),
    'rapor:gorunum': (g) => raporGorunumu(veritabani, g.donem, g.karsilastir),
    'rapor:ayiKapat': (g) => ayiKapat(veritabani, g.donem, auth.aktifKullaniciId()),
    'rapor:yil': (g) => yilOzeti(veritabani, g.yil),
    'rapor:pdf': async (g) => {
      const yol = await kayitYeriSor(`${g.dosyaAdi}.pdf`, 'PDF', 'pdf')
      if (!yol) return null
      // Sayfa kenar boşluğu pencere zemin rengiyle boyanır; koyu temada da beyaz çıksın
      const pencere = anaPencere!
      const zemin = pencere.getBackgroundColor()
      pencere.setBackgroundColor('#FFFFFF')
      let pdf: Buffer
      try {
        pdf = await pencere.webContents.printToPDF({
          landscape: true,
          printBackground: true,
          pageSize: 'A4',
          margins: { top: 0.4, bottom: 0.55, left: 0.4, right: 0.4 },
          // Her sayfada alt bilgi: firma ve sayfa numarası
          displayHeaderFooter: true,
          headerTemplate: '<span></span>',
          footerTemplate: `<div style="font-size:8px;font-family:Segoe UI,sans-serif;color:#5b6576;width:100%;padding:0 0.4in;display:flex;justify-content:space-between"><span>${htmlKacis(uygulamaAyarlari(veritabani).firmaAdi)} · Altunizade / Bodrum stok raporu</span><span>Sayfa <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`
        })
      } finally {
        pencere.setBackgroundColor(zemin)
      }
      await writeFile(yol, pdf)
      islemKaydet(veritabani, auth.aktifKullaniciId(), 'rapor.pdf', { dosya: basename(yol) })
      return { ad: basename(yol) }
    },
    'rapor:excel': async (g) => {
      const gorunum = raporGorunumu(veritabani, g.donem, g.karsilastir)
      const ad = `Aylık Rapor ${g.donem === 'guncel' ? gorunum.buAy : g.donem}.xlsx`
      const yol = await kayitYeriSor(ad, 'Excel', 'xlsx')
      if (!yol) return null
      // Stok listesi yalnızca güncel raporda eklenir (kapanmış ayın araç listesi saklanmaz)
      const kitap = raporKitabi(gorunum, g.donem === 'guncel' ? aracListesi(veritabani) : null, {
        secenekler: g.secenekler,
        grafikler: g.grafikler,
        firma: uygulamaAyarlari(veritabani).firmaAdi,
        kullanici: auth.durum().oturum?.kullaniciAdi ?? ''
      })
      await kitap.xlsx.writeFile(yol)
      islemKaydet(veritabani, auth.aktifKullaniciId(), 'rapor.excel', { dosya: basename(yol) })
      return { ad: basename(yol) }
    },
    'rapor:aySonlari': () => aySonlari(veritabani),
    'rapor:aySonuGeriAl': (g) => aySonuGeriAl(veritabani, g.donem, auth.aktifKullaniciId()),
    'tanim:danismanlar': () => danismanTanimlari(veritabani),
    'tanim:danismanKaydet': (g) => danismanKaydet(veritabani, g, auth.aktifKullaniciId()),
    'tanim:raporListesi': (g) => raporListesiKaydet(veritabani, g.idler, auth.aktifKullaniciId()),
    'tanim:modeller': () => ({ gruplar: modelGrubuTanimlari(veritabani), kurallar: modelKurallari(veritabani) }),
    'tanim:modelGrubuKaydet': (g) => modelGrubuKaydet(veritabani, g, auth.aktifKullaniciId()),
    'tanim:kuralOnizle': (g) => kuralOnizle(veritabani, g.kurallar),
    'tanim:kurallarKaydet': (g) => kurallariKaydet(veritabani, g.kurallar, g.uygula, auth.aktifKullaniciId()),
    'tanim:primler': () => primKalemiTanimlari(veritabani),
    'tanim:primAdDegistir': (g) => primKalemiAdDegistir(veritabani, g.id, g.ad, auth.aktifKullaniciId()),
    'ayar:uygulama': () => uygulamaAyarlari(veritabani),
    'ayar:uygulamaKaydet': (g) => {
      const a = uygulamaAyarlariKaydet(veritabani, g)
      islemKaydet(veritabani, auth.aktifKullaniciId(), 'ayar.uygulama', { ...a })
      return a
    },
    'ayar:maliyet': () => maliyetAyarlari(veritabani),
    'ayar:maliyetKaydet': (g) => {
      const a = maliyetAyarlariKaydet(veritabani, g)
      islemKaydet(veritabani, auth.aktifKullaniciId(), 'ayar.maliyet', { ...a })
      return a
    },
    'ayar:panel': () => panelAyarlari(veritabani),
    'ayar:panelKaydet': (g) => {
      const a = panelAyarlariKaydet(veritabani, g)
      islemKaydet(veritabani, auth.aktifKullaniciId(), 'ayar.panel', { ...a })
      return a
    },
    'ozet:panel': () => panelOzeti(veritabani),
    'ayar:raporSecenekleri': () => raporSecenekleri(veritabani),
    'ayar:raporSecenekleriKaydet': (g) => {
      ayarKaydet(veritabani, 'rapor.secenekler', JSON.stringify(g))
      return raporSecenekleri(veritabani)
    },
    'yedek:geriYukle': (g) => {
      if (!yedekAdiGecerli(g.dosya)) throw new KullaniciHatasi('Geçersiz yedek.')
      const kaynak = join(y.yedekler, g.dosya)
      if (!existsSync(kaynak)) throw new KullaniciHatasi('Yedek bulunamadı.')
      const sorun = yedekDenetle(kaynak, enYuksekSurum())
      if (sorun) throw new KullaniciHatasi(sorun)
      // Geri dönülebilsin diye önce şimdiki hal yedeklenir
      yedekAl(veritabani, y.yedekler)
      islemKaydet(veritabani, auth.aktifKullaniciId(), 'yedek.geriYuklendi', { dosya: g.dosya })
      veritabani.close()
      db = null
      for (const ek of ['-wal', '-shm']) rmSync(`${y.veritabani}${ek}`, { force: true })
      copyFileSync(kaynak, y.veritabani)
      log('bilgi', `Yedekten geri yüklendi: ${g.dosya}`)
      setTimeout(() => {
        app.relaunch()
        app.exit(0)
      }, 300)
      return true
    },
    'veri:klasorTasi': async () => {
      const secim = await dialog.showOpenDialog(anaPencere!, {
        title: 'Yeni veri klasörünü seçin',
        properties: ['openDirectory', 'createDirectory']
      })
      const hedef = secim.filePaths[0]
      if (secim.canceled || !hedef) return null
      const kaynakKok = resolve(y.veriKlasoru)
      const hedefKok = resolve(hedef)
      if (hedefKok === kaynakKok || hedefKok.startsWith(kaynakKok + sep)) throw new KullaniciHatasi('Yeni klasör şimdiki veri klasörünün içinde olamaz.')
      if (existsSync(join(hedefKok, 'stok.db'))) throw new KullaniciHatasi('Seçilen klasörde zaten bir veritabanı (stok.db) var.')
      // Tutarlı kopya: veritabanı VACUUM INTO, görseller ve yedekler kopyalanır; eski klasöre dokunulmaz
      veritabani.prepare('VACUUM INTO ?').run(join(hedefKok, 'stok.db'))
      for (const alt of ['gorseller', 'yedekler']) {
        if (existsSync(join(kaynakKok, alt))) cpSync(join(kaynakKok, alt), join(hedefKok, alt), { recursive: true })
      }
      veriKlasoruAyarla(hedefKok)
      islemKaydet(veritabani, auth.aktifKullaniciId(), 'veri.klasorTasindi', { eski: kaynakKok, yeni: hedefKok })
      log('bilgi', `Veri klasörü taşındı: ${kaynakKok} → ${hedefKok}`)
      setTimeout(() => {
        app.relaunch()
        app.exit(0)
      }, 300)
      return { klasor: hedefKok }
    },
    'auth:kullaniciAdiDegistir': (g) => auth.kullaniciAdiDegistir(g.kullaniciAdi, g.sifre),
    'excel:sablon': async () => {
      const buAy = yerelGun().slice(0, 7)
      const yol = await kayitYeriSor(`Stok Şablonu ${buAy}.xlsx`, 'Excel', 'xlsx')
      if (!yol) return null
      const danismanlar = danismanListesi(veritabani)
        .filter((d) => d.raporSirasi !== null)
        .map((d) => d.ad)
      await sablonKitabi(buAy, danismanlar).xlsx.writeFile(yol)
      return { ad: basename(yol) }
    },
    'gorsel:liste': () => modelGorselleri(veritabani, y.gorseller),
    'gorsel:yukle': async (g) => {
      const secim = await dialog.showOpenDialog(anaPencere!, {
        title: 'Model görseli seçin',
        filters: [{ name: 'Görsel', extensions: ['jpg', 'jpeg', 'png', 'webp'] }],
        properties: ['openFile']
      })
      const yol = secim.filePaths[0]
      if (!secim.canceled && yol) {
        modelGorseliKaydet(veritabani, y.gorseller, g.sira, yol, gorseliHazirla, g.renk)
        islemKaydet(veritabani, auth.aktifKullaniciId(), 'gorsel.yuklendi', { sira: g.sira, renk: g.renk ?? null })
      }
      return modelGorselleri(veritabani, y.gorseller)
    },
    'gorsel:sil': (g) => {
      modelGorseliSil(veritabani, y.gorseller, g.sira, g.renk)
      return modelGorselleri(veritabani, y.gorseller)
    },
    'bodrum:durum': () => bodrum.durum(),
    'bodrum:dosyaSec': async () => {
      const testDosyasi = is.dev ? process.env['STOK_TEST_BODRUM'] : undefined
      if (testDosyasi) return bodrum.dosyaAyarla(testDosyasi)
      const secim = await dialog.showOpenDialog(anaPencere!, {
        title: 'Bodrum stok dosyasını seçin',
        filters: [{ name: 'Excel', extensions: ['xlsx', 'xlsm'] }],
        properties: ['openFile']
      })
      const yol = secim.filePaths[0]
      if (secim.canceled || !yol) return bodrum.durum()
      islemKaydet(veritabani, auth.aktifKullaniciId(), 'bodrum.dosyaSecildi', { dosya: yol })
      return bodrum.dosyaAyarla(yol)
    },
    'bodrum:onizle': (g) => bodrum.onizle(g.sifre, g.sayfa),
    'bodrum:uygula': (g) =>
      bodrum.uygula(g.onizlemeId, auth.aktifKullaniciId(), () => {
        yedekAl(veritabani, y.yedekler)
        eskiYedekleriTemizle(y.yedekler, uygulamaAyarlari(veritabani).yedekSaklama)
      })
  }

  for (const kanal of KANALLAR) {
    ipcMain.handle(kanal, (olay, girdi) => {
      if (!guvenliKaynak(olay)) return { ok: false, hata: 'İzinsiz kaynak.' }
      return cagriIsle(kanal, girdi, isleyiciler, () => auth.aktifKullaniciId() !== null)
    })
  }

  pencereAc(temaGetir(db) === 'koyu' ? '#121722' : '#F3F5F8')
}

function htmlKacis(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

/** Kaydetme penceresi; vazgeçilirse null. Varsayılan klasör Belgeler. */
async function kayitYeriSor(varsayilanAd: string, tur: string, uzanti: string): Promise<string | null> {
  // Yalnızca geliştirme ortamında: uçtan uca testler kaydetme penceresini atlayabilsin
  const testKlasoru = is.dev ? process.env['STOK_TEST_KAYIT_KLASORU'] : undefined
  if (testKlasoru) return join(testKlasoru, varsayilanAd)
  const secim = await dialog.showSaveDialog(anaPencere!, {
    title: `${tur} olarak kaydet`,
    defaultPath: join(app.getPath('documents'), varsayilanAd),
    filters: [{ name: tur, extensions: [uzanti] }]
  })
  return secim.canceled || !secim.filePath ? null : secim.filePath
}

/** Yüklenen görseli en fazla 960 px genişliğe indirip JPEG'e çevirir (veri klasörü şişmesin). */
function gorseliHazirla(yol: string): Buffer {
  const gorsel = nativeImage.createFromPath(yol)
  if (gorsel.isEmpty()) throw new KullaniciHatasi('Görsel okunamadı. JPG, PNG ya da WEBP dosyası seçin.')
  const { width } = gorsel.getSize()
  return (width > 960 ? gorsel.resize({ width: 960, quality: 'best' }) : gorsel).toJPEG(85)
}

/** Büyük Excel dosyaları arayüzü dondurmasın diye ayrı iş parçacığında okunur. */
function excelIsciyleOku(yol: string, sifre?: string, sayfa?: string, tur?: DosyaTuru): Promise<OkumaSonucu> {
  return new Promise((coz, reddet) => {
    const isci = new Worker(isciYolu, { workerData: { yol, sifre, sayfa, tur } })
    isci.once('message', (m: OkumaSonucu) => {
      coz(m)
      void isci.terminate()
    })
    isci.once('error', reddet)
  })
}

/** Yalnızca uygulamanın kendi sayfasından gelen çağrılar kabul edilir. */
function guvenliKaynak(olay: IpcMainInvokeEvent): boolean {
  const url = olay.senderFrame?.url ?? ''
  if (url.startsWith('file://')) return true
  const gelistirme = process.env['ELECTRON_RENDERER_URL']
  return is.dev && !!gelistirme && url.startsWith(gelistirme)
}

function pencereAc(arkaPlan: string): void {
  anaPencere = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    show: false,
    backgroundColor: arkaPlan,
    title: UYGULAMA_ADI,
    // Kurulu sürümde pencere simgesi .exe'den gelir; geliştirmede build/icon.png kullanılır
    ...(is.dev ? { icon: join(app.getAppPath(), 'build', 'icon.png') } : {}),
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    }
  })

  anaPencere.once('ready-to-show', () => {
    anaPencere?.maximize()
    anaPencere?.show()
  })

  // Uygulama dışına gezinme ve yeni pencere açma kapalı; dış bağlantılar tarayıcıda açılır.
  anaPencere.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url)
    return { action: 'deny' }
  })
  anaPencere.webContents.on('will-navigate', (olay, url) => {
    const gelistirme = process.env['ELECTRON_RENDERER_URL']
    if (!(is.dev && gelistirme && url.startsWith(gelistirme))) olay.preventDefault()
  })

  const gelistirme = process.env['ELECTRON_RENDERER_URL']
  if (is.dev && gelistirme) {
    void anaPencere.loadURL(gelistirme)
  } else {
    void anaPencere.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.on('window-all-closed', () => {
  app.quit()
})

app.on('before-quit', () => {
  if (!db) return
  otomatikYedek('kapanış')
  try {
    db.close()
  } catch (e) {
    log('hata', 'Veritabanı kapatılamadı', e)
  }
  db = null
  log('bilgi', 'Kapatıldı')
})
