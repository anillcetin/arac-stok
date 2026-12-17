# Nissan Stok — Proje Notları

Altunizade ve Bodrum şubelerinin araç stok/satış takibini yapan Windows masaüstü uygulaması.
`1-ALTUNİZADE_STOK.xlsm` dosyasını ve içindeki aylık rapor makrolarını birebir karşılar ve geliştirir.

## Oturum başında
1. `docs/ILERLEME.md` oku: nerede kaldığımız ve sıradaki iş orada.
2. Gerekiyorsa ilgili dokümana bak, kodu baştan tarama:
   - `docs/IS-KURALLARI.md`: Excel'den çıkarılan tüm kurallar (tek doğruluk kaynağı)
   - `docs/MIMARI.md`: teknoloji, klasör yapısı, katmanlar
   - `docs/TASARIM.md`: arayüz dili, renkler, ekranlar
   - `docs/KARARLAR.md`: alınan kararlar ve gerekçeleri
3. İş bitince `docs/ILERLEME.md` güncellenir; yeni karar varsa `docs/KARARLAR.md`'ye eklenir.

## Kurallar
- Arayüz dili Türkçe. Kod (değişken, fonksiyon) İngilizce, iş terimleri gerektiğinde Türkçe kalabilir (ör. `durum`, `opsiyon`).
- Git commit mesajları İngilizce; commit'lere asistan/araç künyesi eklenmez.
- Kod yorumlarında ve dokümanlarda kişi adı geçmez; sistem/ekip adı kullanılır (ör. "Bodrum şubesi dosyası").
- Sıfır hata ilkesi: iş kuralı değişikliği önce `IS-KURALLARI.md`'ye yazılır, sonra test, sonra kod.
- Her iş kuralı için birim testi zorunlu. Altın test (Aralık 2026 Excel raporu ile birebir eşitlik) her değişiklikte geçmeli.
- Veri yalnızca yerel klasörde tutulur; dış servis, bulut, ücretli bileşen yok.

## Komutlar
- `npm install` — bağımlılıklar; `postinstall` Electron programını indirir (`install-electron`). Derleme gerektiren modül yok
- `npm run dev` — geliştirme modunda uygulama
- `npm test` — testler (Vitest, Node 24)
- Altın test (gerçek Excel ile): `set STOK_XLSM=C:\...\1-ALTUNİZADE_STOK.xlsm`, `set STOK_SIFRE=...`, Bodrum için `set STOK_BODRUM=C:\...\2-YENİ BODRUM STOK.xlsm` sonra `npm test`. Dosya ve şifre repoya konmaz
- `npm run typecheck`
- `npm run build:win` — Windows kurulum dosyası (`../AltunizadeStok-kurulum/Altunizade-Stok-Kurulum-<sürüm>.exe`, proje klasörünün dışında; içeride EBUSY kilidi oluyordu); simge `build/icon.ico` (kaynak `build/icon.svg`)
- Şifre sıfırlama: `npm run sifirlama:anahtar` (bir kere; gizli anahtar `%USERPROFILE%\.altunizade-stok\` içinde, repoya gitmez, yedeklenmeli; açık anahtar `src/main/sifirlamaAnahtari.ts`e yazılır, sonra kurulum yeniden alınır). Kullanıcı talep kodu iletince: `npm run sifirlama:kod -- ABCDE-FGHJK`

## Teknoloji (özet)
Electron 45 + React 19 + TypeScript + Vite (electron-vite 6), SQLite (yerleşik `node:sqlite`), Tailwind 4, Zod, argon2, Vitest. ExcelJS + officecrypto-tool (Excel okuma). Sonraki fazlarda: ECharts (grafik), PDF. Ayrıntı: `docs/MIMARI.md`.

## Kod düzeni (özet)
- `src/shared/kanallar.ts` + `ipc.ts`: IPC sözleşmesi (yeni kanal: kanallar → şema/çıktı tipi → main işleyici)
- `src/main/ipc/dagitici.ts`: her çağrı burada doğrulanır (oturum, Zod, hata gizleme)
- `src/main/db/migrations.ts`: şema yalnızca yeni migration ekleyerek değişir
- `src/domain/*`: saf iş kuralları (model grubu, Altunizade ve Bodrum sayfa ayrıştırma, rapor hesabı)
- `src/main/services/*`: Electron'dan bağımsız, test edilebilir servisler (arac, excelAktarim, bodrum, gorsel, auth, yedek)
- `src/main/excel/*`: Excel okuyucu + iş parçacığı
- `src/renderer/src`: `kabuk/` (menü), `ekranlar/`, `bilesenler/`, `tema.tsx`, `api.ts`

## Tasarım taslağı
https://claude.ai/artifact/KEk2mwsqjgoNDfQZHzFpJK — "Hibrit (seçilen)" sayfası esas alınır.
