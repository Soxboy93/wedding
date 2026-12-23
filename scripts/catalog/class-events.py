#!/usr/bin/env python3
"""Turns the extracted Class Events 2026 text and the 3D specs into public/ballroom/js/catalog-class.js.
usage: class-events.py ce_text.json ce_spec.txt out.js"""
import json, re, sys
T = json.load(open(sys.argv[1])); out = []; cat = base = ''
OV = {30: 'Vintage Chair with Rattan Seat & Back', 31: 'Victoria Chair with Padded Back and Seat', 62: 'Riviera Chair with Rattan Back & Seat', 63: 'Riviera Black Chair with Rattan Back & Seat', 102: 'Vintage Stool with Rattan Seat and Back', 137: 'Rectangle Ivory Table with Mirror Top & Cylindrical Bases', 207: 'Oval Table With Black Glass Top', 208: 'Oval Table With White Glass Top', 209: 'Oval Table With Mirror Top', 374: 'Small Oak Wood Seat', 446: 'Brown Wood Box With Burlap Seat', 519: 'Bistro Table With White Vintage Base', 520: 'Bistro Table With Decorative Black Base', 521: 'Bistro Table With Matte Black Base', 610: 'Rough Diamond Glass Set', 611: 'Triangular Edge Glass Set', 612: 'Embossed Floral Drinking Glass Set', 613: 'Crystal Glass Set I', 614: 'Crystal Glass Set II', 650: 'Ribbed Blue Glass Cup, Short Stem', 651: 'Ribbed Green Glass Cup, Short Stem', 652: 'Ribbed Clear Glass Cup, Short Stem', 666: 'White Wood Bar (modular)', 699: 'Round Tablecloth', 715: 'Brown Wood Barrels', 660: 'White Wood Oval or Circular Bar'}
QT = {715: 24, 610: 450, 611: 780, 612: 360, 613: 580, 614: 640}
def clean(n):
    n = re.sub(r'Sliver', 'Silver', n); n = re.sub(r"Shelf's", 'Shelves', n)
    n = re.sub(r'Each Couch.*|\d+ Pieces.*|Multiple Sizes.*|\|', '', n)
    return re.sub(r'\s+', ' ', n).replace('( ', '(').replace(' )', ')').strip(' -–,')
for line in open(sys.argv[2]):
    line = line.strip()
    if not line: continue
    if line[0] == '@': cat, _, base = line[1:].partition(' '); out.append(f"@{cat} {base}".strip()); continue
    no, _, spec = line.partition(' '); n = int(no); r = T[no]
    q = QT.get(n) or (int(re.sub(r'\D', '', str(r['q']))) if r['q'] and re.search(r'\d', str(r['q'])) else '')
    out.append(f"{no}|{OV.get(n) or clean(r['n'])}|{q}|{spec}")
body = '\n'.join(out).replace('\\', '\\\\').replace('`', "'")
open(sys.argv[3], 'w').write("// Class Events 2026: product number | name | how many they stock | 3D options.\n// Made by scripts/catalog/class-events.py from the catalogue's own text; @ lines start a category with its defaults.\nexport const CLASS_EVENTS = `\n" + body + "\n`;\n")
miss = [k for k in T if not any(o.startswith(k + '|') for o in out)]; print(len([o for o in out if o[0] != '@']), 'rows; missing', miss)
