"""Build the small public-domain overview from Natural Earth vector v5.1.2.

Inputs (from the release's geojson directory): ne_50m_land.geojson,
ne_10m_lakes.geojson, and ne_10m_populated_places_simple.geojson.
Run: python3 scripts/build-atlas.py INPUT_DIRECTORY assets/atlas/overview.json
"""
import json
import sys
from pathlib import Path


def simplify(points, tolerance):
    """Retain endpoints and points beyond the Douglas-Peucker tolerance."""
    if len(points) <= 2:
        return points
    x, y = points[0]
    dx, dy = points[-1][0] - x, points[-1][1] - y
    length = dx * dx + dy * dy
    furthest = tolerance * tolerance
    split = None
    for index, (px, py) in enumerate(points[1:-1], 1):
        t = max(0, min(1, ((px - x) * dx + (py - y) * dy) / length)) if length else 0
        dist = (px - x - t * dx) ** 2 + (py - y - t * dy) ** 2
        if dist > furthest:
            furthest, split = dist, index
    if split is None:
        return [points[0], points[-1]]
    return simplify(points[:split + 1], tolerance)[:-1] + simplify(points[split:], tolerance)


def pack(points):
    """Delta-encode lon/lat at 0.001° in signed 5-bit chunks (ASCII 63–126)."""
    out, previous = [], [0, 0]
    for pair in points:
        for axis, value in enumerate(pair):
            value = round(value * 1000)
            delta, previous[axis] = value - previous[axis], value
            n = (delta << 1) if delta >= 0 else ((-delta << 1) - 1)
            while n >= 32:
                out.append(chr((n & 31) + 95))
                n >>= 5
            out.append(chr(n + 63))
    return ''.join(out)


def ring(points, tolerance):
    reduced = simplify(points, tolerance)
    # An overview still has small islands. Keep their actual outlines if
    # simplification would otherwise collapse the ring.
    return pack(reduced if len(reduced) >= 4 else points)


def polygons(features, tolerance):
    result = []
    for entry in features:
        geometry = entry['geometry']
        if geometry['type'] not in ('Polygon', 'MultiPolygon'):
            raise ValueError('Unexpected Natural Earth geometry')
        parts = geometry['coordinates'] if geometry['type'] == 'MultiPolygon' else [geometry['coordinates']]
        result.extend([ring(outline, tolerance) for outline in part] for part in parts)
    return result


def main(source, output):
    def read(layer):
        return json.loads((source / ('ne_' + layer + '.geojson')).read_text())['features']

    land = polygons(read('50m_land'), .035)
    lakes = polygons([item for item in read('10m_lakes') if item['properties']['scalerank'] <= 5], .005)
    places = []
    for item in read('10m_populated_places_simple'):
        p = item['properties']
        rank, population = p['scalerank'], p['pop_max'] or 0
        if rank > 6 and population < 100000:
            continue
        x, y = item['geometry']['coordinates']
        places.append([round(x, 3), round(y, 3), p['name'], rank])
    places.sort(key=lambda row: row[3])
    data = {'land': land, 'lakes': lakes, 'places': places}
    output.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n')


if __name__ == '__main__':
    main(Path(sys.argv[1]), Path(sys.argv[2]))
