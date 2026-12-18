# İş Kuralları

Kaynak: `1-ALTUNİZADE_STOK.xlsm` (Aralık 2026 sürümü), VBA modülleri ve `2026 ARALIK STOK` sayfası.
Uygulama Aralık 2026'dan itibaren kullanılır; geçmiş aylar taşınmaz.
Durum: **Bölüm 1–6 VBA'dan, Bölüm 7–9 stok sayfasından çıkarıldı. Bölüm 10'daki sorular cevaplanınca kurallar kesinleşir.**
Kodda karşılıkları: §1–4 `src/domain/excelStok.ts`, `modelGrubu.ts`; §5 `src/domain/rapor.ts` (altın testle doğrulanmış).

İçe aktarmaya özel notlar: birleştirilmiş hücrelerde değer yalnızca ana hücreden okunur; satır, model hücresi doluysa araç sayılır; "YIL AY STOK" adlı en yeni sayfa varsayılan seçilir.

## 1. Araç durumu
| Durum | Excel'deki karşılığı | Rapor dili |
|---|---|---|
| SATIŞ | kırmızı dolgu | "Satış" / danışman özetinde "Fatura" |
| OPSİYON | sarı dolgu | "Opsiyon" |
| BOŞTA | yeşil dolgu | "Boşta" |

- Uygulamada durum bir **alandır**, renkle tutulmaz.
- Excel içe aktarımında renk → durum eşlemesi (her iki şube için aynı tolerans):
  - Satış: `FF0000`, `C00000`
  - Opsiyon: `FFFF00`
  - Boşta: `00B050`, `92D050`
  - Altunizade dosyasında renk model hücresinde (I sütunu), Bodrum dosyasında H sütununda.
  - Eşleşmeyen renk → kayıt "atlanan" listesine düşer, içe aktarma durmaz.

## 2. Kanal
- `AB` veya `PORTAL` (büyük/küçük harf ve baştaki/sondaki boşluk önemsiz).
- Altunizade: D sütunu ("Ab-Portal"). Bodrum: O sütunu.
- Başka değer → atlanan kayıt.

## 3. Model grupları
Rapordaki sıra ve eşleşme kuralı (metin büyük harfe çevrilir; sıfır genişlikli boşluk ve bölünmez boşluk temizlenir; çoklu boşluk teke indirilir):

| # | Grup | Kural |
|---|---|---|
| 0 | JUKE TEKNA PLUS | JUKE + "TEKNA PLUS" |
| 1 | JUKE PLATINUM | JUKE + "PLATINUM" |
| 2 | QASHQAI DESIGNPACK | QASHQAI + "DESIGNPACK" |
| 3 | QASHQAI SKYPACK | QASHQAI + "SKYPACK" |
| 4 | QASHQAI PLATINUM | QASHQAI + "PLATINUM" (PREMIUM değil) |
| 5 | QASHQAI PLATINUM PREMIUM | QASHQAI + "PLATINUM PREMIUM" |
| 6 | QASHQAI N-DESIGN | QASHQAI + "N-DESIGN" |
| 7 | QASHQAI e-POWER | QASHQAI + "E-POWER" (öncelikli: e-POWER her paketi bu gruba alır) |
| 8 | X-TRAIL | "X-TRAIL" |
| 9 | TOWNSTAR | "TOWNSTAR" |
| 10 | PRIMASTAR | "PRIMASTAR" |

- Qashqai için kontrol sırası: E-POWER → PLATINUM PREMIUM → PLATINUM → DESIGNPACK → SKYPACK → N-DESIGN.
- Kurallar uygulamada **tanım tablosunda** tutulur (koda gömülmez); yeni model/paket eklenebilir.
- Hiçbir gruba uymayan araç → atlanan kayıt (Bodrum'da da aktarımı durdurmaz; Excel'deki davranış düzeltildi).
- Görsel eşleşmesi: model grubu + paket + renk.

## 4. Kapsam ve satır kuralları
- Altunizade: veri 3. satırdan `STOK BİTİŞİ` satırına kadar. Model (I) boş satırlar atlanır.
- `STOK BİTİŞİ` altındaki bölümler (ör. "BODRUMA GİDEN ARAÇLAR", kapanış adetleri) stoka dahil değildir.
- Bodrum: 2. satırdan `STOK BİTİŞİ`ne kadar; model veya şasiden biri doluysa ikisi de dolu olmalı; "ARA* MODEL*" ile başlayan satırlar başlık sayılır.
- Şasi numarası benzersizdir (iki şube genelinde).
- Danışman: Altunizade Y sütunu ("Satıcı"), Bodrum P sütunu. Bodrum'da boşsa "DANIŞMAN BELİRSİZ".
- Danışman karşılaştırması büyük/küçük harf duyarsız, Türkçe karakterlere uygun (İ/ı) yapılır.

## 5. Aylık model ve danışman raporu
Üç tablo: **GENEL**, **AB**, **PORTAL**. Her tabloda satırlar 11 model grubu + TOPLAM.

