"""Extract a compact, nationwide travel gazetteer from swissNAMES3D 2026.

Source: https://www.swisstopo.admin.ch/en/landscape-model-swissnames3d
Use the official LV95 CSV zip and GDAL (gdaltransform in PATH):
python3 scripts/build-swiss-places.py swissnames3d_2026_2056.csv.zip assets/swiss-places-data.js
"""
import csv
import io
import json
import re
import subprocess
import sys
import unicodedata
from pathlib import Path
from zipfile import ZipFile

POINTS = {'Haltestelle Bahn': 'rail', 'Uebrige Bahnen': 'rail',
          'Grotte, Hoehle': 'poi', 'Wasserfall': 'poi', 'Aussichtspunkt': 'poi',
          'Strassenpass': 'poi'}
AREAS = {'See': 'poi', 'Historisches Areal': 'poi', 'Flughafenareal': 'poi',
         'Haupttal': 'poi', 'Massiv': 'poi'}
SMALL = {'< 20', '20 bis 49', '50 bis 99'}
# These are public landmarks or alternate public place names, not trips.
# A supplied east/north pair disambiguates identically-named official features.
FAVOURITES = [
    ('Genève-Aéroport', 'Haltestelle Bahn', None, ['Geneva Airport', 'Geneva International Airport', 'Geneva Cointrin Airport', 'GVA']),
    ('Zürich Flughafen', 'Haltestelle Bahn', None, ['Zurich Airport', 'Zürich Kloten Airport', 'ZRH']),
    ('Vevey-Marché (lac)', 'Haltestelle Schiff', None, ['Vevey promenade', 'Vevey lakeside promenade']),
    ('Montreux (lac)', 'Haltestelle Schiff', None, ['Montreux promenade', 'Montreux lakeside promenade']),
    ('Lauterbrunnental', 'Tal', None, ['Lauterbrunnen Valley']),
    ('Château de Chillon', 'Historisches Areal', None, ['Chillon Castle']),
    ('Chexbres-Village', 'Haltestelle Bahn', None, ['Lavaux Vineyards', 'Chexbres Viewpoint']),
    ('Rochers de Naye', 'Hauptgipfel', None, ['Rochers-de-Naye']),
    ('Jungfraujoch', 'Haltestelle Bahn', None, ['Top of Europe']),
    ('Blausee', 'See', (2617352, 1153485), ['Blausee Kandergrund', 'Blausee Nature Park']),
    ('Oeschinensee', 'See', None, ['Lake Oeschinen']),
    ('St. Beatus-Höhlen', 'Grotte, Hoehle', None, ['St Beatus Caves', 'Beatus Caves']),
    ('Harder Kulm', 'Aussichtspunkt', None, []),
    ('Staubbachfall', 'Wasserfall', (2635749, 1159922), ['Staubbach Falls', 'Staubbach Waterfall']),
    ('Trümmelbach', 'Ort', (2636300, 1157973), ['Trummelbach Falls', 'Trümmelbachfälle']),
    ('Grindelwald Terminal', 'Haltestelle Bahn', None, []),
    ('First (Grindelwald)', 'Uebrige Bahnen', None, ['Grindelwald First', 'First Cliff Walk']),
    ('Gletscherschlucht', 'Abbauareal', (2646473, 1162770), ['Grindelwald Glacier Canyon']),
    ('Kapellbrücke', 'Historisches Areal', None, ['Chapel Bridge']),
    ('Luzern', 'Ort', None, ['Lucerne']),
    ('Vierwaldstättersee', 'See', None, ['Lake Lucerne']),
    ('Pilatus Kulm', 'Uebrige Bahnen', None, ['Mount Pilatus']),
    ('Bürgenstock Resort', 'Haltestelle Bahn', None, []),
    ('Aareschlucht West', 'Haltestelle Bahn', None, ['Aare Gorge', 'Aareschlucht']),
    ('Reichenbachfall', 'Haltestelle Bahn', None, ['Reichenbach Falls']),
    ('Rosenlaui', 'Ort', (2654749, 1170120), ['Rosenlaui Glacier Gorge']),
    ('Giessbachfälle', 'Wasserfall', (2644735, 1175954), ['Giessbach Falls']),
    ('Brienzersee', 'See', None, ['Lake Brienz']),
    ('Gruyères', 'Ort', None, ['Gruyeres Medieval Village']),
]

