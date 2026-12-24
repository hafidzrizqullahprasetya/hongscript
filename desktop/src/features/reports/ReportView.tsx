import { LoadingStatus, yieldToScreen } from '../../components/layout/Loading';
import { Choice } from '../../components/ui/select';
import { useEffect, useState } from 'react';
import {
  ArrowCounterClockwise,
  DownloadSimple,
  FileText,
  Printer,
  UploadSimple,
} from '@phosphor-icons/react';
import { native } from '../../lib/data';
import { useAddress, useRouteState } from '../../lib/useAddress';
import { prod } from '../../domain/model';
import { castGroup, planReport, reportNames } from '../../domain/planReports';
import { categoryIds, values } from '../../domain/planning';
import { reportPdf } from '../../domain/reportPdf';
import { board, days } from '../../domain/schedule';
import { downloadExcel } from '../../domain/workbook';
import type { Action } from '../workspace/Documents';
import { output, Preview } from '../workspace/Documents';
import { Modal } from '../workspace/Modal';
import type { PlannerProps } from '../planner/types';
import { Categories, fmt } from '../planner/planHelpers';

const reportUses = [
  'Urutan harian untuk kru', 'Pemain per adegan', 'Jam dan kebutuhan di set',
  'Isi tiap adegan', 'Jadwal per tanggal', 'Kapan tiap orang bekerja',
  'Jumlah hari per nama', 'Daftar per divisi', 'Adegan per kebutuhan',
  'Jumlah kebutuhan per hari', 'Jadwal yang perlu diubah', 'Tanggal berhalangan',
];
const reportHints = [
  'Jadwal singkat untuk kru, berisi urutan adegan per hari syuting.',
  'Bandingkan rincian adegan dalam bentuk tabel.',
  'Ikuti urutan kerja kru dan kebutuhan tiap adegan.',
  'Lihat isi adegan beserta pemain, properti dan kebutuhan lainnya.',
  'Lihat hari syuting dan kegiatan produksi menurut tanggal.',
  'Cek kapan pemain atau barang dibutuhkan. DOOD adalah tabel hari kerja.',
  'Hitung jumlah hari kerja per pemain atau barang.',
  'Periksa daftar nama dalam satu kategori, misalnya pemain.',
  'Temukan adegan yang memakai setiap elemen produksi.',
  'Perkirakan jumlah kebutuhan tiap departemen per hari.',
  'Cari kendala yang perlu diselesaikan sebelum membagikan jadwal.',
  'Bandingkan jadwal dengan tanggal saat pemain atau barang tidak tersedia.',
];
export function ReportView({
  v,
  unit,
  unitChoice,
  schedule,
  initial = 0,
  selectReport,
}: PlannerProps & { schedule: () => void; initial?: number; selectReport: (n: number) => void }) {
  const p = v.source;
  const which = initial;
  const [cid, group] = useState(castGroup(p)),
    [from, start] = useState(''),
    [to, end] = useState(''),
    [msg, say] = useState(''),
    [preview, view] = useRouteState(r=>r.modal==='Pratinjau laporan');
  useAddress({report:which,modal:preview?'Pratinjau laporan':undefined});
  const [combine, join] = useState(false);
  const [department, limit] = useState(''),
    [groupDay, grouped] = useState(false),
    [clashes, onlyClashes] = useState(false),
    [summary, append] = useState(true);
  const makeReport = (numericMinutes = false) =>
    planReport(p, which, cid, which === 10 ? '' : unit, from, to, {
      numericMinutes,
      combine,
      department: which === 2 || which === 3 ? department : '',
      groupDay,
      clashes,
    });
  const report = makeReport();
  const docs = which === 5 && summary ? [report, planReport(p, 6, cid, unit, from, to)] : [report];
  const doc = { ...report, sections: docs.flatMap((d) => d.sections) };
  const invalid = !!(from && to && from > to);
  const [working, busy] = useState(false),
    [failed, fail] = useState(false);
  useEffect(() => {
    say('');
    fail(false);
  }, [which, from, to, unit, cid, combine, department, groupDay, clashes, summary]);
  const pending = days(p).unscheduled.length;
  const hasData = doc.sections.some((s) => s.rows.length);
  async function download() {
    busy(true);
    await yieldToScreen();
    fail(false);
    say('');
    try {
      const paper = prod(p).template.paper;
      if (native) {
        say(await output(doc, paper, 'pdf'));
        return;
      }
      const bytes = await reportPdf(doc, paper);
      const href = URL.createObjectURL(
        new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }),
      );
      const link = document.createElement('a');
      link.href = href;
      link.download = ('HongScript - ' + doc.title).replace(/[\\/:*?"<>|]/g, '-') + '.pdf';
      document.body.append(link);
      try {
        link.click();
      } finally {
        link.remove();
        setTimeout(() => URL.revokeObjectURL(href), 60000);
      }
      say('PDF siap. Periksa folder unduhan untuk ' + link.download);
    } catch {
      fail(true);
      say(
        native
          ? 'PDF belum tersimpan. Periksa folder unduhan dan coba lagi.'
          : 'PDF belum berhasil dibuat. Coba lagi atau gunakan pilihan cetak.',
      );
    } finally {
      busy(false);
    }
  }
  async function save(kind: 'csv' | 'pdf') {
    fail(false);
    try {
      const result = kind === 'csv' && which === 0 ? makeReport(true) : doc;
      say(await output(result, prod(p).template.paper, kind));
    } catch (error) {
      fail(true);
      say(String(error));
    }
  }
  return (
    <div className="hs-reports">
      <div className="hs-panel">
        <h2 className="hs-list-title">
          <FileText /> Laporan produksi <small>{reportNames.length}</small>
        </h2>
        <Choice
          data-example={reportNames[which][0]}
          aria-description={reportHints[which]}
          aria-label="Jenis laporan"
          className="hs-report-picker"
          value={which}
          onValueChange={(nextValue) => {
            selectReport(+nextValue);
            say('');
          }}
        >
          {reportNames.map(([title], i) => (
            <option key={title} value={i}>
              {title} · {reportUses[i]}
            </option>
          ))}
        </Choice>
        <div className="hs-list">
          {reportNames.map(([label], i) => (
            <button
              aria-description={reportHints[i]}
              key={label}
              onClick={() => {
                selectReport(i);
                say('');
              }}
              aria-pressed={which === i}
            >
              <small>{fmt(i + 1)}</small>
              <span>
                {label}
                <small>{reportUses[i]}</small>
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className="hs-side">
        <div className="hs-line wrap">
          <label>
            Mulai
            <input
              data-example="12 Januari 2027"
              aria-description="Batasi laporan mulai tanggal ini. Kosongkan untuk menyertakan hari sebelumnya."
              type="date"
              value={from}
              onChange={(e) => start(e.target.value)}
            />
          </label>
          <label>
            Sampai
            <input
              data-example="16 Januari 2027"
              aria-description="Batasi laporan hingga tanggal ini. Kosongkan untuk menyertakan hari berikutnya."
              type="date"
              value={to}
              onChange={(e) => end(e.target.value)}
            />
          </label>
          {which !== 10 && unitChoice}
          {which === 0 && board(p).lanes.length > 1 && (
            <label className="hs-switch">
              <input
                data-example="Satukan Unit utama dan Unit kedua."
                aria-description="Tampilkan jadwal beberapa tim dalam satu laporan ringkas."
                type="checkbox"
                checked={combine}
                onChange={(e) => join(e.target.checked)}
              />
              Gabungkan subpapan
            </label>
          )}
          {(which === 2 || which === 3) && (
            <Choice
              data-example="Properti untuk tim artistik"
              aria-description="Pilih kategori kebutuhan untuk laporan divisi tertentu."
              aria-label="Filter kebutuhan"
              value={department}
              onValueChange={limit}
            >
              <option value="">Semua kebutuhan</option>
              {categoryIds(p).map((id) => (
                <option key={id} value={id}>
                  {p.contents.category[id].name}
                </option>
              ))}
            </Choice>
          )}
          {which === 3 && (
            <label className="hs-switch">
              <input
                data-example="Kelompokkan semua adegan Hari 1."
                aria-description="Gabungkan rincian berdasarkan hari syuting."
                type="checkbox"
                checked={groupDay}
                onChange={(e) => grouped(e.target.checked)}
              />
              Kelompokkan per hari
            </label>
          )}
          {which === 5 && (
            <label className="hs-switch">
              <input
                data-example="Tampilkan jumlah hari kerja setiap pemain."
                aria-description="Tambahkan rekap per nama setelah tabel hari kerja."
                type="checkbox"
                checked={summary}
                onChange={(e) => append(e.target.checked)}
              />
              Sertakan ringkasan
            </label>
          )}
          {which === 11 && (
            <label className="hs-switch">
              <input
                data-example="Periksa pemain yang berhalangan saat dijadwalkan."
                aria-description="Batasi laporan pada kebutuhan yang dijadwalkan saat tidak tersedia."
                type="checkbox"
                checked={clashes}
                onChange={(e) => onlyClashes(e.target.checked)}
              />
              Hanya yang bentrok
            </label>
          )}
          {which >= 5 && which <= 8 && <Categories p={p} value={cid} set={group} />}
          {(from || to) && (
            <button
              aria-description="Kembalikan rentang laporan ke seluruh tanggal."
              className="lined hs-date-reset"
              onClick={() => {
                start('');
                end('');
              }}
            >
              <ArrowCounterClockwise />
              Reset tanggal
            </button>
          )}
          <div className="hs-exports">
            <button
              aria-description="Unduh tabel Excel. Jadwal ringkas memakai total menit agar mudah dijumlahkan."
              className="lined"
              disabled={working || invalid || !hasData}
              onClick={() => {
                fail(false);
                downloadExcel(which === 0 ? [makeReport(true)] : docs);
                say('Unduhan Excel disiapkan.');
              }}
            >
              <DownloadSimple /> Excel
            </button>
            <button
              aria-description="Unduh tabel CSV untuk aplikasi lain. Durasi pada Jadwal ringkas berupa total menit."
              className="lined"
              disabled={working || invalid || !hasData}
              onClick={() => save('csv')}
            >
              <DownloadSimple /> CSV
            </button>
            <button
              aria-description="Unduh PDF sesuai pratinjau dan filter yang aktif."
              className="primary"
              disabled={invalid || !hasData || working}
              onClick={download}
            >
              <DownloadSimple /> {working ? 'Menyiapkan…' : 'Unduh PDF'}
            </button>
          </div>
        </div>
        <div className="hs-report-help">
          <p>
            {reportHints[which]}{' '}
            {!native && hasData && !invalid && (
              <button
                aria-description="Perbesar pratinjau sebelum membuka pilihan printer perangkat."
                className="hs-print-view"
                onClick={() => view(true)}
              >
                <Printer /> Pratinjau cetak
              </button>
            )}
          </p>
          {working && <LoadingStatus label="Menyiapkan laporan…"/>}
          {msg && <p role={failed ? 'alert' : 'status'}>{msg}</p>}
          {pending > 0 && (
            <div>
              <span>
                {pending} adegan belum terjadwal di papan aktif. Jadwal per hari hanya memuat adegan
                yang sudah masuk hari syuting.
              </span>
              <button
                aria-description="Kembali ke Papan untuk membagi adegan yang belum mendapat hari syuting."
                className="lined"
                onClick={schedule}
              >
                Jadwalkan adegan
              </button>
            </div>
          )}
        </div>
        {invalid ? (
          <p role="alert">Periksa rentang tanggal.</p>
        ) : hasData ? (
          <div className="hs-preview">
            <Preview doc={doc} />
          </div>
        ) : (
          <p className="hs-empty">
            {pending && !from && !to && [0, 1, 2, 4, 5, 6, 9].includes(which)
              ? 'Setelah jadwal diterapkan, kembali ke Ekspor di Menu proyek untuk mengunduh PDF.'
              : which === 10
                ? 'Tidak ada kendala pada rentang ini.'
                : 'Tidak ada baris pada pilihan ini. Periksa jadwal, kategori dan tanggal.'}
          </p>
        )}
      </div>
      {preview && (
        <Modal name="Pratinjau laporan" close={() => view(false)}>
          <div className="hs-pdf-actions">
            <button
              aria-description="Buka pengaturan cetak perangkat untuk memilih printer atau menyimpan ke PDF."
              className="solid"
              onClick={() => save('pdf')}
            >
              <Printer /> Pengaturan cetak
            </button>
          </div>
          <Preview doc={doc} />
        </Modal>
      )}
    </div>
  );
}
