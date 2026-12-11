"""Validate the four Filoteca catalogs. Run from any directory with Python 3."""
import json
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LANGS = ('es', 'en', 'pt', 'it')
TOKEN = re.compile(r'\{(\w+)\}')


def unique_pairs(items):
    result = {}
    for key, value in items:
        if key in result:
            raise ValueError(f'Duplicate key: {key}')
        result[key] = value
    return result


def main():
    catalogs = {}
    for language in LANGS:
        path = ROOT / 'src/shared/locales' / f'{language}.json'
        catalog = json.loads(path.read_text(encoding='utf-8'), object_pairs_hook=unique_pairs)
        for key, text in catalog.items():
            if not isinstance(text, str) or not text.strip() or '\ufffd' in text or '${' in text:
                raise ValueError(f'Invalid text at {language}.{key}')
        catalogs[language] = catalog

    base = catalogs['es']
    for language, catalog in catalogs.items():
        differences = set(base) ^ set(catalog)
        if differences:
            raise ValueError(f'{language}: missing or extra keys: {sorted(differences)}')
        for key in base:
            if Counter(TOKEN.findall(base[key])) != Counter(TOKEN.findall(catalog[key])):
                raise ValueError(f'{language}.{key}: placeholder mismatch')

    for folder in ('src', 'electron'):
        for path in (ROOT / folder).rglob('*.ts*'):
            text = path.read_text(encoding='utf-8')
            for target in re.findall(r"""(?:from\s+|import\s*\(\s*)['"](\.[^'"]+)['"]""", text):
                source = path.parent / target
                choices = [source, Path(str(source) + '.ts'), Path(str(source) + '.tsx'), source / 'index.ts']
                if not any(choice.is_file() for choice in choices):
                    raise ValueError(f'{path}: unresolved relative import {target}')
            for key in re.findall(r"(?:\bmessage|\bt|\blocalizedValues)\(\s*'([^']+)'", text):
                if key not in base:
                    raise ValueError(f'{path}:{key}: unknown key')
            if 'return__floc' in text:
                raise ValueError(f'{path}: malformed Restock return')
    terms = {'it': 'Riapprovvigionamento', 'en': 'Restock'}
    for language, expected in terms.items():
        if catalogs[language]['tabReplenish'] != expected:
            raise ValueError(f'{language}: inconsistent Restock terminology')
        candidates = [k for k in base if base[k] == catalogs[language][k] and
                      re.search(r'[a-zA-Z]{3}', base[k])]
        print(f'{language}: {len(candidates)} exact Spanish matches for editorial review: ' + ', '.join(candidates))
    print(f'{len(base)} valid keys in each of {len(LANGS)} catalogs')


if __name__ == '__main__':
    main()
