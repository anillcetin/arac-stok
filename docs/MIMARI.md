# Mimari

## Teknoloji
| Katman | Seçim | Neden |
|---|---|---|
| Masaüstü kabuğu | Electron (electron-vite ile) | Tek dil (TypeScript), olgun ekosistem, ücretsiz PDF (printToPDF) |
| Arayüz | React 19 + TypeScript + Vite | Bileşen tabanlı, hızlı geliştirme |
| Stil / bileşen | Tailwind CSS 4 + kendi bileşenlerimiz (`bilesenler/ui.tsx`); gerekirse Radix | Hafif, açık/koyu tema CSS değişkenleriyle |
| Grafik | Apache ECharts | Halka, çubuk, ısı haritası; PDF'e net basılır |
| Tablo | TanStack Table | Sıralama, filtre, sanal kaydırma |
| Veri durumu | React state + context; liste ekranlarında gerekirse TanStack Query | Gereksiz bağımlılık yok |
| Veritabanı | SQLite — Electron'un içindeki Node 24'ün yerleşik `node:sqlite` modülü, WAL modu | Tek dosya, sunucusuz, hızlı, ücretsiz; derleme gerektiren modül yok |
| Doğrulama | Zod | IPC sınırında ve Excel içe aktarımda şema kontrolü |
| Excel | ExcelJS + officecrypto-tool | .xlsx/.xlsm okuma (şifreli dosya, hücre renkleri dahil) ve yazma; okuma ayrı iş parçacığında |
| PDF | Electron `webContents.printToPDF` | Rapor ekranı HTML şablonundan birebir PDF |
| Şifre | `@node-rs/argon2` (hazır derlenmiş, npm'den gelir) | Yerel kullanıcı şifresi hash'i |
| Test | Vitest (Node 24) | Birim ve altın testler |
| Paket | electron-builder (NSIS) | Windows kurulum dosyası |

## Süreçler ve güvenlik
- **main**: veritabanı, dosya sistemi, Excel, PDF, yedekleme. İş kuralları burada çalışır.
- **preload**: `contextBridge` ile tipli, dar bir API açar. `nodeIntegration: false`, `contextIsolation: true`, `sandbox: true`.
- **renderer**: yalnızca arayüz. Doğrudan dosya/DB erişimi yok.
- IPC sözleşmesi tek dosyada tanımlı (`src/shared/ipc.ts`), her mesaj Zod ile doğrulanır.

## Klasör yapısı
```
src/
  shared/           ortak tipler, IPC sözleşmesi, sabitler (model grupları, durumlar)
  domain/           saf iş kuralları (DB/Electron bağımsız, %100 test edilir)
    model-grubu.ts  durum.ts  rapor/aylik.ts  rapor/danisman.ts  otv.ts ...
  main/
    db/             bağlantı, migration'lar, repository'ler
    services/       excel-import, excel-export, bodrum-okuyucu, pdf, yedekleme, auth, gorsel
    ipc/            handler'lar (domain + db çağırır)
    index.ts
  preload/index.ts
  renderer/
    app/            yönlendirme, tema, layout
    features/       genel-bakis, arac-stoku, raporlar, excel-aktarim, bodrum, gorseller, tanimlar, giris
    components/     ortak UI (shadcn tabanlı), grafik sarmalayıcıları
tests/
  domain/           birim testler
  golden/           Aralık 2026 Excel'i → rapor birebir karşılaştırma
  fixtures/         anonimleştirilmiş örnek veriler
docs/
```

## Oturum ve güvenlik ayrıntıları
- Tek örnek kilidi: uygulama ikinci kez açılırsa mevcut pencere öne gelir (aynı veritabanına iki yazan olmaz).
- Şifreler argon2id ile hash'lenir; 5 hatalı denemeden sonra 30 sn bekleme. Kullanıcı adında I/İ/ı/i ve büyük/küçük harf farkı yok.
- IPC: yalnızca uygulamanın kendi sayfasından gelen çağrı kabul edilir; oturum gerektiren kanallar oturumsuz reddedilir; beklenmeyen hata ayrıntısı arayüze gönderilmez, log'a yazılır.
- Yedek: `VACUUM INTO` ile tutarlı kopya, açılış ve kapanışta otomatik, son 30 saklanır.
- Veri klasörü yeri `%APPDATA%/Altunizade Stok/yapilandirma.json` içinde tutulur.

## Veri klasörü
Uygulama verisi tek bir klasörde durur (varsayılan `Belgeler\Nissan Stok Verileri`, ayarlardan değiştirilebilir):
```
stok.db            SQLite veritabanı
yedekler/          her açılışta ve kapanışta otomatik yedek (son 30 tutulur)
gorseller/         model + paket + renk anahtarlı araç görselleri
ciktilar/          PDF ve Excel çıktıları
loglar/            uygulama ve işlem kayıtları
```

## Veri modeli (ilk taslak)
- `arac` — şasi (benzersiz), şube, kanal (AB/PORTAL), model metni, model grubu, paket, renk, yıl, durum, danışman, müşteri ve mali alanlar (IS-KURALLARI'na göre)
- `durum_gecmisi` — araç, eski/yeni durum, tarih, kullanıcı, kaynak (elle / Excel / Bodrum)
- `donem_ozet` — ay kapanışında dondurulan rapor anlık görüntüsü (ay sonu / yıl sonu raporları ve "önceki çalıştırmaya göre değişim" renkleri için)
- `danisman`, `model_grubu`, `model_eslestirme` — tanım tabloları (koddan değil tablodan yönetilir)
- `gorsel` — model grubu + paket + renk → dosya
- `kullanici`, `islem_kaydi`, `ayar`

## Performans hedefleri
- Açılış < 2 sn, ekran geçişi < 100 ms, rapor hesaplama < 200 ms (birkaç bin araç için)
- Ağır işler (Excel okuma, PDF) main süreçte, arayüzü kilitlemeden; ilerleme göstergesiyle.
