import json, sys, openpyxl
wb = openpyxl.load_workbook(sys.argv[1], data_only=True)
g = json.load(open('girdiler.json'))
out = []
for i, gi in enumerate(g):
    ws = wb[f'S{i}']
    ex = {f'E{r}': ws[f'E{r}'].value for r in list(range(4, 13)) + [14, 15, 16, 17, 18, 19, 20]}
    out.append({'girdi': gi, 'excel': ex})
json.dump(out, open(sys.argv[2], 'w'), ensure_ascii=False)
print(len(out), sum(1 for o in out if o['excel']['E14'] in (None, '')))
