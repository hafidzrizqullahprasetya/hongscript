"""M0-01 to M0-04: compare the generated demo, CSV and actual printable PDFs."""
import csv
import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TARGET = ROOT / 'target/m0'
NATIVE = ROOT / 'target/release/hongscript'


def check(ok, field):
    if not ok:
        raise ValueError(f"Selisih M0 pada {field}")


def pdf(path):
    raw = subprocess.check_output(['pdftotext', '-layout', str(path), '-'], text=True)
    return ' '.join(raw.split())


def rows(path):
    with path.open(encoding='utf-8-sig', newline='') as f:
        data = list(csv.DictReader(f))
    check(len(data) == 16, 'jumlah baris')
    check(all(None not in r and None not in r.values() for r in data), 'kolom')
    indexed = {(r['Sequence'], r['Scene']): r for r in data}
    check(len(indexed) == 16, 'nomor ganda')
    return indexed


def compare(export, lab):
    native = rows(export / 'Rekap Breakdown.csv')
    before, after = [rows(lab / (name + '.csv')) for name in ('sebelum', 'sesudah')]
    check(native == before, 'ekspor egui vs Tauri')
    scene = ('Episode 4', '29B')
    check(before[scene]['Jumlah per 1/8'] == '11', 'panjang 29B')
    check(before[scene]['Estimasi jam:menit'] == '01:45', 'estimasi 29B')
    check('prostetik mayit (3 jam)' in before[scene]['Makeup & Rambut'], 'prostetik')
    check('sebelum 17.00' in before[scene]['Catatan continuity'], 'batas rias')
    for key, clue in [(('Episode 4', '31'), 'Kaca depan retak sejak scene ini'),
                      (('Episode 5', '3'), 'Lanjutan Sc.31: kaca depan retak')]:
        check(before[key]['Kendaraan'] == 'Pick-up L300 (picture car)', key)
        check(clue in before[key]['Catatan continuity'], key)

    # IDs are randomized on each demo creation. Compare full JSON within the same run.
    source, saved = [json.loads((lab / (name + '.json')).read_text()) for name in ('sumber', 'salinan')]
    contents = source['contents']
    check(len(contents['breakdown']) == 1, 'breakdown')
    sheets = next(iter(contents['breakdown'].values()))['sheets']
    check(len(sheets) == 16, 'jumlah scene')
    target, = [s for s in sheets if s['scenes'] == '29B']
    target['synopsis'] = 'M0-29B. ' + target['synopsis']
    check(source == saved, 'JSON di luar sinopsis 29B')
    before[scene]['Sinopsis'] = target['synopsis']
    check(after == before, 'CSV di luar sinopsis 29B')

    native_call = pdf(export / 'Call Sheet.pdf')
    check('Pick-up L300 (picture car) (Sc. 31, 3)' in native_call, 'tautan L300 pada PDF')
    check('Lanjutan Sc.31: kaca depan retak.' in native_call, 'catatan kaca pada PDF')
    for path, text in [('native', native_call), ('sebelum', pdf(lab / 'sebelum.pdf')),
                       ('sesudah', pdf(lab / 'sesudah.pdf'))]:
        check('mulai 13.00 di basecamp' in text, path + ' jam acuan')
        check(re.search(r'NING NAROK [^\d]{1,60}15\.30 16\.00 17\.00 17\.15', text), path + ' jam pemain')
        check('17.15 29B' in text, path + ' set')
        check(text.count('M0-29B.') == int(path == 'sesudah'), path + ' revisi')
    return {'scene':len(sheets), 'kategori':len(contents['category']),
            'elemen':len(contents['element']), 'take':len(contents['takes']),
            'perubahan':['Episode 4 / 29B / Sinopsis'], 'defisit_menit':120}


if __name__ == '__main__':
    sample = Path(sys.argv[1]).resolve()
    TARGET.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=TARGET) as tmp:
        subprocess.run([NATIVE, '--export-pdf', tmp], check=True,
                       env={**os.environ, 'HONGSCRIPT_DEMO':'zona'})
        print(json.dumps(compare(Path(tmp), sample), ensure_ascii=False, indent=2))
