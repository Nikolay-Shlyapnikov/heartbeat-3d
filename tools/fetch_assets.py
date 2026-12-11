"""Downloads the CC0 assets used by the film from Poly Haven (polyhaven.com, CC0) and
the MIT water normal map from the three.js examples. Run: python tools/fetch_assets.py [--dry]
Files go to public/media/. Already downloaded files are skipped."""
import json
import os
import sys
import urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'media')
API = 'https://api.polyhaven.com/files/'
UA = {'User-Agent': 'heartbeat-3d-asset-fetcher'}

# texture sets: id -> resolution
TEXTURES = {
    'rusty_metal_02': '1k',         # rebar
    'marble_01': '1k',              # columns, mouldings
    'concrete_wall_008': '2k',      # the letter G, graffiti wall
    'concrete_floor_02': '1k',      # plazas / studio floor
    'leafy_grass': '2k',            # autumn meadow around the pavilion
}
MAPS = {'diff': 'Diffuse', 'nor_gl': 'nor_gl', 'arm': 'arm'}
HDRIS = {
    'mossy_forest': '2k',
    'zwinger_night': '2k',          # cathedral at night: lighting + reflections
    'eilenriede_park': '2k',        # autumn park for the parametric pavilion
}
MODELS = {
}
THREE_MODELS = []
EARTH = {'earth_day_4096.jpg': 'day.jpg', 'earth_night_4096.jpg': 'night.jpg',
         'earth_bump_roughness_clouds_4096.jpg': 'brc.jpg'}  # brc: R bump, G roughness, B clouds
# photographic backplates: a crop of the HDRI's tonemapped 8k panorama (equirect pixels x0, y0, x1, y1).
# The page reprojects it with the real camera, so it keeps correct perspective and parallax.
PLATES = {
    'zwinger_night': (0, 500, 8192, 2300),
    'mossy_forest': (2300, 1100, 5900, 3300),
    'eilenriede_park': (0, 600, 8192, 2600),
}
THREE_URL = 'https://raw.githubusercontent.com/mrdoob/three.js/r170/examples/models/gltf/'


def get_json(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
        return json.load(r)


def plan():
    jobs = []  # (url, dest, size)
    for tid, res in TEXTURES.items():
        files = get_json(API + tid)
        for short, key in MAPS.items():
            f = files[key][res]['jpg']
            jobs.append((f['url'], f'textures/{tid}/{short}.jpg', f['size']))
    for hid, res in HDRIS.items():
        files = get_json(API + hid)
        f = files['hdri'][res]['hdr']
        jobs.append((f['url'], f'hdri/{hid}.hdr', f['size']))
    for mid, res in MODELS.items():
        g = get_json(API + mid)['gltf'][res]['gltf']
        jobs.append((g['url'], f'models/{mid}/{mid}.gltf', g['size']))
        for rel, inc in g.get('include', {}).items():
            jobs.append((inc['url'], f'models/{mid}/{rel}', inc['size']))
    for name in THREE_MODELS:
        jobs.append((THREE_URL + name, f'models/three/{name}', None))
    jobs.append((THREE_URL.replace('models/gltf/', 'textures/') + 'waternormals.jpg', 'textures/water/waternormals.jpg', None))
    # Earth (NASA Blue Marble / Black Marble derivatives shipped with the three.js examples)
    planets = THREE_URL.replace('models/gltf/', 'textures/planets/')
    for src, dst in EARTH.items():
        jobs.append((planets + src, f'textures/earth/{dst}', None))
    return jobs


def make_plates(dry):
    for pid, box in PLATES.items():
        dest = os.path.join(ROOT, 'plates', f'{pid}.jpg')
        if dry or os.path.exists(dest):
            print('plate', pid, 'skip' if not dry else box)
            continue
        from PIL import Image  # pip install pillow
        Image.MAX_IMAGE_PIXELS = None
        url = get_json(API + pid)['tonemapped']['url']
        tmp = dest + '.full.jpg'
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=300) as r, open(tmp, 'wb') as out:
            out.write(r.read())
        Image.open(tmp).crop(box).save(dest, quality=86, optimize=True, progressive=True)
        os.remove(tmp)
        print('ok plate', pid)


def main():
    dry = '--dry' in sys.argv
    jobs = plan()
    total = sum(s or 0 for _, _, s in jobs)
    for url, dest, size in jobs:
        print(f'{(size or 0) / 1e6:7.2f} MB  {dest}')
    print(f'total ~{total / 1e6:.1f} MB (+ water normals)')
    if dry:
        return
    for url, dest, _ in jobs:
        path = os.path.join(ROOT, dest)
        if os.path.exists(path):
            continue
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r, open(path, 'wb') as out:
            out.write(r.read())
        print('ok', dest)
    make_plates(False)


if __name__ == '__main__':
    main()
