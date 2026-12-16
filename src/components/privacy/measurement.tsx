'use client';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { publicPath } from '@/lib/click-tracking';
import { CONSENT_EVENT, readConsent } from '@/lib/consent';
import { CLICKS_MAX, elementLabel, isRage, newThresholds, viewportOf, type HeatmapBatch } from '@/lib/heatmap';

const INTERACTIVE = "a,button,input,select,textarea,label,summary,[role='button'],[role='link'],[role='tab']";
const HEADINGS = 'h1,h2,h3,h4';

interface Deferred { readonly activated: boolean }
type Send = (url: string, init: RequestInit) => Deferred;

/** Wysyłka po opuszczeniu strony. Przeglądarki bez fetchLater wysyłają dane, gdy karta znika z widoku. */
const sendLater: Send = (url, init) => {
  const native = (globalThis as { fetchLater?: Send }).fetchLater;
  if (native) {
    try {
      return native.call(globalThis, url, init);
    } catch {
      // Przekroczony limit przeglądarki: zostaje wariant zastępczy.
    }
  }
  const state = { activated: false };
  const deliver = () => {
    if (document.visibilityState !== 'hidden') return;
    stop();
    state.activated = true;
    void fetch(url, { ...init, signal: null, keepalive: true }).catch(() => {});
  };
  const stop = () => document.removeEventListener('visibilitychange', deliver);
  document.addEventListener('visibilitychange', deliver);
  init.signal?.addEventListener('abort', stop);
  return state;
};

function collect(path: string): () => void {
  const viewport = viewportOf(window.innerWidth);
  const reached = new Set<number>();
  let presses: { time: number; x: number; y: number }[] = [];
  let data: HeatmapBatch = { path, viewport, clicks: [], view: true, reached: [] };
  let scheduled: Deferred | null = null;
  let controller: AbortController | null = null;

  const request = (): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  /** Po wysłaniu poprzedniej paczki zaczynamy nową, bez ponownego liczenia odsłony. */
  const renew = () => {
    if (scheduled?.activated) data = { path, viewport, clicks: [], view: false, reached: [] };
  };
  const schedule = () => {
    controller?.abort();
    controller = new AbortController();
    scheduled = sendLater('/api/pomiar/', { ...request(), signal: controller.signal });
  };
  const onScroll = () => {
    const seen = ((window.scrollY + window.innerHeight) / Math.max(1, document.documentElement.scrollHeight)) * 100;
    const fresh = newThresholds(seen, reached);
    if (fresh.length === 0) return;
    renew();
    for (const t of fresh) reached.add(t);
    data.reached = [...data.reached, ...fresh];
    schedule();
  };
  const onClick = (event: MouseEvent) => {
    const target = event.target;
    // Bez naszego pytania o zgodę, rozmowy z Doradcą i kliknięć wywołanych z klawiatury, które nie mają położenia.
    if (!event.isTrusted || event.detail === 0 || !(target instanceof Element) || target.closest('[data-bez-pomiaru]')) return;
    renew();
    if (data.clicks.length >= CLICKS_MAX) return;
    const press = { time: event.timeStamp, x: event.pageX, y: event.pageY };
    const rage = isRage(presses, press);
    presses = [...presses.slice(-4), press];
    const control = target.closest(INTERACTIVE);
    const heading = control ? null : target.closest(HEADINGS);
    const element = control ?? heading ?? target;
    const { scrollWidth, scrollHeight } = document.documentElement;
    const percent = (value: number, total: number) => Math.round(Math.min(100, Math.max(0, (value / Math.max(1, total)) * 100)) * 100) / 100;
    const label = elementLabel(element.tagName.toLowerCase(), element.getAttribute('aria-label') ?? element.textContent ?? '', heading !== null);
    data.clicks = [...data.clicks, { x: percent(press.x, scrollWidth), y: percent(press.y, scrollHeight), element: label, interactive: control !== null, rage }];
    schedule();
  };

  onScroll();
  if (!scheduled) schedule();
  window.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('click', onClick, { capture: true, passive: true });
  return () => {
    window.removeEventListener('scroll', onScroll);
    document.removeEventListener('click', onClick, { capture: true });
    controller?.abort();
    // Przejście na inną podstronę wysyła paczkę od razu. Cofnięta zgoda: niczego nie wysyłamy.
    if (!scheduled?.activated && readConsent()?.measurement) void fetch('/api/pomiar/', { ...request(), keepalive: true }).catch(() => {});
  };
}

/** Pomiar do heatmapy. Działa tylko po wyrażeniu zgody i nie tworzy żadnego identyfikatora. */
export function Measurement() {
  const pathname = usePathname();
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    const sync = () => setAllowed(window.self === window.top && readConsent()?.measurement === true);
    sync();
    window.addEventListener(CONSENT_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CONSENT_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);
  const path = publicPath(pathname);
  useEffect(() => (allowed && path ? collect(path) : undefined), [allowed, path]);
  return null;
}
