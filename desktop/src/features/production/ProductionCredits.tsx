import { useState } from 'react';
import { UsersThree, Plus, X } from '@phosphor-icons/react';
import { Button } from '../../components/ui/button';
import { prod, type Doc } from '../../domain/model';
import { productionRoles, type Credits } from '../../domain/credits';
import { Modal } from '../workspace/Modal';
import type { Action } from '../workspace/Documents';

export function ProductionCredits({
  p,
  change,
  disabled,
}: {
  p: Doc;
  change: Action;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [credits, edit] = useState<Credits>({});
  const [error, warn] = useState('');
  return (
    <>
      <Button
        disabled={disabled}
        aria-description="Atur nama kru utama untuk seluruh Call Sheet proyek."
        onClick={() => {
          edit(prod(p).credits ?? {});
          warn('');
          setOpen(true);
        }}
      >
        <UsersThree /> Tim produksi
      </Button>
      {open && (
        <Modal name="Tim produksi" project={p.name} close={() => setOpen(false)}>
          <p className="desc">
            Nama yang diisi akan tampil di semua Call Sheet baru untuk {p.name}. Kosongkan jabatan
            yang tidak dipakai.
          </p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const result: Credits = {};
              for (const role of productionRoles) {
                const names = [
                  ...new Set((credits[role] ?? []).map((n) => n.trim()).filter(Boolean)),
                ];
                if (names.length) result[role] = names;
              }
              const failure = change((q) => {
                prod(q).credits = result;
              }, 'Tim produksi tersimpan.');
              if (failure) warn(failure);
              else setOpen(false);
            }}
          >
            {productionRoles.map((role) => {
              const names = credits[role] ?? [''];
              const update = (rows: string[]) => edit({ ...credits, [role]: rows });
              return (
                <fieldset key={role}>
                  <legend className="mb-1 text-sm font-semibold">{role}</legend>
                  {names.map((name, i) => (
                    <div className="flex items-center gap-2" key={i}>
                      <input
                        className="min-w-0 flex-1"
                        aria-label={role + ' ' + (i + 1)}
                        autoComplete="off"
                        aria-description="Nama untuk Call Sheet. Jangan masukkan nomor telepon atau catatan pribadi."
                        data-example="Dian Pratama"
                        value={name}
                        maxLength={100}
                        placeholder="Nama lengkap"
                        onChange={(e) =>
                          update(names.map((n, j) => (i === j ? e.target.value : n)))
                        }
                      />
                      {i === 0 ? (
                        <Button
                          type="button"
                          size="icon"
                          aria-label={'Tambah ' + role}
                          aria-description="Tambahkan satu nama lagi untuk jabatan ini."
                          onClick={() => update([...names, ''])}
                        >
                          <Plus />
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          size="icon"
                          aria-label={'Hapus ' + role + ' ' + (i + 1)}
                          aria-description="Lepas nama ini dari tim produksi."
                          onClick={() => update(names.filter((_, j) => i !== j))}
                        >
                          <X />
                        </Button>
                      )}
                    </div>
                  ))}
                </fieldset>
              );
            })}
            {error && <p role="alert">{error}</p>}
            <Button
              type="submit"
              variant="primary"
              aria-description="Simpan nama kru di draf proyek. Revisi terbit tetap utuh."
            >
              Simpan tim produksi
            </Button>
          </form>
        </Modal>
      )}
    </>
  );
}
