import { IconButton } from '../../components/ui/icon-button';
import { useAddress, useRouteState } from '../../lib/useAddress';
import { useState } from 'react';
import { PencilSimple, Trash, SlidersHorizontal } from '@phosphor-icons/react';
import { Modal } from './Modal';
import type { Doc } from '../../domain/model';
import type { Action } from './Documents';

export function RecordActions({
  kind,
  name,
  impact,
  change,
  rename,
  remove,
  compact = false,
  example,
}: {
  kind: string;
  name: string;
  impact?: string;
  change: Action;
  rename?: (q: Doc, label: string) => void;
  remove?: (q: Doc) => void;
  compact?: boolean;
  example?: string;
}) {
  const [error, warn] = useState('');
  const label = (rename ? (remove ? 'Kelola ' : 'Ubah ') : 'Hapus ') + kind;
  const [mode,set]=useRouteState<'edit'|'delete'|''>(r=>rename && r.modal===label?'edit':'');
  useAddress({modal:label},mode==='edit');
  const Icon = rename ? (remove ? SlidersHorizontal : PencilSimple) : Trash;
  const show = (next: typeof mode) => {
    set(next);
    warn('');
  };
  function save(fn: (q: Doc) => void, note: string) {
    const issue = change(fn, note);
    if (issue) warn(issue);
    else show('');
  }
  return (
    <>
      {compact || !rename ? (
        <IconButton
          icon={Icon}
          destructive={!rename}
          aria-label={label}
          aria-description={
            rename ? 'Kelola ' + name + '.' : 'Periksa dampak penghapusan ' + name + '.'
          }
          onClick={() => show(rename ? 'edit' : 'delete')}
        />
      ) : (
        <button
          type="button"
          className="lined hs-manage"
          aria-description={'Ubah nama ' + kind + ' ini.'}
          onClick={() => show('edit')}
        >
          <Icon /> {label}
        </button>
      )}
      {mode && (
        <Modal name={mode === 'delete' ? 'Hapus ' + kind + '?' : label} close={() => show('')}>
          <div className="hs-manage-body">
            {mode === 'edit' && rename && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const text = String(new FormData(e.currentTarget).get('title') || '').trim();
                  if (!text) {
                    warn('Isi nama terlebih dahulu.');
                    return;
                  }
                  save((q) => rename(q, text), 'Nama ' + kind + ' diperbarui.');
                }}
              >
                <label>
                  {kind === 'judul proyek' ? 'Judul proyek' : 'Nama ' + kind}
                  <input
                    name="title"
                    required
                    defaultValue={name}
                    maxLength={
                      kind === 'judul proyek'
                        ? 120
                        : kind === 'subpapan'
                          ? 38
                          : kind === 'alternatif'
                            ? 70
                            : 100
                    }
                    data-example={example || name}
                    aria-description={
                      'Masukkan nama baru untuk ' + kind + ' ini. Isinya tetap tersimpan.'
                    }
                  />
                </label>
                <div className="hs-manage-buttons">
                  {remove && (
                    <button
                      className="hs-remove"
                      type="button"
                      aria-description={
                        'Periksa apa saja yang ikut terhapus bersama ' + kind + ' ini.'
                      }
                      onClick={() => show('delete')}
                    >
                      <Trash />
                      Hapus {kind}
                    </button>
                  )}
                  <button
                    type="submit"
                    className="solid"
                    aria-description={'Gunakan nama ini untuk ' + kind + ' dalam proyek.'}
                  >
                    Simpan perubahan
                  </button>
                </div>
              </form>
            )}
            {mode === 'delete' && remove && (
              <>
                <strong>{name}</strong>
                <p className="desc">{impact}</p>
                <div className="hs-manage-buttons">
                  <button
                    type="button"
                    className="lined"
                    aria-description="Kembali tanpa menghapus data."
                    onClick={() => show(rename ? 'edit' : '')}
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    className="solid hs-confirm-remove"
                    aria-description={'Hapus ' + kind + ' dari draf. Gunakan Urungkan jika keliru.'}
                    onClick={() =>
                      save(remove, 'Penghapusan berhasil. Pilih Urungkan jika keliru.')
                    }
                  >
                    <Trash />
                    Ya, hapus {kind}
                  </button>
                </div>
              </>
            )}
            {error && <p role="alert">{error}</p>}
          </div>
        </Modal>
      )}
    </>
  );
}