| Sütun | Hesap |
|---|---|
| Her Altunizade danışmanı | "fatura/opsiyon" = o danışmanın o modeldeki SATIŞ / OPSİYON araç sayısı (yalnızca Altunizade) |
| ALTUNİZADE SATIŞ | Altunizade SATIŞ sayısı |
| BODRUM SATIŞ | Bodrum SATIŞ sayısı |
| ALTUNİZADE OPSİYON | Altunizade OPSİYON sayısı |
| BODRUM OPSİYON | Bodrum OPSİYON sayısı |
| TOPLAM | dört sütunun toplamı (boşta dahil değil) |

- GENEL = AB + PORTAL.
- Danışman sütunları "Danışman Listesi" tanımındaki sırayla gelir; liste uygulamada yönetilir.

### Boşta araçlar tabloları
AB ve PORTAL ayrı: model başına Altunizade BOŞTA, Bodrum BOŞTA, TOPLAM.

### Genel stok özeti
| Satır | Altunizade | Bodrum | Toplam |
|---|---|---|---|
| AB / PORTAL / TOPLAM SATIŞ | | | |
| AB / PORTAL / TOPLAM OPSİYON | | | |
| AB / PORTAL / TOPLAM BOŞTA | | | |
| GENEL STOK TOPLAMI | opsiyon + boşta | | |

"Genel stok toplamı" satışları içermez (faturalılar hariç). Uygulamada etiketi "Net stok (opsiyon + boşta)".

### Danışman satış özeti
- Altunizade: her danışman için fatura, opsiyon, toplam; Altunizade toplamı.
- Bodrum: Bodrum danışmanları (P sütunu) için aynı; Bodrum toplamı.
- İki şube genel toplamı.
- Doğrulama: Altunizade danışman toplamları genel rapordaki Altunizade satış/opsiyon toplamlarına eşit olmalı; eşit değilse rapor uyarı verir.

### Değişim renkleri
Aynı dönemin bir önceki rapor çalıştırmasına göre: sayı arttıysa yeşil, azaldıysa kırmızı; danışman hücresi değiştiyse sarı. Uygulamada karşılaştırma noktası seçilebilir (önceki çalıştırma / önceki gün / önceki ay kapanışı).

### Atlanan kayıtlar
Her raporla birlikte: stok satırı (araca bağlantı), model, kanal, danışman, atlanma nedeni (model / kanal / durum eşleşmedi). Ayrıca "danışmanı eşleşmeyen satış/opsiyon" sayısı.

## 6. Excel'deki bilinen hatalar — uygulamada TEKRARLANMAZ
- Dönem adı sonundaki boşluk tutarsızlığı (Trim farkı) → dönemler uygulamada tarih (yıl+ay) olarak tutulur.
- Hata olsa da "başarılı" mesajı → her işlem tek işlem (transaction) olarak yapılır; hata varsa hiçbir şey değişmez.
- Renk tonu farkı yüzünden atlanan kayıt → durum alanı.
- Bodrum'da bilinmeyen model tüm aktarımı durdurur → yalnızca o kayıt atlanır.
- Sabit sütun harfleri → içe aktarımda sütunlar başlık adından bulunur.
- Formül tutarsızlıkları (bkz. Bölüm 10) → uygulamada her hesap tek bir yerde, tek formülle tanımlanır.
- `CountCcolor` / `RENKSAY` renk sayan fonksiyonlar → gerek kalmaz.


## 7. Stok sayfasının yapısı (2026 ARALIK STOK)
| Satırlar | İçerik |
|---|---|
| 1 | Sütun başlıkları |
| 2–139 | **1. bölüm**: 57 araç, çoğu "DEVİR" tahsisli. Arada model bloklarının fiyat başlık satırları var (ör. 27, 39, 45, 79, 116, 125, 132, 136) |
| 140–150 | **Aylık stok yönetim paneli** (Bölüm 9) |
| 151 | 2. bölüm başlığı ("DÜŞÜM ARAÇLARI") |
| 152–336 | **2. bölüm**: 173 araç, düşüm ayı (EYLÜL…KASIM) dolu |
| 337–338 | **STOK BİTİŞİ** satırı ve alt toplamlar (Bölüm 9) |
| 339–340 | "BODRUMA GİDEN ARAÇLAR" (stok dışı) |
| 342–350 | "Kapanış ve A/B adetleri" (diğer bayilerin fatura adetleri; elle girilir) |

Aylık rapor her iki bölümü birlikte sayar (57 + 173 = 230 araç).

