import { useState } from 'react';

export function readDuration(data: FormData) {
  return Number(data.get('hours')) * 60 + Number(data.get('minutes'));
}

export function ShootDuration({
  initial,
  title = 'Estimasi syuting',
  onTotal,
  daily = false,
  optional = false,
}: {
  initial: number;
  title?: string;
  onTotal?: (minutes: number) => void;
  daily?: boolean;
  optional?: boolean;
}) {
  const [hours, setHours] = useState(optional && initial === 0 ? '' : String(Math.floor(initial / 60)));
  const [minutes, setMinutes] = useState(optional && initial === 0 ? '' : String(initial % 60));
  const update = (h: string, m: string) => {
    setHours(h);
    setMinutes(m);
    const empty = h === '' && m === '';
    const valid = optional
      ? empty ||
        Number.isInteger(+(h || 0)) &&
        Number.isInteger(+(m || 0)) &&
        +(h || 0) >= 0 &&
        +(h || 0) * 60 + +(m || 0) <= 1440 &&
        +(m || 0) >= 0 &&
        +(m || 0) < 60
      : h !== '' &&
        m !== '' &&
        Number.isInteger(+h) &&
        Number.isInteger(+m) &&
        +h >= 0 &&
        +h * 60 + +m <= 1440 &&
        +m >= 0 &&
        +m < 60;
    onTotal?.(valid && !empty ? +(h || 0) * 60 + +(m || 0) : 0);
  };
  return (
    <div className="hs-duration" role="group" aria-label={title}>
      <span>{title}</span>
      <div>
        <label>
          <input
            name="hours"
            type="number"
            inputMode="numeric"
            required={!optional}
            min={0}
            max={24}
            value={hours}
            aria-label={title + ' (jam)'}
            aria-description={
              optional && hours === '' && minutes === ''
                ? 'Biarkan jam dan menit kosong jika durasi belum diketahui. Isi durasi sebelum menjadwalkan adegan.'
                : daily
                  ? 'Isi kapasitas jam syuting per hari. Tambahkan sisa menit di sebelahnya.'
                  : 'Isi lama syuting adegan. Persiapan awal, pergantian, pindah set dan jeda dihitung terpisah. Untuk kurang dari satu jam, isi 0.'
            }
            data-example={daily ? '8 jam 0 menit' : '1 jam 30 menit'}
            onChange={(e) => update(e.currentTarget.value, minutes)}
          />
          <span>jam</span>
        </label>
        <label>
          <input
            name="minutes"
            type="number"
            inputMode="numeric"
            required={!optional}
            min={+hours === 0 ? 1 : 0}
            max={+hours === 24 ? 0 : 59}
            value={minutes}
            aria-label={title + ' (menit)'}
            aria-description={
              optional && hours === '' && minutes === ''
                ? 'Biarkan jam dan menit kosong jika durasi belum diketahui. Isi durasi sebelum menjadwalkan adegan.'
                : +hours === 24
                  ? 'Batasnya 24 jam. Isi 0 menit atau kurangi jumlah jam.'
                  : 'Masukkan sisa menit dari 0 sampai 59. Durasi total minimal satu menit.'
            }
            data-example={
              +hours === 24 ? '24 jam 0 menit' : daily ? '7 jam 30 menit' : '0 jam 45 menit'
            }
            onChange={(e) => update(hours, e.currentTarget.value)}
          />
          <span>menit</span>
        </label>
      </div>
    </div>
  );
}
