#!/usr/bin/env python3
"""
Simple model presence/weights manifest checker for TF.js model.json
Run inside `browser-extension/` to validate `model/model.json` exists and list weight shards.
"""
import json
from pathlib import Path
import sys

MODEL = Path('model/model.json')

def main():
    if not MODEL.exists():
        print('model/model.json not found. Place your TF.js converted model at model/model.json')
        sys.exit(1)

    data = json.loads(MODEL.read_text())
    wm = data.get('weightsManifest')
    if not wm:
        print('No weightsManifest found inside model.json — verify conversion output.')
        sys.exit(1)

    print('model/model.json found')
    print('\nWeights manifest:')
    for i, group in enumerate(wm):
        print(f'  Group {i}:')
        paths = group.get('paths', [])
        if paths:
            for p in paths:
                print(f'    - {p}')
        else:
            print('    (no paths)')
        names = group.get('weights', [])
        for w in names:
            name = w.get('name')
            shape = w.get('shape')
            dtype = w.get('dtype')
            print(f"      weight: {name}, shape={shape}, dtype={dtype}")

    print('\nCheck that the listed shard files exist in model/ directory.')

if __name__ == '__main__':
    main()