### Girdi alanları (elle girilir)
| Sütun | Alan | Örnek değerler |
|---|---|---|
| A | Ödeme türü | STF KOÇ, STF GARANTİ, PEŞİN 10/15/17, KUVEYT PEŞİN, 30-60-90-120, 25/45/60 VALÖRLÜ |
| B | Tahsis | 1–5 veya DEVİR |
| C | Animasyon dönemi | 1-9, 8-12, 14-20, 17-23, 1-31 |
| D | Kanal | AB / PORTAL |
| E | Düşüm ayı | EYLÜL, EKİM, KASIM… |
| F | Fatura tarihi | tarih |
| G | Fatura tutarı | TL |
| H | Model yılı | 2025, 2026 |
| I | Araç modeli | uzun model metni |
| J | Şasi no | benzersiz |
| K | Renk | İNCİ BEYAZI-SİY… |
| M, N, O | Fiyat sütunları (bin TL) | Başlıkları model bloğuna göre değişir: HEMEN TESCİL / PEŞİN / AKSESUARSIZ, KAMPANYALI (ör. "7 ARALIK BAŞLAMALI"), KREDİLİ FİYAT. O genelde `N + 75` veya `N + 125` |
| P | Kredi kampanyası | "300 12 ay", "1.000 6 AY" |
| R | PO tutarı | TL |
| S | Tahmini gelecek katılım | TL |
| T, U | Not, yapılacak uygulama | metin |
| V, W | İşleme başlama tarihi, ödeme tutarı | |
| X | Müşteri adı | dolu ise araç satılmış sayılır (alt panel) |
| Y | Satıcı (danışman) | |
| Z | Lokasyon | OTOSTAT, PLAZA ("OTOSTAD" yazımı da var → düzeltilecek) |
| AA–AM | Prim / katılım kalemleri | Kampanya katılımı, ek katılım/takas, animasyon, performans, perakende rev/satış/risturn primleri, bayi kalite ve **o aya özel** performans kalemleri (başlıkları her ay değişiyor) |
| BA | SSI + BK + risturn marjı (%) | 3 |
| BI | Anahtar teslim fiyatı | TL |
| BJ | Kasko değeri | TL |
| AY | Matrah (sabit değer girilmiş) | yalnızca bilgi |

Uygulamada AA–AM tek tek sütun değil, **"prim kalemi" tanımı** olur: her ay yeni kalem eklenebilir, araç başına tutar girilir.

## 8. Araç başına hesaplar
Formüller 1. ve 2. bölümde aynıdır (çoğunluk formülü; sapmalar Bölüm 10'da).

| Sütun | Ad | Formül |
|---|---|---|
| AN | Toplam prim | `SUM(AA:AM) + R` (prim kalemleri + PO tutarı) |
| AQ | %10'luk prim | `G × %10` |
| AX | Prim fazlası | `AN − AQ` |
| AP | (aynı) | `AN − AQ` |
| AR | ÖTV matrahı | `G − AN + max(AX, 0)` → fatura tutarından primlerin, fatura tutarının %10'una kadar olan kısmı düşülür |
| L | ÖTV oranı | (binek) AR'ye göre dilim: `≤ 650.000 → %70`, `≤ 900.000 → %75`, `≤ 1.100.000 → %80`, `≤ 1.650.000 → %90`, üstü `%100` |
| AS | ÖTV | `AR × L` |
| AT | ÖTV dahil | `AR + AS` |
| AU | KDV | `AT × %20` |
| AV | Müşavirlik + EKP + bandrol + noter harcı | `BJ × 0,002 + sabit` (sabit: 9.292 genel; 11.855 X-Trail ve bazı Qashqai Platinum; 19.817 Primastar) |
| Q | Maliyet | `AT + AU + AV − max(AP, 0) − S` |
| AZ | Marj tutarı | `AR × BA %` |
| BB | Maliyet − marj | `Q − AZ` |
| BE | Araç giriş | `−G` |
| BH | Harçsız anahtar teslim | `BI − AV` |
| BG | KDV'siz | `BH / 1,2` |
| BF | İskonto | `AT − BG` |
| BD | | `AR − BF + AZ` |
| BC | Kâr | `BD + BE` |

- ÖTV dilimleri, KDV oranı, harç sabitleri ve %10 prim oranı uygulamada **tanım tablosunda** ve **geçerlilik tarihli** tutulur (mevzuat değişince yeni satır eklenir, eski araçların hesabı bozulmaz).
- Tüm parasal hesaplar kuruş hassasiyetiyle (tam sayı kuruş) yapılır; ekranda TL gösterilir.

## 9. Paneller
### Aylık stok yönetim paneli (satır 140–150)
| Alan | Hesap |
|---|---|
| Genel hedef | elle (4.720) |
| Altunizade / Bodrum hedefi | `ROUND(genel hedef × pay)` (pay: %4,6 / %1, elle) |
| Toplam hedef | iki şube toplamı |
| Tahsis adetleri | B sütununda 1, 2, 3, 4, 5, DEVİR sayısı; toplam |
| Animasyon adetleri | C sütununda her animasyon dönemi sayısı |
| Lokasyon | OTOSTAT ve PLAZA sayısı |
| Toplam stok | şasi dolu satır sayısı |
| Stok farkı | toplam stok − tahsis toplamı |
| Gelecek araç | toplam stok − OTOSTAT − PLAZA |

Not: Excel'de bu panel yalnızca 1. bölümü (satır 2–139) sayıyor (Bölüm 10, soru 1). Uygulamada varsayılan aynı; Tanımlar > Hesap ayarları'ndan iki bölüm sayılabilir. Animasyon: Excel'de elle yazılan dönemler sayılıyordu, uygulamada stoktaki tüm dönemler sayılır. Lokasyon karşılaştırması büyük/küçük harf duyarsız, "OTOSTAD" sayılmaz (Excel'deki gibi). Kod `domain/panel.ts`; altın testte Aralık 2026 paneli Excel'le aynı (hedef 217/47/264, tahsis 3+52=55, otostat 28, plaza 2, stok 57, fark 2, gelecek 27).

