# Açık Sorular — Stok Excel'i

Bu sorular `1-ALTUNİZADE_STOK.xlsm` dosyasını kullanan ekibe sorulacak.
Satır numaraları **2026 ARALIK STOK** sayfasına aittir. Cevaplar gelince `IS-KURALLARI.md` Bölüm 10 kapatılır.

| # | Soru | Örnek satırlar | Cevap |
|---|---|---|---|
| 1 | Sayfada iki araç bölümü var: üstte (satır 3–139) çoğu "DEVİR" olan 57 araç, altta (satır 152–336) "DÜŞÜM ARAÇLARI" başlıklı 173 araç. İkisinin farkı nedir? Ortadaki "Aylık Stok Yönetim Paneli" (tahsis, animasyon, toplam stok adetleri) sadece üst bölümü sayıyor; bu bilerek mi? | 140–150 | |
| 2 | "Toplam Prim" sütunu (AN) çoğu satırda *prim kalemleri + PO tutarı*. Bazı satırlarda farklı: bir prim kalemi iki kez ekleniyor ya da PO tutarı hiç eklenmiyor. Doğrusu her zaman *prim kalemleri + PO tutarı* mı? | iki kez: 170–174 · PO eksik: 260, 290, 291, 293 | |
| 3 | Gizli hesap sütunlarından AP çoğu satırda *toplam prim − %10'luk prim*, bazı satırlarda tersi. Bu fark maliyeti değiştiriyor. Doğrusu hangisi? | 37, 38, 40, 41 | |
| 4 | Marj tutarı (AZ) çoğu satırda *matrah × marj %*, bazı satırlarda *fatura tutarı × marj %*. Hangisi doğru? | 133, 158, 159, 160 | |
| 5 | Müşavirlik/EKP/bandrol/noter harcında sabit tutar araca göre değişiyor: 9.292, 11.855 (X-Trail, bazı Qashqai Platinum), 19.817 (Primastar). Hangi araca hangi tutar uygulanır? | 120, 121, 133, 306 | |
| 6 | ÖTV oranı normalde matraha göre otomatik (%70 / %75 / %80 / %90 / %100). Bazı satırlarda elle girilmiş: Townstar ve Primastar Panelvan %4, Primastar Combi %15, 4 adet Qashqai Skypack %80. Ticari araçların oranı her zaman sabit mi? Dilimler güncel mi? | 70–73, 133, 330, 332, 334, 335 | |
| 7 | M, N, O sütunlarındaki fiyatlar (bin TL) neyi gösteriyor? Başlıkları bloklara göre değişiyor (Hemen Tescil, Peşin, Aksesuarsız, "7 Aralık başlamalı", Kredili fiyat). O sütunu N'nin 75 ya da 125 fazlası; bu fark neye göre? | 151, 152 | |
| 8 | AA–AM arasındaki prim sütunlarının bir kısmının başlığı her ay değişiyor ("Aralık performans", "Kasım performans"…). Her ay yeni kalemler bu şekilde mi eklenecek? | 1. satır | |
| 9 | Bodrum dosyasında "ÖTV" başlıklı Q sütununda ödeme notuna benzeyen değerler var ("60.000 / 13.12.2026"). Bu sütun neyi tutuyor? | ARALIK-2026: 31–35 | |
| 10 | Bodrum dosyasındaki "Araç Maliyeti" (T) uygulamada gösterilsin ya da raporlansın mı? | ARALIK-2026: 22–23 | |
| 11 | Ay sayfasındaki kırmızı (fatura) araçlar yalnızca o ayın satışı mı? Teslim edilmeyen faturalı araç sonraki ayın sayfasında da kırmızı kalıyor mu? (Yıl sonu satış toplamı buna göre hesaplanıyor.) | — | |

## Durum (18.12.2026) — tüm sorular kapandı
- 2, 3, 4, 5: AN'den sonraki sütunlar kullanılmıyor; hesap `Sade_OTV_Renkli.xlsx` modeliyle (IS-KURALLARI §16).
- 1: Üst bölüm (devir) o ay alınıp sonraki aya devreden araçlar, alt bölüm (düşüm) sonra satılacak araçlar; panelin yalnızca üst bölümü sayması bilerek.
- 6: Ticari araç ÖTV oranı araçta elle; dilimler güncel.
- 7, 8: Rapor ve hesaba etkisi yok; fiyat sütunları ve prim başlıkları olduğu gibi okunur.
- 9: Bodrum "ÖTV" sütunu açıklama; hesaba girmez. 10: Bodrum araç maliyeti gösterilir ve raporlanır (§16.1–16.2).
- 11: Kırmızı (faturalı) araç yalnızca o ayın satışıdır; sonraki ayın sayfasında kırmızı kalmaz.
- Maliyet girdileri: alış = Fatura Tutarı (G), katılım = AN (kalemler + PO), anahtar teslim / kasko / MTV / prim oranları araçta elle, EKP sabit, müşavirlik 5.150 TL varsayılan, asgari ÖTV yok (§16).
