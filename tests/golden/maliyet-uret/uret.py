# Sade_OTV_Renkli.xlsx hesap sayfasını senaryo başına bir sayfaya kopyalar, girdileri yazar.
# B10 = müşavirlik (dosyada "Bandrol" yazıyor), B16 (asgari ÖTV) = 0, B11-B13 senaryoya göre.
import json, random, sys, openpyxl
kaynak, eski_json, cikti = sys.argv[1:4]
eski = json.load(open(eski_json))
random.seed(20261218)
oranlar = [0, 0.005, 0.01, 0.015, 0.02, 0.03, 0.035, 0.05]
wb = openpyxl.load_workbook(kaynak)
ana = wb['Hesaplama']
senaryolar = []
for i, k in enumerate(eski):
    g = dict(k['girdi'])
    g['musavirlik'] = g.pop('bandrol')
    g['perakende'] = random.choice(oranlar) if i else 0.03
    g['bayi'] = random.choice(oranlar) if i else 0.01
    g['risturn'] = random.choice(oranlar) if i else 0.015
    ws = wb.copy_worksheet(ana); ws.title = f'S{i}'
    for hucre, d in [('B4', g['alis']), ('B5', g['katilim']), ('B6', g['at']), ('B7', g['kasko']), ('B8', g['mtv']),
                     ('B9', g['ekp']), ('B10', g['musavirlik']), ('B11', g['perakende']), ('B12', g['bayi']),
                     ('B13', g['risturn']), ('B16', 0)]:
        ws[hucre] = d
    senaryolar.append(g)
wb.save(cikti)
json.dump(senaryolar, open('girdiler.json', 'w'))
