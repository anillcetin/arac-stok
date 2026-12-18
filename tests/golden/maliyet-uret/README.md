# maliyet-excel.json nasıl üretilir

1. `python3 uret.py Sade_OTV_Renkli.xlsx <eski maliyet-excel.json> senaryo.xlsx` (girdiler eski dosyadan alınır, oranlar sabit tohumla rastgele)
2. `soffice --headless --calc --convert-to xlsx --outdir hesap senaryo.xlsx` (LibreOffice formülleri yeniden hesaplar)
3. `python3 oku.py hesap/senaryo.xlsx maliyet-excel.json`

Kurallar: B10 müşavirlik (dosyada "Bandrol" yazıyor), B16 asgari ÖTV = 0, B11–B13 prim oranları araç bazında.
