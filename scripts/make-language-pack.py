"""Write a versioned offline language pack from edited JSON catalogs."""
import argparse
import importlib.util
import json
import os
import tempfile
from collections import Counter
from pathlib import Path

spec = importlib.util.spec_from_file_location('checks', Path(__file__).with_name('check-locales.py'))
checks = importlib.util.module_from_spec(spec)
spec.loader.exec_module(checks)


def make_pack(edited: Path):
    rows = []
    for lang in checks.LANGS:
        filename = lang + '.json'
        reference = json.loads((checks.ROOT / 'src/shared/locales' / filename).read_text('utf-8'))
        catalog = json.loads((edited / filename).read_text('utf-8'), object_pairs_hook=checks.unique_pairs)
        if reference.keys() != catalog.keys():
            raise ValueError(f'{lang}: catalog keys differ from this version')
        for key, text in catalog.items():
            if not isinstance(text, str) or not text.strip() or len(text.encode('utf-16-le')) // 2 > 8192:
                raise ValueError(f'{lang}.{key}: invalid text')
            if '\ufffd' in text or any(ord(c) < 32 and c not in '\t\n\r' for c in text):
                raise ValueError(f'{lang}.{key}: invalid character')
            if Counter(checks.TOKEN.findall(text)) != Counter(checks.TOKEN.findall(reference[key])):
                raise ValueError(f'{lang}.{key}: different placeholders')
            if text != reference[key]:
                rows.append([lang, key, text])
    return [1, rows]


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('edited', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    data = json.dumps(make_pack(args.edited), ensure_ascii=False).encode('utf-8')
    if len(data) > 1024 * 1024:
        parser.error('pack exceeds 1 MiB')
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=args.output.parent, delete=False) as tmp:
        tmp.write(data)
    try:
        os.replace(tmp.name, args.output)
    finally:
        Path(tmp.name).unlink(missing_ok=True)
