import json
from pathlib import Path
from tempfile import TemporaryDirectory
from worksheet import worksheet, openpyxl
with TemporaryDirectory() as tmp:
    src = Path('desktop/src/domain/fixtures/zona.json')
    original = src.read_bytes()
    xlsx = Path(tmp)/'Zona.xlsx'
    dest = Path(tmp)/'salinan.json'
    worksheet(src, xlsx)
    worksheet(src, xlsx, dest)
    assert json.loads(dest.read_bytes()) == json.loads(original)
    for col, value in [('A', 'asing'), ('C', 3), ('E', '=2+2')]:
        wb = openpyxl.load_workbook(xlsx)
        wb.active[col+'2'] = value
        bad = Path(tmp)/'bad.xlsx'
        wb.save(bad)
        try:
            worksheet(src, bad, Path(tmp)/'invalid.json')
        except ValueError:
            pass
        else:
            raise AssertionError('Perubahan tak sah diterima')
    assert src.read_bytes() == original
    assert not (Path(tmp)/'invalid.json').exists()
    print('ID asing, tipe salah dan rumus ditolak. Sumber tetap utuh.')