def fold(value):
    value = ''.join(letter for letter in unicodedata.normalize('NFKD',value.lower())
                    if not unicodedata.combining(letter))
    return re.sub(r'[W_]+', ' ', value).strip()


def main(zip_path, output):
    rows = {}
    catalogue = {}
    fav = {(fold(name), kind): (coords, [name, *aliases]) for name,kind,coords,aliases in FAVOURITES}
    with ZipFile(zip_path) as archive:
        for layer, types in [('PKT', POINTS), ('PLY', AREAS)]:
            with archive.open('swissNAMES3D_'+layer+'.csv') as source:
                for item in csv.DictReader(io.TextIOWrapper(source, encoding='utf-8-sig'), delimiter=';'):
                    name, kind = item['NAME'], item['OBJEKTART']
                    key = fold(name)
                    category = types.get(kind)
                    if layer == 'PKT' and kind == 'Ort' and item['EINWOHNERKATEGORIE'] not in SMALL:
                        category = 'town'
                    if not category and (key,kind) not in fav:
                        continue
                    en = int(item['E']), int(item['N'])
                    if category and key:
                        rows[(key,category,en[0],en[1])] = name
                    value = fav.get((key,kind))
                    if value and (value[0] is None or en == value[0]):
                        # Airport, station, historic and named-area anchors are the exact
                        # matching source. A settlement's official label point is only context.
                        catalogue.setdefault((key,kind),set()).add(en)
    candidates = []
    groups = {}
    for row in sorted(rows):
        key,kind,east,north = row
        previous = groups.setdefault((key,kind), [])
        if any((east-x)**2+(north-y)**2 <= 275**2 for x,y in previous):
            continue
        previous.append((east,north))
        candidates.append(row)
    picks = []
    for id, (expected, names) in fav.items():
        points = sorted(catalogue.get(id, []))
        if not points:
            print('Not found:', id, file=sys.stderr)
            continue
        if any((a[0]-b[0])**2+(a[1]-b[1])**2>1000**2 for a in points for b in points):
            print('Ambiguous:', id, file=sys.stderr)
            continue
        picks.append((names,points[0]))
    coords = [row[2:] for row in candidates]+[p for _,p in picks]
    xy = ''.join('%s %s\n'%point for point in coords)
    process = subprocess.run(['gdaltransform','-s_srs','EPSG:2056','-t_srs','EPSG:4326'],
                             input=xy, capture_output=True, text=True, check=True)
    def read(line):
        x,y,*_=line.split()
        return [round(float(y),5),round(float(x),5)]
    transformed = [read(line) for line in process.stdout.splitlines()]
    assert len(coords)==len(transformed)
    # Normalized keys are enough for machine matching; the itineraries retain
    # their original, user-facing spelling and labels.
    index = [[key,kind,*point] for (key,kind,*_),point in zip(candidates,transformed)]
    aliases = [[names[0],list(dict.fromkeys(fold(n) for n in names)),*point]
               for (names,_),point in zip(picks,transformed[len(candidates):])]
    compact = lambda data: json.dumps(data,ensure_ascii=False,separators=(',',':'))
    output.write_text('// Generated from swissNAMES3D 2026 (© swisstopo). Do not edit.\n'
                       'export const entries='+compact(index)+';\n'
                       'export const aliases='+compact(aliases)+';\n')
    print(len(index),'places;',len(aliases),'landmark names and aliases')

if __name__ == '__main__':
    main(sys.argv[1],Path(sys.argv[2]))
