# Tasarım

Taslak: https://claude.ai/artifact/KEk2mwsqjgoNDfQZHzFpJK — **"Hibrit (seçilen)"** sayfası esas.
"Klasik" ve "Modern" sayfaları referans olarak durur.

## Yön
- Klasik versiyonun sadeliği ve okunur tabloları + modern versiyonun yuvarlak kartları, durum halkası, danışman sıralaması.
- Az ama anlamlı grafik: ekran başına en fazla 2–3 grafik. Model haritası (treemap) ve küçük halkalar kullanılmaz.
- Açık tema varsayılan; koyu tema tek tıkla (üst çubuk) ve ayarlardan. Seçim hatırlanır. PDF her zaman açık temada basılır.
- Renk dili Excel ile aynı: kırmızı = satış, sarı = opsiyon, yeşil = boşta. Kullanıcı alışkanlığı korunur.

## Renkler
| Token | Açık | Koyu |
|---|---|---|
| bg | #F3F5F8 | #121722 |
| card | #FFFFFF | #1A2130 |
| border | #E4E8EF | #283143 |
| text | #101828 | #E8EDF4 |
| muted | #5B6576 | #98A3B6 |
| accent | #3B6EF5 | #5B85FF |
| nav aktif zemin / yazı | #EEF3FF / #1D4ED8 | #243049 / #FFFFFF |
| satış | #EF4F55 | #EF4F55 |
| opsiyon | #F5B400 | #F5B400 |
| boşta | #22A565 | #22A565 |

Şube ayrımı grafiklerde aynı rengin açık (Altunizade) ve koyu/soluk (Bodrum) tonuyla gösterilir.

## Tipografi ve biçim
- Metin: Inter. Büyük rakamlar: Space Grotesk. Fontlar uygulamaya gömülür (internet gerekmez).
- Kart köşe yarıçapı 20 px, düğme 12–14 px. Dokunma alanı en az 40 px.
- Sayı biçimi Türkçe (1.234,56), tarih gg.aa.yyyy.

## Ekranlar
1. **Giriş** — kullanıcı adı/şifre, son yedek bilgisi, sürüm ve geliştirici künyesi.
2. **Genel Bakış** — durum halkası + satış/opsiyon/boşta kartları (şube kırılımlı), model bazında durum çubukları, danışman sıralaması, veri kontrolü.
3. **Araç Stoku** — liste ve görselli kart görünümü, filtreler (şube, durum, kanal, arama), sağda detay paneli (görsel, durum değiştirme, durum geçmişi).
4. **Raporlar** — Aylık / Yıl sonu sekmesi; dönem (güncel ya da kapatılmış ay) ve karşılaştırma seçimi; KPI kartları (önceki kayda göre fark), model bazında satış/opsiyon çubuğu (şube tonlarıyla), Genel/AB/Portal tablosu, boşta tabloları, genel stok ve danışman özeti; "Ayı kapat", PDF, Excel. Yıl sonu: aylık satış sütun grafiği, ay sonu tablosu, model ve danışman yıllık satışı. Değişim renkleri: arttı yeşil, azaldı kırmızı, danışman hücresi değişti sarı. PDF her zaman açık temada; menü ve düğmeler basılmaz, üç kanal tablosu da basılır.
5. **Excel Aktarım** — şablon indirme, yükleme, önizleme ve hata listesi (atlanan kayıtlar).
6. **Bodrum Okuma** — dosya yolu, son okuma, okunan/atlanan kayıtlar.
7. **Araç Görselleri** — model grubu + paket + renk eşleştirmesiyle görsel yükleme.
8. **Tanımlar ve Ayarlar** — danışmanlar, model eşleştirme kuralları, ÖTV dilimleri, veri klasörü, tema, kullanıcı/şifre.

## Logo
Kare zemin (vurgu rengi) üzerinde perspektifte uzanan beyaz bir yol "A" harfini oluşturur; ortada sarı şerit çizgileri. Yazı: "Altunizade" kalın + "Stok" soluk, altında "Nissan · 2 şube". Bileşen: `bilesenler/ui.tsx` → `Logo`, `LogoYazi`. Üretici markasının logosu kullanılmaz.

## Künye
Menünün altında ve giriş ekranında künye bulunur: "v{sürüm} · Geliştiren: {ad soyad}" ve "İş kuralları: {ad soyad}" (metinler `src/shared/sabitler.ts` içinde: `GELISTIREN`, `IS_KURALLARI`).
