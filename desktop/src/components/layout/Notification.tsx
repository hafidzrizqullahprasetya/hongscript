import { useEffect, useId, useRef, useState } from 'react';
import {
  ArrowsClockwise,
  CheckCircle,
  FileArrowDown,
  Info,
  Sparkle,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import { Toaster, toast } from '../ui/sonner';
import { Button } from '../ui/button';

const marks = {
  success: CheckCircle,
  info: Info,
  loading: ArrowsClockwise,
  error: WarningCircle,
  file: FileArrowDown,
  assistant: Sparkle,
};
type Action = { label: string; run: () => void };
type Props = {
  title: string;
  detail: string;
  kind?: keyof typeof marks;
  action?: Action;
  secondary?: Action;
  close?: () => void;
};

export function Notifications() {
  return (
    <Toaster
      closeButton={false}
      position="bottom-right"
      visibleToasts={2}
      offset={{ right: 24, bottom: 52 }}
      mobileOffset={{ left: 12, right: 12, bottom: 'calc(92px + env(safe-area-inset-bottom))' }}
      toastOptions={{ unstyled: true }}
    />
  );
}

// Reflect the current operation in one toast, including changes to its status.
export function Notification(props: Props) {
  const { title, detail, kind = 'info', action, secondary } = props;
  const id = useId();
  const latest = useRef(props);
  latest.current = props;
  const primaryLabel = action?.label;
  const secondaryLabel = secondary?.label;
  useEffect(() => {
    const Icon = marks[kind];
    const close = () => latest.current.close?.();
    const dismiss = () => {
      toast.dismiss(id);
      close();
    };
    const act = (key: 'action' | 'secondary') => {
      const job = latest.current[key];
      dismiss();
      job?.run();
    };
    toast.custom(
      () => (
        <div
          className="hs-notification"
          data-kind={kind}
          role={kind === 'error' ? 'alert' : 'status'}
        >
          <Icon
            size={32}
            weight="duotone"
            className={kind === 'loading' ? 'motion-safe:animate-spin' : ''}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <strong>{title}</strong>
            <p>{detail}</p>
            {primaryLabel && (
              <div className="flex flex-wrap gap-x-4">
                <Button
                  variant="ghost"
                  aria-description={secondaryLabel ?? 'Tutup pemberitahuan ini.'}
                  onClick={secondaryLabel ? () => act('secondary') : dismiss}
                >
                  {secondaryLabel ?? 'Tutup'}
                </Button>
                <Button
                  variant="ghost"
                  aria-description={primaryLabel}
                  onClick={() => act('action')}
                >
                  {primaryLabel}
                </Button>
              </div>
            )}
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Tutup notifikasi"
            aria-description="Sembunyikan notifikasi tanpa menghentikan pekerjaan."
            onClick={dismiss}
          >
            <X size={18} />
          </Button>
        </div>
      ),
      {
        id,
        duration: kind === 'error' || kind === 'loading' ? Infinity : 5200,
        onAutoClose: close,
        onDismiss: close,
      },
    );
  }, [id, title, detail, kind, primaryLabel, secondaryLabel]);
  useEffect(
    () => () => {
      toast.dismiss(id);
    },
    [id],
  );
  return null;
}

export function SaveProgress({
  saving,
  cloud,
  failed,
}: {
  saving: boolean;
  cloud: boolean;
  failed: boolean;
}) {
  const [shown, show] = useState(false);
  const waiting = saving || cloud;
  useEffect(() => {
    if (!waiting || failed) return;
    const timer = setTimeout(() => show(true), 750);
    return () => clearTimeout(timer);
  }, [waiting, failed]);
  useEffect(() => {
    if (failed) show(false);
  }, [failed]);
  if (!shown || failed) return null;
  return (
    <Notification
      kind={waiting ? 'loading' : 'success'}
      close={() => show(false)}
      title={waiting ? (cloud ? 'Menyinkronkan proyek' : 'Menyimpan draf') : 'Perubahan tersimpan'}
      detail={waiting ? 'Kamu bisa melanjutkan pekerjaan.' : 'Versi terbaru sudah tersimpan.'}
    />
  );
}