### Stok bitişi alt paneli (satır 337–338)
| Alan | Hesap |
|---|---|
| Düşüm stok | 2. bölümde şasi dolu satır sayısı (173) |
| Aylık satış | 2. bölümde müşteri adı dolu satır sayısı |
| Kalan stok | düşüm stok − aylık satış |
| Prim kalemleri toplamı | AA…AN sütun toplamları |
| PO ve gelecek katılım toplamı | R ve S toplamları |

## 10. Onay bekleyen sorular
Excel'de aynı sütunda farklı formüller var. Hangisinin doğru olduğunu iş tarafı onaylamalı. Ekibe sorulacak sade hali: `ACIK-SORULAR.md`.

1. **1. ve 2. bölüm farkı** nedir? (1. bölüm: çoğu DEVİR, düşüm ayı boş; 2. bölüm: düşüm araçları.) Uygulamada tek liste olup "devir / düşüm" alanıyla ayrılabilir. Panelin yalnızca 1. bölümü sayması bilerek mi?
2. **Toplam prim (AN)**: çoğunluk `SUM(AA:AM) + R`. Ama 14 satırda `+ AI` var (AI zaten toplamın içinde, **iki kez sayılıyor**), 10 satırda `+ SI` var (boş sütun; **PO tutarı eklenmiyor**), 3 satırda R hiç yok, 1 satırda `+ AJ`. Doğrusu her zaman `SUM(AA:AM) + R` mi?
3. **AP**: 18 satırda ters (`AQ − AN`). Bu Maliyet'i etkiliyor. Doğrusu `AN − AQ` mı?
4. **AZ (marj)**: 10 satırda matrah yerine fatura tutarı (`G × BA%`) kullanılmış (Juke Platinum, Primastar). Hangisi doğru?
5. **Harç sabiti (AV)**: 9.292 / 11.855 / 19.817 hangi kurala göre seçiliyor (model, araç tipi, motor)?
6. **ÖTV oranı elle girilen satırlar**: Townstar / Primastar Panelvan %4, Primastar Combi %15, 4 adet Qashqai Skypack %80 (formül yerine sabit). Ticari araç oranları model tipine göre sabit mi? Dilimler güncel mi? Uygulamada oran "otomatik (dilim)" veya "sabit (araç tipine göre)" olacak, elle değiştirme ayrıca kaydedilecek.
7. **M / N / O fiyat sütunları** hangi fiyatları tutuyor ve uygulamada hangileri gösterilmeli? `+75` / `+125` farkı neye göre?
8. **Prim kalemleri** (AA–AM): her ay değişen başlıklar ("Aralık performans", "Kasım performans"…) aynı mantıkla mı devam ediyor?
9. **Bodrum ÖTV sütunu (Q)**: değerler ödeme notuna benziyor ("60.000 / 13.12.2026"). Bu sütun neyi tutuyor? Şimdilik araç notuna yazılıyor.
10. **Bodrum araç maliyeti (T)** uygulamada gösterilmeli / raporlanmalı mı?
11. **Yıl satışı**: her ay sayfasındaki kırmızı (fatura) araçlar yalnızca o ayın satışı mı? Bir araç sonraki ayın sayfasında da kırmızı kalıyorsa yıl toplamında iki kez sayılır.

## 11. Bodrum okuma (`2-YENİ BODRUM STOK.xlsm`)
Excel'deki `BodrumOtomatikAktar` makrosunun kuralları; kod: `domain/bodrumStok.ts`, `services/bodrum.ts`.

