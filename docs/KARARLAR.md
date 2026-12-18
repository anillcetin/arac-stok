# Kararlar

| # | Tarih | Karar | Gerekçe |
|---|---|---|---|
| 1 | 16.12.2026 | Windows masaüstü uygulaması; yalnızca kurulduğu bilgisayarda çalışır | Tek kullanıcı, yerel veri |
| 2 | 16.12.2026 | Electron + React + TypeScript + SQLite | Tek dil, ücretsiz, hızlı, Excel/PDF desteği güçlü |
| 3 | 16.12.2026 | Veri yerel klasörde SQLite dosyası; ayrı veritabanı sunucusu yok | Ücretsiz, Excel gibi taşınabilir, yedeklemesi kolay |
| 4 | 16.12.2026 | Rol yapısı yok; tek kullanıcı + şifre, işlem kaydı tutulur | Şu an tek kullanıcı; kapsamı büyütmemek |
| 5 | 16.12.2026 | Uygulama ana kayıt; Excel yalnızca içe aktarma (şablon) ve dışa aktarma | Tek doğruluk kaynağı |
| 6 | 16.12.2026 | Durum renk yerine alan olarak tutulur | Renk tonu hatalarını ortadan kaldırır |
| 7 | 16.12.2026 | Stok sayfasındaki tüm iş kuralları (ÖTV dahil) taşınır | Excel'in tamamen yerini alması |
| 8 | 16.12.2026 | Görseller model grubu + paket + renk anahtarıyla | Araç başına görsel gerekmez |
| 9 | 16.12.2026 | Hibrit tasarım; açık tema varsayılan, koyu tema seçimli | Sade + modern; PDF açık temada |
| 10 | 16.12.2026 | Bodrum okuma ayrı modül, Bodrum dosyası geldiğinde yapılacak | Dosya henüz yok |
| 11 | 16.12.2026 | Geçmiş aylar taşınmaz; başlangıç Aralık 2026 | Sistem Aralık'ta kullanılmaya başlandı |
| 12 | 16.12.2026 | better-sqlite3 yerine yerleşik `node:sqlite` | better-sqlite3 Windows'ta derleme (Python + C++ araçları) istedi; yerleşik modülle kurulum hiçbir derleme gerektirmez. Electron 45 (Node 24.23) üzerinde doğrulandı |
| 13 | 16.12.2026 | Tema seçimi oturum açmadan da kaydedilir | Giriş ekranında da seçilebilsin; gizli bilgi değil |
| 14 | 16.12.2026 | Kullanıcı adı eşleşmesinde I/İ/ı/i ve harf büyüklüğü farkı gözetilmez | Klavye dili farkından giriş sorunu çıkmasın |
| 15 | 16.12.2026 | Excel okuma: ExcelJS + officecrypto-tool (şifre çözme), ayrı iş parçacığında | Saf JS, derleme yok; büyük dosyada arayüz donmaz |
| 16 | 16.12.2026 | İçe aktarmada eşleşme anahtarı şasi; dosyada olmayan araçlar silinmez | Veri kaybı riski olmasın; silme ayrı ve bilinçli bir işlem olmalı |
| 17 | 16.12.2026 | Fiyat sütunları (M/N/O) şimdilik fiyat1/2/3 olarak saklanır | Anlamları `ACIK-SORULAR.md` 7. soruda; cevap gelince adlandırılacak |
| 18 | 16.12.2026 | Rapor hesapları saf fonksiyon (`domain/rapor.ts`) ve altın testle korunur | Excel ile birebir aynılık her değişiklikte otomatik doğrulanır |
| 19 | 16.12.2026 | Araç görselleri internetten otomatik indirilmez; kullanıcı yükler | Üretici görselleri telif kapsamında; yetkili bayi kendi kaynağından (bayi portalı, basın kiti) yükler |
| 20 | 16.12.2026 | Görseller şimdilik model grubu bazında; arayüze data URL olarak gelir | Basit ve güvenli (CSP değişmez); renk/paket bazı sonra eklenecek |
| 21 | 16.12.2026 | Bodrum stoku Bodrum dosyasıyla eşitlenir; dosyada olmayan Bodrum aracı stoktan çıkar, Bodrum aracı uygulamada elle değiştirilmez | Bodrum şubesi kendi dosyasını tutuyor; Excel'deki rapor da her seferinde dosyadan sayıyordu. Tek doğruluk kaynağı |
| 22 | 16.12.2026 | Bodrum'da hatalı satır okumayı durdurmaz, atlanır ve nedeni gösterilir | Makro ilk hatada duruyordu |
| 23 | 16.12.2026 | Danışman sıralamasında aynı ad iki şubede ayrı kişi sayılır | Excel'in danışman özeti de şube şube ayrı |
| 24 | 16.12.2026 | Kurulum: NSIS, kullanıcı başına, masaüstü + Başlat menüsü kısayolu, kaldırınca veri silinmez | Tek bilgisayarda tek kullanıcı; veriler korunmalı |
| 25 | 16.12.2026 | Değişim karşılaştırması günlük kayıt ve ay sonu kayıtlarıyla yapılır (her rapor açılışı ayrı kayıt değil) | Excel'deki "önceki çalıştırma" her tıklamada değişiyordu; gün ve ay sonu daha anlamlı ve sınırlı veri |
| 26 | 16.12.2026 | Grafikler kütüphanesiz (CSS/SVG çubuklar) | Ek bağımlılık yok, PDF'te birebir basılıyor, temayla uyumlu |
| 27 | 16.12.2026 | PDF, Electron'un yazdırma çıktısıyla (ekrandaki rapor, yazdırma stili) | Ek PDF kütüphanesi gerekmez; ekranla PDF aynı |
| 28 | 16.12.2026 | Yeniden adlandırmada eski ad "takma ad" tablosunda tutulur (danışman, prim kalemi) | Excel ve Bodrum dosyaları eski adı yazmaya devam eder; aynı kayda bağlanmalı, yeni kayıt açılmamalı |
| 29 | 16.12.2026 | Excel aktarımı rapor danışman listesini yalnızca liste yoksa ya da kullanıcı isterse değiştirir | Liste artık uygulamada yönetiliyor; elle düzenleme ezilmesin |
| 30 | 16.12.2026 | Kural değişikliğinde hiçbir gruba uymayacak araçlar eski gruplarında kalır | Araç raporlardan sessizce kaybolmasın |
| 31 | 16.12.2026 | Grafikler SVG; Excel'e arayüzde PNG'ye çevrilip görüntü olarak eklenir | ExcelJS yerel grafik desteklemiyor; ekran, PDF ve Excel aynı grafiği gösterir |
| 32 | 16.12.2026 | Model grubu sırası değiştirme ve pasife alma ertelendi | Rapor satırları ve ay sonu kayıtları sıra numarasına bağlı; gerçek ihtiyaç görülünce eşleme tablosuyla yapılacak |
| 33 | 16.12.2026 | Araç silinmez, stoktan çıkarılır (neden + tarih + not) | Geçmiş ve raporlar bozulmasın; yanlışlık geri alınabilsin |
| 34 | 16.12.2026 | Alan bazında geçmiş okunur değerle (ad, TL) saklanır | Danışman / grup adı sonradan değişse de geçmiş o günkü haliyle okunur |
| 35 | 16.12.2026 | Elle atanan model grubu kural değişikliği ve aktarımda korunur | Kural tutmayan özel araçlarda kullanıcının seçimi kaybolmasın |
| 36 | 16.12.2026 | "Paket" ayrı alan değil; model grubu zaten model + paketi taşır, görsel model grubu + renk | Excel'deki gruplar paket bazlı (DESIGNPACK, SKYPACK…) |
| 37 | 17.12.2026 | Maliyet / ÖTV / kâr hesabı `Sade_OTV_Renkli.xlsx` modeline göre yapılacak (eski stok Excel'indeki tutarsız formüllerin yerine) | Kullanıcı kararı; tek, açık ve denetlenebilir hesap |
| 38 | 17.12.2026 | Stok Excel'inde AN'den sonraki sütunlar kullanılmaz; maliyet girdileri araçta elle (sonra Excel'den doldurulabilir) | Kullanıcı kararı; sorular beklenmeden hesap kullanılabilsin |
| 39 | 17.12.2026 | Maliyet hesabı Excel'e karşı LibreOffice ile yeniden hesaplatılmış 245 senaryoyla doğrulanır | Sıfır hata ilkesi: formül çevirisi kuruşu kuruşuna denetlenir |
| 40 | 17.12.2026 | Boş MTV/EKP/bandrol için ayardaki varsayılan; ticari araçta "ÖTV oranı (elle)" | Veri girişini azaltır; dosyada ticari araç yolu yok |
| 41 | 17.12.2026 | Unutulan şifre geliştiricinin imzaladığı sıfırlama koduyla yenilenir (talep kodu + Ed25519 imza) | Uygulama tek kullanıcılı ve yerel; kurtarma e-postası yok. Gizli anahtar yalnızca geliştiricide, uygulamada sadece açık anahtar var; kod başkası tarafından üretilemez |
| 42 | 18.12.2026 | Katılım elle girilmez; katılım kalemleri + PO tutarı olarak hesaplanır, alış = Fatura Tutarı | Kullanıcı cevabı; Excel'deki AN formülüyle aynı, kalem değişince hesap kendiliğinden değişir |
| 43 | 18.12.2026 | Prim oranları ve müşavirlik araçta tutulur; yeni araca ayardan hazır gelir | Oranlar araca göre değişiyor; ayar değişince eski araçların kârı değişmemeli |
| 44 | 18.12.2026 | MTV/müşavirlik boşsa varsayılan kullanılmaz, hesap yapılmaz ve "girilmedi" yazılır | Kullanıcı isteği; sessiz varsayılan yanlış kâr gösterebilir |
| 45 | 18.12.2026 | Asgari ÖTV tutarı kaldırıldı; bandrol ayrı kalem değil (MTV), modeldeki "Bandrol" satırı müşavirlik | Kullanıcı açıklaması; altın test bu kurallarla yeniden üretildi |
| 46 | 18.12.2026 | Excel aktarımı anahtar teslim / kasko / elle ÖTV oranını dosyada boşsa silmez | Bu bilgiler uygulamada elle giriliyor; aktarım veri kaybettirmemeli |
| 47 | 18.12.2026 | Rapora maliyet özeti eklendi ve ay sonu kaydına girer | Patron için stok değeri ve kâr; ay sonu o günkü haliyle saklanır |
