"""Builds public/data/vachanamrut.json from the paramrut corpus (original Gujarati, public domain).
Usage: python3 scripts/build-data.py path/to/paramrut/data/vachanamrut.json"""
import json, sys
SECTIONS = {'GP':('Gadhada I','GI'),'S':('Sarangpur','S'),'K':('Kariyani','K'),'L':('Loya','L'),'P':('Panchala','P'),
            'GM':('Gadhada II','GII'),'V':('Vartal','V'),'A':('Amdavad','A'),'GA':('Gadhada III','GIII'),'J':('Jetalpur','J'),'KB':('Additional','X')}
out = []
for x in json.load(open(sys.argv[1], encoding='utf-8')):
    if x['id'] is None or x['section_code'] not in SECTIONS: continue
    sec, ab = SECTIONS[x['section_code']]
    t = x['title_gu'] or ''
    title = t.split(':', 1)[1].strip() if ':' in t else (t.split(' - ', 1)[1].strip() if ' - ' in t else x['name_gu'])
    out.append(dict(id=x['id'], code=f"{ab}-{x['number']}", section=sec, number=x['number'], title=title, date=x['date'], text=x['text'].strip()))
json.dump(out, open('public/data/vachanamrut.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(out), 'vachanamruts')
