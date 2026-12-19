"""M7-03: round trip a HongScript XLSX worksheet against its source JSON."""
import argparse
import json
from pathlib import Path
import openpyxl

COLUMNS = ('ID', 'Episode', 'Scene', 'Set', 'Sinopsis', 'Catatan continuity')

def data(doc):
    raw = doc['contents']
    rows = next(iter(raw['breakdown'].values()))['sheets']
    def label(k):
        return raw['element'][k]['name'] if k else ''
    result = {r['id']: (r, label(r['sequence']), label(r['set'])) for r in rows}
    if not result or len(result) != len(rows):
        raise ValueError('ID sumber ganda atau kosong')
    return result

def worksheet(src, xlsx, dest=None):
    doc = json.loads(src.read_text())
    items = data(doc)
    if not dest:
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = 'Breakdown'
        ws.append(COLUMNS)
        for key, (r, episode, location) in items.items():
            ws.append([key, episode, r['scenes'], location, r['synopsis'], r['comments']])
            for cell in ws[ws.max_row]:
                cell.data_type = 's'
                cell.number_format = '@'
        ws.freeze_panes = 'C2'
        for col, size in zip('ABCDEF', (39, 15, 12, 38, 68, 52)):
            ws.column_dimensions[col].width = size
        with xlsx.open('xb') as f:
            wb.save(f)
        return
    wb = openpyxl.load_workbook(xlsx, read_only=True, data_only=False, keep_links=False)
    if wb.sheetnames != ['Breakdown']:
        raise ValueError('Perlu satu sheet Breakdown')
    ws = wb.active
    rows = iter(ws)
    if tuple(c.value for c in next(rows)) != COLUMNS:
        raise ValueError('Kolom berbeda')
    seen = set()
    for n, row in enumerate(rows, 2):
        if any(c.data_type == 'f' or c.value is not None and not isinstance(c.value, str) for c in row):
            raise ValueError(f'Baris {n} mengandung rumus atau nilai nonteks')
        key, episode, no, location, synopsis, comments = (c.value or '' for c in row)
        if key not in items or key in seen:
            raise ValueError(f'Baris {n} ID hilang atau ganda')
        r, ep, place = items[key]
        if (episode, no, location) != (ep, r['scenes'], place):
            raise ValueError(f'Baris {n} relasi berubah')
        seen.add(key)
        r.update(synopsis=synopsis, comments=comments)
    wb.close()
    if len(seen) != len(items):
        raise ValueError('Jumlah scene tidak cocok')
    with dest.open('x') as f:
        json.dump(doc, f, indent=2, ensure_ascii=False)
    print(len(items), 'scene diverifikasi. Salinan baru dibuat.')

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('workbook', type=Path)
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    worksheet(args.source, args.workbook, args.output)
