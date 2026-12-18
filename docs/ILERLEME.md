# İlerleme

## Fazlar
| Faz | İçerik | Durum |
|---|---|---|
| 0 | Excel/VBA analizi, tasarım taslağı, mimari kararı | ✅ Tamam (16.12.2026) |
| 1 | Stok sayfası formüllerinin tamamı → `IS-KURALLARI.md` Bölüm 7–10, onay | ⏳ Çıkarıldı, Bölüm 10 soruları cevap bekliyor |
| 2 | İskelet: electron-vite, SQLite + migration, giriş, tema, yedekleme, veri klasörü | ✅ Kod hazır (16.12.2026); Windows'ta ilk çalıştırma bekleniyor |
| 3 | Araç stoku (liste/kart/detay, durum değiştirme, geçmiş) + Excel şablonu ve içe aktarma | ✅ İçe aktarma, stok ekranı, genel bakış hazır (16.12.2026). Excel şablonu indirme Faz 4'te dışa aktarmayla birlikte |
| 4 | Raporlar + altın test (Aralık 2026 birebir) + PDF/Excel çıktı | ✅ Hazır (16.12.2026) |
| 5 | Bodrum okuma modülü | ✅ Hazır (16.12.2026) |
| 6 | Görseller, uygulama simgesi, kurulum ayarları | ✅ Model grubu görseli, simge, kurulum ayarları hazır; renk/paket görseli Faz 8'de |
| 7 | Tanımlar ve Ayarlar ekranı (A) + rapor çıktıları (C) | ✅ Hazır (16.12.2026); A2'de grup sırası/pasif ve A5–A6 sonraya |
| 8 | Araç ekleme / düzenleme / stoktan çıkarma ("Düzenlenebilir alanlar" B) + renk/paket görseli | ✅ Hazır (16.12.2026) |
| 9 | Maliyet, ÖTV, kâr hesabı (§16) ve aylık stok yönetim paneli (§9) | ✅ Hazır (17.12.2026); Excel'den otomatik doldurma sorulara bağlı |
| 10 | Teslim: kurulum dosyasını Windows'ta deneme, veri klasörünü OneDrive dışına taşıma, son kontrol, GitHub | Sürüyor: .gitignore (müşteri verisi, .env, .ui5-tools anahtarı, img/ hariç) ve testlerdeki gerçek şasi/müşteri adı anonimleştirildi (17.12.2026); kurulum dosyası Windows'ta oluşturuldu (çıktı proje dışında, EBUSY yüzünden); kurup deneme ve veri klasörü taşıma kullanıcıda; "Şifremi unuttum" (geliştirici sıfırlama kodu) eklendi, 5 test; son kullanıcı için "Kullanım ve Kurallar" dokümanı hazırlandı (Claude Docs). 18.12.2026: açık soruların cevaplarıyla maliyet kuralları kesinleşti (katılım = kalemler + PO, araç bazında oranlar, MTV/müşavirlik zorunlu, asgari ÖTV yok), Bodrum araç maliyeti, rapor maliyet özeti; 98 test (altın testler dahil). Kalan: yeni kurulum, ilk ay paralel kullanım |

## Son durum
- Excel ve VBA analizi yapıldı, rapor kuralları `IS-KURALLARI.md` Bölüm 1–6'ya yazıldı.
- Tasarım: "Hibrit (seçilen)" sayfası onaylandı (açık tema varsayılan, koyu tema seçimli).
- Stok sayfası yapısı, girdi alanları, araç başı hesaplar ve paneller çıkarıldı (Bölüm 7–9). Excel'deki formül sapmaları Bölüm 10'da soru olarak listelendi.

## Faz 2 çıktısı
- İlk kurulum (kullanıcı oluşturma) ve giriş ekranı, açık/koyu tema (kalıcı), menü kabuğu, Tanımlar ve Ayarlar'da yedek listesi / elle yedek / şifre değiştirme.
- 15 birim testi geçiyor (migration, ayar, giriş ve kilitlenme, yedek, IPC dağıtıcı); Node 22 ve Electron 45 çalışma ortamında. Tip kontrolü ve paketleme temiz.
- Gerçek Electron 45 ile açılıp ilk kurulum, giriş, tema ve yedek akışı uçtan uca denendi.
- İlk Windows kurulumunda better-sqlite3 derleme hatası alındı → yerleşik SQLite'a geçildi (Karar 12).
- Diğer menü ekranları yer tutucu; hangi fazda geleceği yazıyor.
- Veri klasörünü arayüzden değiştirme Faz 6'ya bırakıldı (şimdilik `yapilandirma.json`).

