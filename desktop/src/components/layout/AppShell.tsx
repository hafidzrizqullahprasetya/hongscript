import { Updates } from '../../features/account/Updates';
import { Messages } from '../../features/production/Messages';
import { useContext, useEffect, useState, useTransition, type ReactNode } from 'react';
import {
  GearSix,
  ChatCircleDots,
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
import { AgentAccess } from '../../features/assistant/AgentContext';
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
  const [settings, configure] = useState(false);
  const [messages, discuss] = useState(false);
  const { visible: chat, docked, voiceMode, setVisible, setDocked, loggedIn, locked } = useContext(AgentAccess);
  const live = voiceMode !== 'off';
  const fullChat = chat && !docked;
  const dockedChat = chat && docked;
  function visit(action?: () => void) {
    setMenu(false);
    if (!docked) setVisible(false);
    action?.();
  }
  useEffect(() => {
    const open = () => {
      if (!loggedIn) return;
      if (docked && !live) setVisible(false);
      discuss(true);
    };
    const onKilaDock = () => discuss(false);
    window.addEventListener('hongscript-messages', open);
    window.addEventListener('hongscript-kila-dock', onKilaDock);
    return () => {
      window.removeEventListener('hongscript-messages', open);
      window.removeEventListener('hongscript-kila-dock', onKilaDock);
    };
  }, [loggedIn, docked, live, setVisible]);
  const primary = ['Dasbor', 'Breakdown', 'Papan', 'Call Sheet'];
  return (
    <>
      <div
        data-messages={(messages && loggedIn) || undefined}
        data-kila-live={live || undefined}
        data-kila-docked={dockedChat || undefined}
        className={'studio-root ' + (page ? 'hp-app' : 'hs-home')}
        data-screen={fullChat ? 'Kila AI' : (page ?? 'Beranda')}
        data-assistant={fullChat || undefined}
      >
        {switching && (
          <div
            role="status"
            className="pointer-events-none fixed inset-x-0 top-0 z-[90] h-1 overflow-hidden"
          >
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
                  aria-current={!fullChat && page === tab ? 'page' : undefined}
                  aria-description={purpose}
                  data-next={next === tab || undefined}
                  onClick={() => visit(() => startSwitch(() => navigate(tab)))}
                >
                  <Icon weight={!fullChat && page === tab ? 'fill' : 'regular'} />
                  <span>{tab}</span>
                </RailButton>
              );
            })
          ) : (
            <>
              <RailButton
                aria-current={fullChat ? undefined : 'page'}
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
            aria-label="Kila AI"
            title="Kila AI"
            aria-description="Buka halaman asisten dan riwayat percakapan."
            aria-current={chat ? 'page' : undefined}
            onClick={() => {
              if (dockedChat) {
                setVisible(false);
              } else {
                if (docked) discuss(false);
                setVisible(true);
              }
            }}
          >
            <Sparkle weight={chat ? 'fill' : 'regular'} />
            <span>{live ? 'Kila Live' : 'Kila AI'}</span>
          </RailButton>
          {loggedIn && (
            <RailButton
              className={page ? 'max-md:hidden' : ''}
              aria-label="Messages"
              aria-controls="team-sidebar"
              aria-expanded={messages}
              aria-description="Buka atau tutup grup proyek dan divisi."
              onClick={() => {
                const next = !messages;
                if (next && dockedChat && !live) setVisible(false);
                discuss(next);
              }}
            >
              <ChatCircleDots />
              <span>Messages</span>
            </RailButton>
          )}
          <span className="rail-space" />
          <RailButton
            className={page ? 'max-md:hidden' : ''}
            aria-label="Pengaturan"
            aria-description="Periksa versi dan pembaruan HongScript."
            onClick={() => configure(true)}
          >
            <GearSix />
            <span>Pengaturan</span>
          </RailButton>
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
                      <Sparkle /> Kila AI
                    </Button>
                    <Button
                      aria-description="Periksa pembaruan aplikasi."
                      onClick={() => {
                        setMenu(false);
                        configure(true);
                      }}
                    >
                      <GearSix />
                      Pengaturan
                    </Button>
                    {loggedIn && (
                      <Button
                        aria-description="Buka grup proyek dan divisi."
                        onClick={() => {
                          setMenu(false);
                          discuss(true);
                        }}
                      >
                        <ChatCircleDots />
                        Messages
                      </Button>
                    )}
                    <Button
                      aria-description="Buka Kila AI untuk bertanya atau memberi perintah produksi."
                      variant={chat ? 'primary' : 'default'}
                      onClick={() => {
                        setMenu(false);
                        setDocked(false);
                        setVisible(true);
                      }}
                    >
                      <Sparkle />
                      Kila AI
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
        {!fullChat && <header className="studio-top hp-top">{header}</header>}
        {settings && <Updates locked={!!locked} close={() => configure(false)} />}
        {assistant}
        {children}
      </div>
      {loggedIn && <Messages open={messages} close={() => discuss(false)} />}
    </>
  );
}
