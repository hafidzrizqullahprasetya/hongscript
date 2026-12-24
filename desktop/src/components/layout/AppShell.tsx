import { useContext, useState, useTransition, type ReactNode } from 'react';
import {
  Sparkle,
  List,
  SquaresFour,
  ClipboardText,
  House,
  FolderOpen,
  Plus,
  BookOpen,
} from '@phosphor-icons/react';
import { editorPages, type EditorPage } from '../../domain/routes';
import { Button, type ButtonProps } from '../ui/button';
import logo from '../../../../assets/app-icon.png';
import { Drawer, DrawerContent, DrawerTitle, DrawerDescription } from '../ui/drawer';
import { AgentAccess } from '../../features/assistant/AgentPanel';
import { screens } from './screens';

const sections = {
  ...screens,
  Dasbor: { Icon: SquaresFour, purpose: 'Buka ringkasan produksi dan jadwal per hari.' },
  'Call Sheet': {
    Icon: ClipboardText,
    purpose: 'Tinjau panggilan pemain dan kebutuhan tiap departemen.',
  },
};
type ShellProps = {
  page?: EditorPage;
  navigate?: (tab: EditorPage) => void;
  home: () => void;
  projects: () => void;
  create?: () => void;
  guide: () => void;
  header: ReactNode;
  assistant: ReactNode;
  children: ReactNode;
  next?: EditorPage;
};

function RailButton({ className = '', ...props }: ButtonProps) {
  return (
    <Button
      variant="ghost"
      className={
        'flex-col gap-1 h-auto sm:h-auto min-h-[50px] sm:min-h-[52px] px-0 py-1 text-[10.5px] font-medium rounded-xl text-[#e4e6ef] border-0 aria-[current=page]:bg-white aria-[current=page]:text-[var(--hf-text)] ' +
        className
      }
      {...props}
    />
  );
}

export function AppShell({
  page,
  navigate,
  home,
  projects,
  create,
  guide,
  header,
  assistant,
  children,
  next,
}: ShellProps) {
  const [menu, setMenu] = useState(false);
  const [switching, startSwitch] = useTransition();
  const { visible: chat, setVisible } = useContext(AgentAccess);
  function visit(action?: () => void) {
    setMenu(false);
    setVisible(false);
    action?.();
  }
  const primary = ['Dasbor', 'Breakdown', 'Papan', 'Call Sheet'];
  return (
    <div
      className={'studio-root ' + (page ? 'hp-app' : 'hs-home')}
      data-screen={chat ? 'Tanya HongFilms' : (page ?? 'Beranda')}
      data-assistant={chat || undefined}
    >
      {switching && (
        <div role="status" className="pointer-events-none fixed inset-x-0 top-0 z-[90] h-1 overflow-hidden">
          <span className="sr-only">Membuka halaman…</span>
          <div className="hs-progress-line h-full w-1/3 bg-[var(--sk-accent)]" />
        </div>
      )}
      <nav className="studio-rail hp-nav" aria-label={page ? 'Penjadwalan' : 'Ruang produksi'}>
        <RailButton
          className="studio-mark max-md:hidden"
          aria-label="Beranda HongScript"
          aria-description="Kembali ke daftar proyek di perangkat ini."
          title="Beranda HongScript"
          onClick={() => visit(home)}
        >
          <img src={logo} width="36" height="36" alt="" />
        </RailButton>
        {page && navigate ? (
          editorPages.map((tab) => {
            const { Icon, purpose } = sections[tab];
            return (
              <RailButton
                key={tab}
                className={primary.includes(tab) ? '' : 'max-md:hidden'}
                data-tab={tab}
                title={purpose}
                aria-current={!chat && page === tab ? 'page' : undefined}
                aria-description={purpose}
                data-next={next === tab || undefined}
                onClick={() => visit(() => startSwitch(() => navigate(tab)))}
              >
                <Icon weight={!chat && page === tab ? 'fill' : 'regular'} />
                <span>{tab}</span>
              </RailButton>
            );
          })
        ) : (
          <>
            <RailButton
              aria-current={chat ? undefined : 'page'}
              aria-description="Kembali ke awal beranda."
              onClick={() => visit(home)}
            >
              <House weight="fill" />
              <span>Beranda</span>
            </RailButton>
            <RailButton
              aria-description="Buat film atau serial baru di perangkat ini."
              onClick={() => visit(create)}
            >
              <Plus />
              <span>Buat baru</span>
            </RailButton>
          </>
        )}
        <RailButton
          className={page ? 'max-md:hidden' : ''}
          aria-label="Tanya HongFilms"
          title="Tanya HongFilms"
          aria-description="Buka halaman asisten dan riwayat percakapan."
          aria-current={chat ? 'page' : undefined}
          onClick={() => setVisible(true)}
        >
          <Sparkle weight={chat ? 'fill' : 'regular'} />
          <span>Tanya AI</span>
        </RailButton>
        <span className="rail-space" />
        <RailButton
          className={page ? 'max-md:hidden' : ''}
          aria-description="Buka proyek lokal, contoh, dan cadangan."
          onClick={() => visit(projects)}
        >
          <FolderOpen />
          <span>Proyek</span>
        </RailButton>
        <RailButton
          className={page ? 'max-md:hidden' : ''}
          aria-description="Baca panduan produksi langkah demi langkah."
          onClick={() => visit(guide)}
        >
          <BookOpen />
          <span>Panduan</span>
        </RailButton>
        {page && navigate && (
          <>
            <RailButton
              className="md:hidden"
              aria-expanded={menu}
              aria-description="Buka semua bagian editor dan panduan."
              onClick={() => setMenu(true)}
            >
              <List />
              <span>Menu</span>
            </RailButton>
            <Drawer open={menu} onOpenChange={setMenu}>
              <DrawerContent>
                <DrawerTitle>Menu produksi</DrawerTitle>
                <DrawerDescription>Pilih bagian proyek yang ingin dibuka.</DrawerDescription>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button
                    aria-description="Buka halaman asisten dan riwayat percakapan."
                    variant={chat ? 'primary' : 'default'}
                    onClick={() => {
                      setMenu(false);
                      setVisible(true);
                    }}
                  >
                    <Sparkle /> Tanya HongFilms
                  </Button>
                  {editorPages.map((tab) => {
                    const { Icon, purpose } = sections[tab];
                    return (
                      <Button
                        key={tab}
                        aria-description={purpose}
                        variant={!chat && page === tab ? 'primary' : 'default'}
                        onClick={() => {
                          visit(() => startSwitch(() => navigate(tab)));
                        }}
                      >
                        <Icon />
                        {tab}
                      </Button>
                    );
                  })}
                  <Button
                    aria-description="Baca panduan kerja."
                    onClick={() => {
                      visit(guide);
                    }}
                  >
                    <BookOpen />
                    Panduan
                  </Button>
                  <Button
                    aria-description="Buka daftar proyek."
                    onClick={() => {
                      visit(projects);
                    }}
                  >
                    <FolderOpen />
                    Proyek
                  </Button>
                  <Button
                    aria-description="Kembali ke beranda."
                    onClick={() => {
                      visit(home);
                    }}
                  >
                    <House />
                    Beranda
                  </Button>
                </div>
              </DrawerContent>
            </Drawer>
          </>
        )}
      </nav>
      {!chat && <header className="studio-top hp-top">{header}</header>}
      {assistant}
      {children}
    </div>
  );
}
