import { Choice } from '../../components/ui/select';
import { LoadingRows } from '../../components/layout/Loading';
import { createContext, useContext, useEffect, useState } from 'react';
import { LinkSimple, ShareNetwork } from '@phosphor-icons/react';
import { Button } from '../../components/ui/button';
import { Modal } from '../workspace/Modal';
import { post, served } from '../account/Account';

export type Sharing = {
  key: string;
  ready: boolean;
  linked: boolean;
  revision: number;
  available: boolean;
  connect: () => void;
  refresh: () => Promise<void>;
};
export const SharingContext = createContext<Sharing | null>(null);
export const roles = {
  viewer: 'Pembaca',
  department: 'Editor departemen',
  editor: 'Editor proyek',
};
type Role = keyof typeof roles;
type Grant = {
  id: string;
  recipient: string;
  label: string;
  division: string;
  role: Role;
  prepared?: number;
  total?: number;
  state: 'active' | 'pending' | 'waiting';
};
type Scope = {
  archive?: string;
  unit?: string;
  division?: string;
  player?: string;
  label?: string;
};
const linkFor = (id: string) => new URL('/akses/' + id, location.origin).href;

export function ShareProject(scope: Scope) {
  const [open, show] = useState(false);
  const config = useContext(SharingContext);
  if (!config) return null;
  return (
    <>
      <Button
        onClick={() => show(true)}
        aria-description="Undang anggota proyek atau kelola akses yang sudah diberikan."
      >
        <ShareNetwork /> Bagikan
      </Button>
      {open && (
        <Modal name="Bagikan proyek" close={() => show(false)}>
          {!served || !config.available ? (
            <p>
              Berbagi memerlukan koneksi ke HongFilms Platform. Buka proyek di aplikasi yang
              terhubung.
            </p>
          ) : !config.linked ? (
            <>
              <p>
                Masuk dan cadangkan proyek ke akun terlebih dahulu. Tunggu sampai sinkronisasi
                selesai.
              </p>
              <Button
                variant="primary"
                onClick={() => {
                  show(false);
                  config.connect();
                }}
                aria-description="Buka pilihan masuk dan persetujuan pencadangan."
              >
                Buka ruang kerja
              </Button>
            </>
          ) : (
            <Invitations config={config} scope={scope} />
          )}
        </Modal>
      )}
    </>
  );
}
function Invitations({ config, scope }: { config: Sharing; scope: Scope }) {
  const [rows, list] = useState<Grant[]>();
  const [role, pick] = useState<Role>('viewer');
  const [url, select] = useState('');
  const [pending, wait] = useState(false);
  const [notice, say] = useState('');
  const [error, warn] = useState('');
  const { key, revision } = config;
  const department = scope.archive && scope.division !== 'Pembaca' && !scope.player;
  const target = role === 'editor' ? 'Seluruh proyek' : scope.label;
  async function load() {
    const result = await post('team', { action: 'list', key });
    list(result.rows);
  }
  useEffect(() => {
    void load().catch(() => warn('Daftar akses belum bisa dimuat.'));
  }, [key]);
  async function run(job: () => Promise<void>) {
    wait(true);
    warn('');
    say('');
    try {
      await job();
    } catch (e) {
      warn(e instanceof Error ? e.message : 'Periksa koneksi.');
    } finally {
      wait(false);
    }
  }
  async function act(action: 'approve' | 'revoke', id: string) {
    await post('team', { key, action, id });
    if (action === 'revoke' && url === linkFor(id)) select('');
    await load();
  }
  return (
    <>
      {!config.ready ? (
        <p role="status">
          Tunggu sampai proyek tersinkron untuk membuat undangan. Kamu tetap bisa mengelola akses
          yang sudah ada.
        </p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            if (!data.has('confirm')) return;
            void run(async () => {
              const result = await post('team', {
                action: 'invite',
                key,
                role,
                revision,
                recipient: String(data.get('recipient')).trim().toLowerCase(),
                confirm: true,
                division: role === 'editor' ? 'Seluruh proyek' : scope.division,
                archive: scope.archive,
                unit: scope.unit,
                player: scope.player,
              });
              select(linkFor(result.id));
              say('Tautan siap disalin. Setelah undangan diterima, setujui akses di bawah.');
              await load();
            });
          }}
        >
          <label>
            Email penerima
            <input
              type="email"
              onChange={() => {
                select('');
                say('');
              }}
              name="recipient"
              required
              maxLength={254}
              placeholder="kru@studio.id"
              aria-description="Hanya akun dengan email ini yang dapat menerima undangan."
              data-example="kru@studio.id"
            />
          </label>
          <label>
            Izin
            <Choice
              aria-label="Izin"
              value={role}
              onValueChange={(nextValue) => {
                pick(nextValue as Role);
                select('');
                say('');
              }}
              data-example="Pembaca"
              aria-description="Tentukan apakah penerima boleh membaca atau mengubah data."
            >
              <option value="viewer">Pembaca</option>
              <option value="department" disabled={!department}>
                Editor departemen
              </option>
              <option value="editor">Editor proyek</option>
            </Choice>
          </label>
          {role !== 'editor' && !scope.archive ? (
            <p className="desc">
              Pilih Call Sheet yang sudah ditetapkan dan penerimanya. Untuk editor departemen, pilih
              divisi tertentu.
            </p>
          ) : (
            <>
              <p className="rounded-lg bg-[var(--sk-well)] p-3 text-sm">
                <b>{target}</b>
                <br />
                {role === 'viewer'
                  ? 'Hanya membaca lembar penerima pada revisi terpilih.'
                  : role === 'department'
                    ? 'Bisa mengubah jumlah, kondisi dan menit persiapan divisi ini di draf.'
                    : 'Bisa melihat dan mengubah proyek lintas departemen, termasuk breakdown dan jadwal. Catatan pribadi, arsip dan daftar kontak pemilik dikecualikan.'}
              </p>
              <label key={role} className="hs-check">
                <input
                  type="checkbox"
                  required
                  name="confirm"
                  aria-description="Pastikan alamat dan izin sudah sesuai."
                  data-example="Centang setelah memeriksa penerima."
                />
                Saya menyetujui izin ini.
              </label>
              <Button
                type="submit"
                disabled={pending}
                variant="primary"
                aria-description="Buat tautan undangan khusus untuk akun ini."
              >
                Buat tautan
              </Button>
            </>
          )}
        </form>
      )}
      {url && (
        <div className="grid gap-2">
          <label>
            Tautan undangan
            <input
              readOnly
              data-example="Tautan akses"
              aria-description="Pilih teks untuk menyalin tautan ini."
              value={url}
              onFocus={(e) => e.target.select()}
            />
          </label>
          <Button
            aria-description="Salin tautan undangan tanpa mengirim pesan."
            onClick={() =>
              run(async () => {
                await navigator.clipboard.writeText(url);
                say('Tautan disalin.');
              })
            }
          >
            <LinkSimple /> Salin tautan
          </Button>
          {location.hostname === 'localhost' && (
            <small>
              Tautan lokal hanya bisa dibuka di komputer ini. Gunakan profil browser penerima.
            </small>
          )}
        </div>
      )}
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
      <div className="flex items-center justify-between">
        <b>Akses proyek</b>
        <Button
          size="sm"
          disabled={pending}
          aria-description="Periksa siapa yang telah menerima undangan."
          onClick={() => run(load)}
        >
          Muat ulang
        </Button>
      </div>
      {!rows && !error && <LoadingRows label="Memuat akses tim…" rows={2} />}
      {rows?.map((row) => (
        <section key={row.id} className="grid gap-2 border-t border-[var(--sk-divider)] pt-3">
          <b className="break-all">{row.recipient}</b>
          <small>
            {row.label} · {roles[row.role]} · {row.division}
          </small>
          <span>
            {row.state === 'pending'
              ? 'Menunggu penerima'
              : row.state === 'waiting'
                ? 'Menunggu persetujuanmu'
                : 'Aktif'}
            {row.role==='department' && row.state==='active' && !!row.total && ' · '+row.prepared+' dari '+row.total+' siap'}
          </span>
          <div className="flex flex-wrap gap-2">
            {row.state === 'waiting' && (
              <Button
                variant="primary"
                size="sm"
                disabled={pending}
                aria-description="Aktifkan izin anggota yang sudah menerima undangan."
                onClick={() => run(() => act('approve', row.id))}
              >
                Setujui
              </Button>
            )}
            <Button
              size="sm"
              aria-description="Tampilkan tautan khusus penerima ini."
              onClick={() => {
                select(linkFor(row.id));
                say('');
              }}
            >
              Lihat tautan
            </Button>
            <Button
              size="sm"
              disabled={pending}
              aria-description="Hentikan akses berikutnya melalui tautan ini."
              onClick={() => run(() => act('revoke', row.id))}
            >
              Cabut akses
            </Button>
          </div>
        </section>
      ))}
      <Button
        disabled={pending}
        aria-description="Buka versi akun terbaru sebagai salinan terpisah untuk memeriksa perubahan tim."
        onClick={() => run(config.refresh)}
      >
        Buka versi terbaru dari tim
      </Button>
    </>
  );
}