- Dosya şifresiz. Ay sayfaları `ARALIK-2026` biçiminde (eski: `ARALIK STOK-2023`, `MAR-2025`); varsayılan en yeni ay, önizlemede başka ay seçilebilir.
- Sabit sütunlar (makrodaki gibi), 1. satır başlıklarıyla doğrulanır: **H** Araç Modeli, **I** Şasi No, **O** kanal (AB/PORTAL; başlığı bölüme göre "PORTAL" ya da "AB"), **P** Danışman. Düzen farklıysa okuma durur ve sebebi yazılır.
- Satırlar: 2. satırdan tek `STOK BİTİŞİ` satırına kadar (STOK BİTİŞİ 3. satırdan önce olamaz). H ve I ikisi de boşsa satır geçilir; H "ARAÇ MODELİ" gibi ara başlıksa geçilir.
- Durum H hücresinin dolgu renginden (§1). Model grubu §3 kurallarıyla.
- Hatalı satır (model/şasi eksik, tekrar eden şasi, model ya da renk eşleşmedi, AB/PORTAL dışı kanal, şasi Altunizade stokunda kayıtlı) **atlanır**, okuma durmaz (makro duruyordu).
- Diğer alanlar başlık adından bulunur; ara başlık satırları birleştirilir (her sütun için ilk dolu başlık): ödeme tipi, animasyon, tahsis, fatura tarihi/tutarı, yıl, renk, müşteri, lokasyon. K ve L sütunundaki fiyatlar (bin TL) fiyat 1–2 olarak saklanır. "Kampanya Katılımı" ile "Toplam Prim" arası prim kalemleridir (ara başlıktaki "315 BİN PERFORMANS" gibi kalemler dahil).
- Satış ayı, "Ödeme ya da tarihi", "ÖTV" ve "Hasar durumu" sütunları araç notuna yazılır. Araç maliyeti (T) şimdilik saklanmaz.
- Danışman yalnızca satış/opsiyonda alınır. Boştaki araçta P'deki yazı ("SATILAMAZ" gibi) nota yazılır. Raporda danışmanı boş satış/opsiyon "DANIŞMAN BELİRSİZ" sayılır.
- **Bodrum dosyası esas kayıttır.** Onaylanınca Bodrum stoku dosyayla eşitlenir: yeni şasi eklenir, mevcut güncellenir (durum değiştiyse geçmişe "Bodrum okuma" kaynağıyla yazılır), dosyada artık olmayan Bodrum aracı stoktan çıkarılır. Öncesinde otomatik yedek alınır; yedek alınamazsa hiçbir şey değişmez. Tek işlemdir.
- Bodrum araçlarının durumu uygulamada elle değiştirilemez (dosyadan gelir). Altunizade Excel aktarımı Bodrum şasisine dokunmaz (o satır atlanır); Bodrum okuması Altunizade aracına dokunmaz.
- Dosya yolu bir kez seçilir, hatırlanır (ağ ya da senkronize klasör olabilir); ulaşılamıyorsa ekranda uyarı çıkar. Son okuma (zaman, sayfa, sayılar) saklanır.
- Rapor: Bodrum satış/opsiyon/boşta sütunları ve danışman özetinin Bodrum bölümü (dosyadaki ilk görülme sırasıyla, Bodrum toplamı). Genel Bakış'ta aynı ad iki şubede ayrı satırdır.
- Altın test: 16.12.2026 kopyası, ARALIK-2026: 51 araç (17 satış, 12 opsiyon, 22 boşta, hepsi AB), 0 atlanan; danışmanlar İBRAHİM 15/6, ŞEYDA 2/4, SEVDA 0/1, BURCU 0/1.

## 12. Rapor kayıtları, ay sonu ve yıl sonu
Kod: `domain/donem.ts`, `services/raporKaydi.ts`, `services/excelYaz.ts`.

- **Günlük kayıt:** güncel rapor her açıldığında o günün kaydı yenilenir (gün başına bir kayıt, son hali). "Önceki gün" karşılaştırması bugünden önceki en yeni günlük kayıtla yapılır. Excel'deki "önceki rapor çalıştırması"nın karşılığıdır.
- **Ay sonu:** "Ayı kapat" güncel raporu seçilen ayın ay sonu olarak dondurur. Yalnızca içinde bulunulan ay ya da bir önceki ay kapatılabilir; yeniden kapatmak kaydı günceller (işlem kaydına yazılır). Kayıtta model adları da saklanır.
- **Karşılaştırma:** yok / önceki gün (yalnızca güncel raporda) / önceki ay sonu. Model ve danışman eşleşmesi sıraya göre değil ada göredir. Renkler §5'teki gibi; KPI kartlarında fark (+/−) gösterilir.
- **Yıl sonu:** o yılın ay sonu kayıtları + kapatılmamışsa içinde bulunulan ayın güncel raporu. Satış (fatura) ayların toplamıdır (her ay sayfasındaki kırmızılar o ayın faturasıdır — varsayım, bkz. §10 soru 11); opsiyon, boşta ve net stok ay sonu anlık değeridir, toplanmaz. Model ve danışman bazında yıllık satış (danışmanlar şube şube).
- **PDF:** ekrandaki rapor A4 yatay; Aylık'ta Genel, AB ve Portal tablolarının üçü de basılır.
- **Excel'e aktar:** "Aylık Rapor" sayfası (Excel'deki AYLIK MODEL RAPORU düzeni: Genel/AB/Portal, boşta tabloları, genel stok özeti, danışman özeti) + güncel raporda "Stok Listesi" sayfası (durum hücresi renkli, filtreli).
- **Boş şablon:** içe aktarmanın aradığı başlıklarla birebir aynı "YIL AY STOK" sayfası (300 satır, Ab-Portal ve Satıcı açılır listeli, STOK BİTİŞİ satırı), "DANIŞMAN LİSTESİ" (rapor danışmanları) ve "NASIL DOLDURULUR" sayfası. Şablonun içe aktarmada birebir okunduğu testle doğrulanır.
- Atlanan kayıtlar veritabanına hiç girmediğinden raporda değil, aktarma/okuma önizlemesinde listelenir; raporda yalnızca "danışmanı eşleşmeyen" uyarısı çıkar.

