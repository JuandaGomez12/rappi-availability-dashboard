"""Consolida los 201 CSV (formato ancho, 1 fila) en una serie por minuto -> frontend/public/data.json"""
import csv, glob, json, sys, datetime as dt, statistics as st
from collections import defaultdict
src = sys.argv[1] if len(sys.argv) > 1 else 'data_raw'
pts = {}
for f in glob.glob(src + '/*.csv'):
    with open(f, encoding='utf-8') as fh:
        r = list(csv.reader(fh))
    for h, v in zip(r[0][4:], r[1][4:]):
        if v == '':
            continue
        pts[dt.datetime.strptime(h[:24], '%a %b %d %Y %H:%M:%S')] = float(v)
mins = defaultdict(list)
for t, v in pts.items():
    mins[t.replace(second=0)].append(v)
series = [[t.strftime('%Y-%m-%dT%H:%M'), round(st.mean(v))] for t, v in sorted(mins.items())]
out = {'metric': 'synthetic_monitoring_visible_stores', 'tz': 'America/Bogota (GMT-5)',
       'raw_points': len(pts), 'granularity': '1 min (promedio de lecturas cada 10 s)', 'series': series}
json.dump(out, open('frontend/public/data.json', 'w'), separators=(',', ':'))
print(len(series), series[0], series[-1])