## Faz 3 çıktısı
- Veri modeli (migration 2): araç, danışman, model grubu + eşleştirme kuralları (tablodan), prim kalemleri, durum geçmişi.
- Excel içe aktarma: şifreli .xlsm dahil; ayrı iş parçacığında okunur (Aralık dosyası ~7 sn). Sütunlar başlık adından bulunur, renk → durum, model grubu, atlanan kayıtlar nedenleriyle. Önce önizleme, onayla tek işlemde aktarım; şasiye göre ekle/güncelle, durum değiştiyse geçmişe yazılır; dosyada olmayan araçlara dokunulmaz.
- Araç Stoku: liste ve kart görünümü, arama, şube/durum/kanal filtreleri, detay paneli (durum ve danışman değiştirme, prim kalemleri, durum geçmişi).
- Genel Bakış: durum halkası, şube kırılımlı kartlar, model bazında durum, danışman sıralaması.
- Rapor hesabı (`domain/rapor.ts`) yazıldı; **altın test geçiyor**: Aralık 2026 dosyasından hesaplanan rapor Excel raporuyla (Altunizade tarafı) birebir aynı (230 araç, 0 atlanan).
- 48 test geçiyor. Gerçek Electron 45'te uçtan uca denendi: ilk kurulum → şifreli dosya (yanlış/doğru şifre) → önizleme → 230 araç aktarımı → genel bakış → durum değiştirme.