## 13. Tanımlar ve ayarlar
Kod: `services/tanim.ts`, `services/ayar.ts`, ekran `ekranlar/Ayarlar.tsx`. Hiçbir kayıt silinmez; her değişiklik işlem kaydına yazılır.

- **Danışman:** ad düzeltme, ekleme, aktif/pasif. Yeniden adlandırmada eski ad "takma ad" olur (migration 5): Excel ve Bodrum dosyaları eski adı yazmaya devam etse de aynı danışmana bağlanır. Ad başka bir danışmanda (asıl ya da eski ad) kayıtlıysa reddedilir. Pasife alınan danışman rapor sütunlarından çıkar.
- **Rapor sütunları (Altunizade):** sıra uygulamada düzenlenir (Excel'deki "Danışman Listesi"nin yerini alır). Excel aktarımında dosyadaki liste yalnızca uygulamada liste yoksa ya da kullanıcı "dosyadaki listeyle değiştir"i işaretlerse alınır.
- **Model grubu:** ad düzeltme (Türkçe olmayan büyük harf, "e-POWER" korunur), yeni grup en sona eklenir. Sıra değiştirme ve pasife alma yok (rapor satırları sıra numarasına bağlı; ileride gerekirse).
- **Eşleştirme kuralları:** yukarıdan aşağı denenir, ilk eşleşen kazanır; "Eşleşmedi say" kuralı aracı atlatır. "Dene" kutusu taslak kurallarla sonucu anında gösterir. "Etkisini gör" grubu değişecek ve hiçbir gruba uymayacak araçları listeler. "Kaydet ve araçlara uygula": değişenler güncellenir; uymayacak araçlar eski gruplarında kalır. "Yalnızca kaydet": sonraki aktarımlarda geçerli.
- **Prim kalemi:** yeniden adlandırma; yeni ad başka kalemdeyse ikisi birleşir (aynı araçta tutarlar toplanır), eski başlık takma ad olarak kalır ve sonraki aktarımlarda aynı kaleme gider.
- **Ay sonu kayıtları:** listelenir, geri alınabilir (silinen kaydın içeriği işlem kaydında saklanır).
- **Uygulama:** firma adı (rapor künyesi, varsayılan "Altunizade Nissan"), saklanacak otomatik yedek sayısı (5–365, varsayılan 30), hareketsizlikte oturum kapatma (dakika, 0 = kapalı).
- **Veri klasörünü taşıma:** veritabanı (VACUUM INTO), görseller ve yedekler yeni klasöre kopyalanır, `yapilandirma.json` güncellenir, uygulama yeniden başlar; eski klasöre dokunulmaz. Hedef şimdiki klasörün içinde olamaz, içinde `stok.db` olamaz. Veri klasörü eşitleme klasöründeyse (OneDrive vb.) ekranda uyarı.
- **Yedekten geri yükleme:** yedek önce denetlenir (açılıyor, bütünlük "ok", şema sürümü uygulamadan yeni değil), şimdiki hal yedeklenir, dosya değiştirilir, uygulama yeniden başlar.
- **Kullanıcı:** kullanıcı adı değiştirme (şifreyle onay), şifre değiştirme. **Şifremi unuttum:** giriş ekranında talep kodu (48 saat geçerli, ekran yeniden açılınca aynı kalır); geliştirici gizli anahtarla sıfırlama kodu üretir (Ed25519 imza); doğru kodla tek kullanıcının şifresi yenilenir, kullanıcı adı gösterilir, kod bir kez kullanılır. Hatalı kod girişleri giriş denemeleriyle aynı bekletmeye tabidir. Açık anahtar tanımlı değilse özellik kapalıdır.

## 14. Rapor çıktıları
- **Künye:** PDF'in başında logo, firma adı, "Altunizade / Bodrum stok ve satış raporu", dönem, hazırlanma tarihi-saati, hazırlayan kullanıcı; her sayfanın altında firma ve "Sayfa n / N". Excel'de her sayfanın ilk 4 satırı aynı bilgi; dosya özelliklerinde şirket ve hazırlayan.
- **Yönetici özeti:** KPI kartları (önceki kayda göre ▲/▼ fark) ve otomatik cümleler (`domain/ozet.ts`): toplamlar, karşılaştırma farkı, en çok fatura kesilen ve en çok boşta bekleyen model, öne çıkan danışmanlar (şube şube), danışmanı eşleşmeyen uyarısı.
- **Grafikler (SVG):** durum dağılımı halkası, şube karşılaştırması, model bazında durum (Altunizade/Bodrum satış-opsiyon + boşta), danışman sıralaması (Bodrum danışmanları "(Bodrum)" ekiyle); yıl sonunda aylık satış sütunları ve önceki yılın çizgisi. Excel'e "Grafikler" sayfasında görüntü olarak girer.
- **Çıktı seçenekleri:** PDF / Excel düğmesi bir panel açar: yönetici özeti, grafikler, Genel / AB / Portal tabloları, boşta tabloları, genel stok özeti, danışman özeti, stok listesi (Excel), değişim renkleri. Seçim kaydedilir. Seçilmeyen bölüm PDF'e basılmaz (ekranda görünür), Excel'e yazılmaz.
- Excel'de değişim renkleri: arttı yeşil, azaldı kırmızı, danışman hücresi değişti sarı (ekrandaki karşılaştırma seçimiyle).

## 15. Araç kaydı (ekleme, düzenleme, stok dışı, geçmiş)
Kod: `services/aracKayit.ts`, `services/aracGecmisi.ts`, ekran `AracStoku.tsx` + `AracFormu.tsx`. Migration 6.

- Yalnızca **Altunizade** araçları uygulamada eklenir / düzenlenir / stoktan çıkarılır / toplu değiştirilir. Bodrum araçları Bodrum dosyasından gelir, salt okunur.
- **Ekleme / düzenleme:** zorunlu şasi ve araç modeli; şasi büyük harfe çevrilir, iki şube genelinde benzersiz. Model grubu kuraldan bulunur; uymazsa kayıt reddedilir ("elle seçin"). "Elle seç" işaretlenirse grup elle atanır (`model_grubu_elle`): kural değişikliği ve Excel aktarımı bu grubu değiştirmez. Durum boştaysa danışman kaldırılır. Para alanları TL girilir ("1.234,56"), kuruş saklanır. Prim kalemleri satır satır; eski (yeniden adlandırılmış) kalem adları aynı kaleme gider.
- **Stok dışı:** neden (Teslim edildi / İade / Bodrum'a gitti / Diğer), tarih, not. Araç silinmez; listeye, raporlara, genel bakışa ve danışman sayılarına girmez; "Stok dışı" görünümünde listelenir, "Stoğa geri al" ile döner. Stok dışındaki aracın durumu değiştirilemez. Excel aktarımında aynı şasi yeniden gelirse araç stoğa döner ve geçmişe yazılır.
- **Toplu değişiklik:** liste görünümünde seçilen Altunizade araçlarında durum, danışman (ya da kaldırma), lokasyon tek işlemde; Bodrum ya da stok dışı araç seçimdeyse hiçbiri değişmez.
- **Alan bazında geçmiş (`arac_degisiklik`):** her alan değişikliği kim, ne zaman, kaynak (elle / toplu / Excel / Bodrum), eski → yeni (okunur değer: ad, TL). Excel ve Bodrum aktarımları da değişen alanları ve prim kalemlerini yazar. Detay panelinde son 200 kayıt.
- **Renk görseli:** model grubu + renk (renk adı Türkçe büyük harfle eşleşir) için ayrı görsel; araçta önce model + renk görseli, yoksa model görseli, o da yoksa renkli çizim. Renk listesi stoktaki araçlardan gelir.

## 16. Maliyet ve ÖTV hesabı
Kaynak: `Sade_OTV_Renkli.xlsx` (tek araçlık hesap sayfası; repoya konmaz). Eski stok Excel'indeki maliyet/marj formüllerinin yerine bu model kullanılır.
Karar (17.12.2026): stok Excel'inde AN (Toplam Prim) sütunundan sonraki hiçbir sütun kullanılmaz.
Kullanıcı cevapları (18.12.2026) ile kesinleşen kurallar:

| Girdi | Kaynak | Not |
|---|---|---|
| Nissan alış fiyatı | Fatura Tutarı (stok Excel'i G) | Ayrı alan yok |
| Distribütör katılımı | Katılım (prim) kalemleri + PO tutarı | Excel'deki AN = SUM(AA:AM) + R; uygulama kendisi toplar, elle girilmez |
| Anahtar teslim, kasko | Araçta elle | Excel'de varsa gelir; dosyada boşsa uygulamadaki değer silinmez |
| MTV | Araçta elle, zorunlu | Excel modelindeki "bandrol" da MTV'dir; ayrı bandrol yok |
| Müşavirlik | Araçta, yeni araca ayardan hazır gelir (5.150 TL) | Modeldeki B10 ("Bandrol" yazıyor) aslında müşavirlik |
| EKP | Ayar, tüm araçlarda aynı (791 TL) | Araçta girilmez |
| Perakende / bayi kalite / risturn % | Araçta, yeni araca ayardan hazır gelir (3 / 1 / 1,5) | Ayar değişse de eski araçların kârı değişmez |
| ÖTV oranı (elle) | Araçta, ticari araçta | Dilimler güncel |

MTV, müşavirlik, fatura tutarı, anahtar teslim, kasko ya da oranlardan biri boşsa hesap yapılmaz ve "… girilmedi" yazılır.
Asgari ÖTV tutarı yok: dosyadaki B16 (100.000, "varsayım") aslında son dilimin %100 oranıydı.

1. Net alış = alış − katılım
2. Asgari ÖTV matrahı = alış − min(max(katılım, 0), alış × %10) (katılımın %10'u aşan kısmı matrahtan düşmez)
3. Alış ÖTV oranı: matrah ≤ 650.000 → %70, ≤ 900.000 → %75, ≤ 1.100.000 → %80, ≤ 1.650.000 → %90, üstü %100
4. Toplam masraf = MTV + EKP + müşavirlik + kasko × noter oranı
5. Fatura bedeli = anahtar teslim − toplam masraf; satış KDV matrahı = fatura bedeli / (1 + KDV)
6. Satış ÖTV oranı = max(alış oranı, KDV matrahına göre oran); eşikler ÖTV dahil: 650.000×1,70 / 900.000×1,75 / 1.100.000×1,80 / 1.650.000×1,90
7. Geriye hesaplanan matrah = KDV matrahı / (1 + satış oranı); nihai matrah = max(asgari matrah, geriye hesaplanan)
8. Satış ÖTV = nihai matrah × oran — geçersiz (dosyada boş + kırmızı): katılım < 0 ya da > alış, fatura bedeli ≤ 0, nihai matrahın baremi oranla tutmuyor, KDV matrahı ÖTV'den küçük
9. Net satış = KDV matrahı − ÖTV; normal kâr/zarar = net satış − net alış; risturn hariç = + net alış × (perakende + bayi kalite); tüm primler dahil = + net alış × risturn (oranlar araçtan)
10. Toplam maliyet (vergili) = (net alış + asgari matrah × alış oranı) × (1 + KDV) + toplam masraf
Örnek (dosyadaki değerler, MTV 6.014, EKP 791, müşavirlik 5.150): alış 1.198.958, katılım 119.895,80, anahtar teslim 2.349.600, kasko 3.308.200 → oran %80, ÖTV 863.343,93, normal kâr 117,70, tüm primler dahil 59.466,12, toplam maliyet 2.349.345,75.

**%10 sınırı bilgisi:** fatura tutarı girildiği anda katılımın alışa oranı gösterilir: altındaysa sınıra kalan tutar, eşitse "ulaştı", aşarsa aşan tutar ve matrahta yalnızca %10'un dikkate alındığı yazılır (`katilimSiniriDurumu`).

Uygulamada: `domain/maliyet.ts` (hücre adları yorumlarda), tutarlar kuruş, ROUND = kuruşa yuvarlama (yarım sıfırdan uzağa).
- Altın test `tests/golden/maliyet.test.ts`: 245 senaryo (araç bazında farklı prim oranlarıyla) LibreOffice'te yeniden hesaplatıldı (`maliyet-excel.json`, üretim `maliyet-uret/`, uydurma veri); 16 hücrenin hepsi kuruşu kuruşuna aynı.
- Migration 8: `bandrol_kurus` → `musavirlik_kurus`; araç bazında `perakende_primi_yuzde`, `bayi_kalite_primi_yuzde`, `risturn_yuzde` (mevcut Altunizade araçlarına o anki ayar yazıldı); `alis_kurus` boş fatura tutarına kopyalandı (`alis_kurus`, `katilim_kurus`, `ekp_kurus` artık kullanılmıyor). Excel'den gelen Altunizade aracında boş müşavirlik/oranlar ayardan dolar.
- Ayarlar (`maliyet.ayarlar`): KDV, noter, %10 sınırı, dilimler, üst oran, EKP, yeni araç varsayılanları; eski kayıt `maliyetAyarlariniOku` ile çevrilir.
- Ekranlar: araç formunda "Katılım (kalemler + PO tutarı)" bölümü (toplam + %10 bilgisi) ve canlı önizleme; araç detayında katılım kalemleri, %10 bilgisi, maliyet; listede "Maliyet" sütunu (Altunizade: toplam maliyet, Bodrum: dosyadaki maliyet); Hesap ayarları'nda hesap makinesi.

### 16.1 Bodrum araç maliyeti
Bodrum dosyasındaki "ARAÇ MAALİYETİ" (T) okunur (`arac_maliyeti_kurus`); Bodrum araçlarında maliyet hesaplanmaz, bu değer gösterilir. Aralık 2026'da 51 aracın 33'ünde değer var (toplam 76.159.630 TL). "ÖTV" başlıklı Q sütunu açıklamadır (ödeme notu); nota "Açıklama: …" olarak düşer, hesaba girmez.

### 16.2 Rapordaki maliyet özeti
Aylık raporda "Maliyet özeti" (seçenek `maliyet`): şube başına stoktaki araç, maliyeti bilinen araç, toplam maliyet, boştakilerin maliyeti; Altunizade için tüm primler dahil kâr toplamı. Bilgisi eksik araçlar toplama girmez ve sayısı yazılır. Ay sonu kaydına girer (18.12.2026 öncesi kayıtlarda yok). Excel çıktısında aynı tablo ve stok listesinde "Maliyet (TL)" sütunu.
