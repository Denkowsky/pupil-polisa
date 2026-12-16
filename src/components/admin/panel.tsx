'use client';
import { ArrowUpRight, BookOpen, ChartLine, FileClock, FileInput, Image as ImageIcon, LogOut, Menu, MousePointerClick, Palette, Search, ShieldCheck, Tags, Type, Users, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { Logo } from '@/components/brand/logo';
import { LoadingRows } from '@/components/ui/states';
import { ROLE_LABELS, type AdminIdentity, type AuthState } from '@/lib/admin';
import { api } from './api';
import { AuditView } from './audit-view';
import { BlogView } from './blog/blog-view';
import { Login, PanelUnavailable, Setup } from './login';
import { OffersView } from './offers/offers-view';
import { PanelContext, TaskMessages, useTask } from './panel-context';
import { AnalyticsView } from './reports/analytics-view';
import { HeatmapView } from './reports/heatmap-view';
import { SeoView } from './reports/seo-view';
import { SecurityView } from './security-view';
import { MediaView } from './site/media-view';
import { TextsView } from './site/texts-view';
import { ThemeView } from './site/theme-view';
import { UpdatesView } from './updates/updates-view';
import { UsersView } from './users-view';

interface Tab {
  id: string;
  label: string;
  lead: string;
  icon: LucideIcon;
  view: ComponentType;
  adminOnly?: boolean;
}

/** Kolejne moduły dopisujemy tutaj: menu, okruszki, nagłówek i adres ?tab= powstają z tej listy. */
const TABS: [Tab, ...Tab[]] = [
  { id: 'offers', label: 'Oferty', lead: 'Przygotuj szkic, sprawdź warunki i link, a potem opublikuj wybraną wersję.', icon: Tags, view: OffersView },
  { id: 'updates', label: 'Aktualizacje', lead: 'Wczytaj oferty z pliku, sprawdź sieć partnerską i zobacz, co się zmieniło.', icon: FileInput, view: UpdatesView },
  { id: 'blog', label: 'Poradnik', lead: 'Pisz, planuj i publikuj wpisy działu Poradnik.', icon: BookOpen, view: BlogView },
  { id: 'texts', label: 'Treści', lead: 'Zmień teksty na stronie. Po zapisaniu widać je od razu.', icon: Type, view: TextsView },
  { id: 'media', label: 'Media', lead: 'Podmień zdjęcia ras i logotypy ofert, uzupełnij ich opisy.', icon: ImageIcon, view: MediaView },
  { id: 'theme', label: 'Wygląd', lead: 'Zmień kolory strony. Domyślna paleta pochodzi z brandbooka.', icon: Palette, view: ThemeView },
  { id: 'analytics', label: 'Analityka', lead: 'Zobacz, skąd i do których ofert przechodzą odwiedzający oraz o co pytają AI Doradcę.', icon: ChartLine, view: AnalyticsView },
  { id: 'seo', label: 'SEO', lead: 'Sprawdź, jak strona wypada w Google i Bing, i co poprawić w pierwszej kolejności.', icon: Search, view: SeoView },
  { id: 'heatmap', label: 'Heatmapa', lead: 'Zobacz, w co klikają odwiedzający i jak daleko przewijają stronę.', icon: MousePointerClick, view: HeatmapView },
  { id: 'audit', label: 'Historia zmian', lead: 'Kto, kiedy i co zmienił w panelu.', icon: FileClock, view: AuditView },
  { id: 'security', label: 'Bezpieczeństwo', lead: 'Zabezpiecz swoje konto kodem z telefonu.', icon: ShieldCheck, view: SecurityView },
  { id: 'users', label: 'Użytkownicy', lead: 'Redaktor przygotowuje szkice, Administrator publikuje i zarządza zespołem.', icon: Users, view: UsersView, adminOnly: true },
];

function Shell({ user, onLogout }: { user: AdminIdentity; onLogout: () => Promise<void> }) {
  const wanted = useSearchParams().get('tab');
  const tabs = TABS.filter((t) => !t.adminOnly || user.role === 'admin');
  const tab = tabs.find((t) => t.id === wanted) ?? TABS[0];
  const menu = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(tab.id);
  const { busy, error, run } = useTask();
  const View = tab.view;

  // Po zmianie zakładki czytnik ekranu zaczyna od jej tytułu.
  useEffect(() => {
    if (shown.current === tab.id) return;
    shown.current = tab.id;
    heading.current?.focus();
  }, [tab.id]);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[264px_1fr]">
      <header className="na-ciemnym bg-szary text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto lg:p-4">
        <div className="flex min-h-16 items-center justify-between gap-3 px-4 lg:px-2">
          <Link href="/admin/" className="rounded-etykieta py-2"><Logo tone="negatyw" width={176} label="SpokojnyOgon, panel" /></Link>
          <button type="button" popoverTarget="menu-panelu" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/40 px-4 text-[16px] font-semibold lg:hidden"><Menu size={20} aria-hidden />Menu</button>
        </div>
        <div ref={menu} id="menu-panelu" popover="auto" className="menu-panelu lg:mt-4">
          <nav aria-label="Nawigacja panelu">
            <ul className="grid gap-1">
              {tabs.map((t) => (
                <li key={t.id}>
                  <Link href={`/admin/?tab=${t.id}`} aria-current={t.id === tab.id ? 'page' : undefined} onClick={() => menu.current?.matches(':popover-open') && menu.current.hidePopover()}>
                    <t.icon size={20} aria-hidden />{t.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="mt-4 border-t border-white/15 pt-4 lg:mt-auto">
            <a href="/" target="_blank"><ArrowUpRight size={20} aria-hidden />Zobacz stronę<span className="sr-only"> (nowa karta)</span></a>
            <div className="px-3 py-3"><p className="text-[16px] leading-6 font-semibold break-words">{user.displayName}</p><p className="text-[14px] leading-5 text-jasny">{ROLE_LABELS[user.role]}</p></div>
            <button type="button" aria-disabled={busy || undefined} onClick={() => !busy && void run(onLogout)}><LogOut size={20} aria-hidden />Wyloguj się</button>
          </div>
        </div>
      </header>
      <main id="tresc" tabIndex={-1} className="min-w-0 px-4 py-6 outline-none md:px-8 md:py-8">
        <div className="mx-auto max-w-[1042px]">
          <nav aria-label="Okruszki"><ol className="flex gap-1.5 text-[14px] leading-5 text-lupek"><li>Panel</li><li aria-hidden>/</li><li aria-current="page">{tab.label}</li></ol></nav>
          <h1 ref={heading} tabIndex={-1} className="mt-3 outline-none md:text-[34px]! md:leading-[38px]!">{tab.label}</h1>
          <p className="mt-2 mb-6 text-lupek">{tab.lead}</p>
          {error && <div className="mb-5"><TaskMessages error={error} /></div>}
          <View key={tab.id} />
        </div>
      </main>
    </div>
  );
}

export function AdminPanel() {
  const { busy, error, run } = useTask();
  const [auth, setAuth] = useState<AuthState | null>(null);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => setAuth(await api<AuthState>('auth')), []);
  useEffect(() => void run(load), [load, run]);

  const onSignedOut = useCallback(() => {
    setNotice('Sesja wygasła. Zaloguj się ponownie.');
    setAuth((old) => old && { ...old, user: null });
  }, []);
  const onLogout = useCallback(async () => {
    await api('auth', { action: 'logout' });
    setNotice('');
    setAuth((old) => old && { ...old, user: null });
  }, []);
  const panel = useMemo(() => ({ user: auth?.user ?? null, reload: load, onSignedOut }), [auth?.user, load, onSignedOut]);

  if (!auth) {
    if (error) return <PanelUnavailable error={error} busy={busy} onRetry={() => void run(load)} />;
    return <main id="tresc" tabIndex={-1} className="kontener py-16"><h1 className="sr-only">Panel SpokojnyOgon</h1><LoadingRows label="Wczytuję panel" /></main>;
  }
  if (!auth.user) return auth.needsSetup ? <Setup allowed={auth.setupAllowed} onDone={load} /> : <Login notice={notice} onDone={load} />;
  return <PanelContext value={panel}><Shell user={auth.user} onLogout={onLogout} /></PanelContext>;
}