## Faz 3 ekleri (16.12.2026)
- Genel Bakış'ta model çubuklarının üzerine gelince satış / opsiyon / boşta sayıları ve yüzdeleri gösteriliyor.
- Araç Görselleri ekranı (Faz 6'dan öne alındı): model grubu başına görsel yükleme; görsel 960 px'e küçültülüp JPEG olarak `gorseller/` klasörüne kaydedilir. Liste, kart, detay ve genel bakışta kullanılır. Renk/paket bazlı görseller sonra.
- Yeni logo: yol perspektifinden oluşan "A" + sarı şerit (marka logosu kullanılmadı).

## Faz 9 çıktısı (17.12.2026)
- Maliyet / ÖTV / kâr hesabı `Sade_OTV_Renkli.xlsx` modeliyle (`domain/maliyet.ts`); 245 senaryoluk altın testte Excel'le kuruşu kuruşuna aynı.
- Araç formunda "Maliyet ve ÖTV hesabı" girdileri ve canlı önizleme; araç detayında sonuç; Tanımlar > Hesap ayarları: oranlar, ÖTV dilimleri, varsayılan masraflar, hesap makinesi, panel hedefleri.
- Genel Bakış'ta "Aylık stok yönetim paneli" (Excel satır 140–150 ile aynı) ve maliyet hesabı durumu (hesaplanan / eksik / uyarılı).
- Türkçe sayı girişi ("1.198.958", "119.895,80") düzeltildi (`domain/sayi.ts`).
- 87 test geçiyor (altın testler dahil). Migration 7.
- Sonraya: girdileri Excel'den otomatik doldurma ve raporlarda maliyet/kâr özeti (sorular cevaplanınca).

## Faz 8 çıktısı (16.12.2026)
- Araç Stoku: "Yeni araç" ve detayda "Düzenle" (tüm alanlar, model grubu kuraldan ya da elle, prim kalemleri), "Stoktan çıkar…" (neden, tarih, not) ve "Stok dışı" görünümü + "Stoğa geri al", liste görünümünde çoklu seçim ve toplu durum / danışman / lokasyon, detayda alan bazında "Değişiklikler".
- Excel ve Bodrum aktarımları değişen alanları geçmişe yazıyor; elle seçilen model grubu korunuyor; stok dışı aracı Excel yeniden getirirse stoğa dönüyor.
- Araç Görselleri: model + renk görseli (renk listesi stoktan), araçta önce renk görseli. Migration 6. Kurallar: `IS-KURALLARI.md` §15.
- 81 test geçiyor (altın testler dahil). Uçtan uca denendi: araç ekleme, düzenleme, toplu değişiklik, stoktan çıkarma / geri alma, renk görseli ekranı.

## Faz 7 çıktısı (16.12.2026)
- Tanımlar ve Ayarlar ekranı, 6 sekme: Danışmanlar (ad düzeltme, ekleme, aktif/pasif, rapor sütun sırası), Modeller ve kurallar (grup adı, yeni grup, kural düzenleyici + "Dene" + etki önizlemesi), Prim kalemleri (ad düzeltme / birleştirme), Ay sonu kayıtları (geri alma), Uygulama ve yedekler (firma adı, yedek sayısı, oturum kilidi, veri klasörünü taşıma, yedekten geri yükleme), Kullanıcı (kullanıcı adı, şifre). Migration 5: eski adlar (takma ad) tabloları.
- Excel aktarımı elle düzenlenen rapor danışman listesini artık ezmiyor (seçenekli).
- Rapor çıktıları: künye, PDF alt bilgi + sayfa numarası, yönetici özeti, SVG grafikler (halka, şube karşılaştırması, model, danışman, yıl trendi + önceki yıl), çıktı seçenekleri paneli (kaydedilir), Excel'de künye + yönetici özeti + değişim renkleri + Grafikler sayfası. Kurallar: `IS-KURALLARI.md` §13–14.
- 75 test geçiyor (altın testler dahil). Uçtan uca denendi: danışman yeniden adlandırma, kural deneme, PDF (9 sayfa, seçilmeyen bölüm yok) ve Excel (künye, 4 grafik görseli, stok listesi).
- Sonraya kalan: model grubu sırası/pasif (A2), hedef ve ÖTV tanımları (A5–A6, Faz 9).

## Faz 4 çıktısı (16.12.2026)
- Raporlar ekranı: Aylık (güncel ya da kapatılmış ay), KPI kartları, model bazında satış/opsiyon grafiği, Genel/AB/Portal model × danışman tablosu, AB/Portal boşta tabloları, genel stok özeti, danışman özeti (Altunizade + Bodrum + genel toplam), danışmanı eşleşmeyen uyarısı.
- Değişim renkleri: önceki gün ya da önceki ay sonuna göre (migration 4: `rapor_kaydi`, günlük ve ay sonu kayıtları).
- "Ayı kapat" (ay sonu), Yıl sonu sekmesi (aylık satış grafiği, ay sonu tablosu, model/danışman yıllık satış).
- PDF (A4 yatay, koyu temada da açık basılır), Excel'e aktar (rapor + stok listesi), Excel Aktarım ekranında "Boş şablon indir". Kurallar: `IS-KURALLARI.md` §12.
- 67 test geçiyor (altın testler dahil). Uçtan uca denendi: 281 araçla rapor, ay kapatma, yıl sonu, PDF ve Excel dosyası, şablon.

## Faz 5 çıktısı (16.12.2026)
- Bodrum Okuma ekranı: dosya bir kez seçilir (yol hatırlanır, erişilemezse uyarı), en yeni ay sayfası okunur, önizleme (yeni / güncellenecek / stoktan çıkacak / atlanan), onayla Bodrum stoku dosyayla eşitlenir. Son okuma bilgisi gösterilir. Kurallar: `IS-KURALLARI.md` §11.
- Bodrum araçları detayda salt okunur; iki şube arasında şasi çakışması atlanır.
- Rapor hesabına Bodrum danışman özeti eklendi; Genel Bakış danışman sıralamasında Bodrum etiketi.
- Bodrum altın testi geçiyor (51 araç, makroyla aynı sayılar). Toplam 58 test. Uçtan uca denendi: Altunizade 230 + Bodrum 51 = 281 araç.
- Uygulama simgesi (`build/icon.ico`, `icon.png`, `icon.svg`): pencere, görev çubuğu, kurulum dosyası, masaüstü ve Başlat menüsü kısayolu. Kurulum: `npm run build:win` → `release/Altunizade-Stok-Kurulum-<sürüm>.exe`.

## Canlı veri
- 16.12.2026: `1-ALTUNİZADE_STOK.xlsm` (2026 ARALIK STOK) uygulamanın veritabanına yüklendi: 230 araç (45 satış, 54 opsiyon, 131 boşta), 7 rapor danışmanı, 0 atlanan. Yükleme öncesi yedek: `yedekler/stok-20261216-114859.db`.
- Veri klasörü şu an OneDrive içinde; açık veritabanının eşitlenmesi risklidir. OneDrive dışına taşınması önerildi (karar bekleniyor).

## Düzenlenebilir alanlar (plan, 16.12.2026)
Kural: hiçbir şey silinmez, pasife alınır ya da stoktan çıkarılır; her değişiklik işlem kaydına yazılır. Ad değişikliği geçmiş kayıtlarda (ay sonu, geçmiş) eski adla kalır.

**A. Tanımlar ve Ayarlar (Faz 7)**
1. Danışmanlar: ad düzeltme, ekleme, pasife alma, şube (Altunizade / Bodrum), rapor listesinde olup olmaması ve rapor sütun sırası (Excel'deki "Danışman Listesi"nin yerini alır; Excel aktarımı listeyi ezmesin, seçenek olsun).
2. Model grupları: ad düzeltme, yeni grup ekleme, rapor sırası, pasife alma.
3. Model eşleştirme kuralları: anahtar kelimeler, öncelik sırası, "bu metin hangi gruba düşer" deneme kutusu; kural değişince mevcut araçların grubunu yeniden hesaplama (önizlemeli).
4. Prim kalemleri: ad düzeltme, iki kalemi birleştirme (her ay değişen "Aralık performans" gibi başlıklar).
5. Rapor hedefleri ve paneldeki elle girilen değerler: genel hedef, şube payları (§9; Faz 9'la birlikte).
6. ÖTV dilimleri, harç sabitleri, ticari araç oranları (Faz 9, sorular cevaplanınca).
7. Bodrum dosya yolu (var, Bodrum ekranında), veri klasörü değiştirme, otomatik yedek sayısı, yedekten geri dönme.
8. Kullanıcı: kullanıcı adı değiştirme (şifre değiştirme var), otomatik kilit süresi.
9. Ay sonu kayıtları: listeleme, yanlış kapatılan ayı geri alma.

**B. Araç kaydı (Faz 8)** — yalnızca Altunizade; Bodrum araçları dosyadan gelir, salt okunur kalır
1. Yeni araç ekleme (zorunlu: şasi, model metni, kanal, durum).
2. Tüm alanları düzenleme: model metni (araç adı), şasi düzeltme (benzersizlik denetimiyle), renk, yıl, kanal, danışman, müşteri, ödeme türü, tahsis, animasyon, düşüm ayı, fatura tarihi/tutarı, fiyatlar, kredi, PO, katılım, not, yapılacak uygulama, işleme başlama tarihi, ödeme tutarı, lokasyon, prim tutarları.
3. Model grubunu elle atama (kural tutmuyorsa), "elle atandı" işaretiyle.
4. Stoktan çıkarma (teslim edildi / iade / Bodrum'a gitti) ve geri alma; çıkanlar ayrı listede.
5. Alan bazında değişiklik geçmişi (kim, ne zaman, eski → yeni).
6. Listede çoklu seçimle toplu durum / danışman / lokasyon değişikliği.
7. Görseller: model + paket + renk bazında yükleme; yoksa model görseline düşer.

**C. Rapor çıktıları (Faz 7)** — yönetime sunulacak; bir bakışta anlaşılmalı
1. Künye: PDF ve Excel'in başında logo, "Altunizade Nissan — Altunizade / Bodrum stok raporu", dönem, hazırlanma tarihi ve saati, hazırlayan kullanıcı; PDF'te her sayfada alt bilgi (sayfa no / toplam). Excel'de aynı başlık bloğu ve dosya özelliklerinde şirket adı.
2. Yönetici özeti sayfası (PDF'in ilk sayfası): büyük KPI'lar (satış, opsiyon, boşta, net stok; önceki aya göre fark ve ok), 2–3 cümlelik otomatik özet ("Bu ay 62 fatura, en çok QASHQAI DESIGNPACK…").
3. Grafikler: şube karşılaştırması (Altunizade / Bodrum), durum dağılımı halkası, model bazında satış-opsiyon-boşta, danışman sıralaması, yıl sonunda aylık satış trendi ve önceki yılla karşılaştırma. PDF'e de, Excel'e de (Excel'de grafik ya da grafik görseli) girer.
4. Çıktı seçenekleri ("PDF" / "Excel" düğmesinde açılan küçük panel, onay kutuları): yönetici özeti, grafikler, Genel / AB / Portal tabloları, boşta araçlar, genel stok özeti, danışman özeti, stok listesi (Excel), değişim renkleri açık/kapalı. Son seçim hatırlanır.

## Sıradaki adım
0. Kullanıcı: Bodrum dosyası yolunu seçip ilk okuma; Aralık sonunda "Ayı kapat".
1. Güncel 9 soruluk listeyi kullanıcıya sormak (cevaplar: girdileri Excel'den doldurma + raporda maliyet özeti).
2. Faz 10: teslim.

## Bekleyenler (kullanıcıdan)
- Araç görselleri (Faz 6, isteğe bağlı)
