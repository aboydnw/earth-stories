"""Extract the bundled example from the public Movebank GPS ZIP.

Usage: python3 scripts/prepare-stork-example.py /path/to/gps.csv.zip
Downloads are intentionally separate; no runtime upstream checkout is needed.
Public source and original archive URL are recorded in provenance.json.
"""
import csv
from datetime import datetime, timezone
import hashlib
import io
import json
import math
from pathlib import Path
import sys
import zipfile

archive = Path(sys.argv[1])
rows = []
with zipfile.ZipFile(archive) as zipped:
    name = next(n for n in zipped.namelist() if n.endswith('.csv') and not n.startswith('__MACOSX/'))
    with io.TextIOWrapper(zipped.open(name), encoding='utf-8-sig') as stream:
        for row in csv.DictReader(stream):
            if row['tag-local-identifier'] != '8048' or row['visible'] != 'true':
                continue
            try:
                lon, lat = float(row['location-long']), float(row['location-lat'])
                timestamp = datetime.fromisoformat(row['timestamp']).replace(tzinfo=timezone.utc).timestamp()
                if math.isfinite(lon) and math.isfinite(lat) and -180 <= lon <= 180 and -90 <= lat <= 90:
                    rows.append((timestamp, lon, lat))
            except (ValueError, TypeError):
                continue
rows = sorted(set(rows))
if not rows:
    raise ValueError('No valid Ursula GPS fixes found')
selected = rows[::10]
if selected[-1] != rows[-1]:
    selected.append(rows[-1])
output = Path(__file__).resolve().parents[1] / 'apps/local-service/src/example-assets/example-storks-year'
output.mkdir(parents=True, exist_ok=True)
track = {'tracks': [{'path': [[x, y] for _, x, y in selected], 'timestamps': [t for t, _, _ in selected]}]}
payload = json.dumps(track, separators=(',', ':')) + '\n'
(output / 'stork-track.json').write_text(payload)
iso = lambda row: datetime.fromtimestamp(row[0], timezone.utc).isoformat().replace('+00:00', 'Z')
provenance = {
    'source': 'https://doi.org/10.5441/001/1.271',
    'archive': 'https://datarepository.movebank.org/server/api/core/bitstreams/b48c5195-104f-4324-bfd5-62de9e4e90ee/content',
    'archiveSha256': hashlib.file_digest(archive.open('rb'), 'sha256').hexdigest(),
    'license': 'CC0 1.0',
    'citation': 'Bontekoe ID, Flack A, Fiedler W (2023), Movebank Data Repository',
    'individual': 'Ursula A9V57 (eobs 8048)',
    'validOriginalFixes': len(rows),
    'includedFixes': len(selected),
    'start': iso(selected[0]),
    'end': iso(selected[-1]),
    'transformations': ['Select tag 8048, visible=true and finite in-range coordinates.', 'Sort and deduplicate identical timestamp/longitude/latitude tuples.', 'Retain every tenth fix plus final fix; retain original coordinates and UTC timestamps in seconds. No smoothing or speed encoding.'],
    'trackSha256': hashlib.sha256(payload.encode()).hexdigest(),
}
(output / 'provenance.json').write_text(json.dumps(provenance, indent=2) + '\n')
print(json.dumps(provenance))
