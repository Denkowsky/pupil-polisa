'use client';
import { ArrowUpRight, LoaderCircle, RotateCcw, SendHorizontal, Square } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Notice } from '@/components/ui/notice';
import { OFFER_LINK_REL } from '@/config/affiliate';
import { HISTORY_MAX, QUESTION_MAX, questionList, type AdvisorOffer, type AdvisorReply } from '@/lib/advisor';
import { outboundPath } from '@/lib/click-tracking';

export interface AdvisorTexts {
  title: string;
  intro: string;
  placeholder: string;
  questions: { general: string; breed: string; condition: string };
  disclaimer: string;
  data: string;
}
type Message = { id: number; role: 'user'; text: string } | { id: number; role: 'assistant'; text: string; offers: AdvisorOffer[] };

/** Odpowiedź modelu to zwykły tekst. Z formatowania przyjmujemy tylko listy i pogrubienia, bez HTML i linków. */
function Answer({ text }: { text: string }) {
  const bold = (line: string) => line.split(/(\*\*[^*]+\*\*)/).map((part, i) => (/^\*\*[^*]+\*\*$/.test(part) ? <strong key={i}>{part.slice(2, -2)}</strong> : part));
  const blocks: { list: boolean; lines: string[] }[] = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim().replace(/^#+\s*/, '');
    if (!line) continue;
    const item = line.match(/^(?:[-*•]|\d+[.)])\s+(.*)$/);
    const last = blocks.at(-1);
    if (item && last?.list) last.lines.push(item[1]!);
    else blocks.push({ list: Boolean(item), lines: [item?.[1] ?? line] });
  }
  return blocks.map((b, i) => (b.list ? <ul key={i} className="grid list-disc gap-1 pl-5">{b.lines.map((l, j) => <li key={j}>{bold(l)}</li>)}</ul> : <p key={i}>{bold(b.lines[0]!)}</p>));
}

function OfferLine({ offer, onLeave }: { offer: AdvisorOffer; onLeave: () => void }) {
  return (
    <li className="rounded-pole border border-linia bg-white p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="text-[16px]! leading-6!">{offer.name}</h3>
        <p className="font-semibold">{offer.price}</p>
      </div>
      <p className="drobny">{offer.insurer}</p>
      <p className="mt-2 text-[14px] leading-5">{offer.facts.join(', ')}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link className="btn btn-drugi btn-maly" href={`/ubezpieczyciel/${offer.slug}/`} onClick={onLeave}>Warunki<span className="sr-only">: {offer.name}</span></Link>
        <a className="btn btn-drugi btn-maly" href={outboundPath(offer.slug, 'advisor')} target="_blank" rel={OFFER_LINK_REL}>Zobacz ofertę<ArrowUpRight size={16} aria-hidden /><span className="sr-only">: {offer.name} (nowa karta)</span></a>
      </div>
    </li>
  );
}

export function AdvisorDialog({ open, onClose, texts, path }: { open: boolean; onClose: () => void; texts: AdvisorTexts; path: string }) {
  const id = useId();
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const field = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const pending = useRef<AbortController | null>(null);
  const counter = useRef(0);

  useEffect(() => {
    if (open) field.current?.focus();
  }, [open]);
  useEffect(() => () => pending.current?.abort(), []);
  // Po odpowiedzi pokazujemy jej początek, a nie koniec: długi tekst czyta się od góry.
  useEffect(() => {
    log.current?.lastElementChild?.scrollIntoView({ block: messages.at(-1)?.role === 'assistant' ? 'start' : 'nearest' });
  }, [messages, busy, error]);

  const send = async (value: string) => {
    const question = value.trim();
    if (question.length < 3 || busy) return;
    const controller = new AbortController();
    pending.current = controller;
    const history = messages.slice(-HISTORY_MAX).map(({ role, text }) => ({ role, text: text.slice(0, 4000) }));
    const asked = counter.current++;
    setMessages((old) => [...old, { id: asked, role: 'user', text: question }]);
    setDraft('');
    setError('');
    setBusy(true);
    try {
      const response = await fetch('/api/doradca/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question, path, history }), signal: controller.signal });
      const data = (await response.json().catch(() => null)) as (AdvisorReply & { error?: string }) | null;
      if (!response.ok || !data) throw new Error(data?.error);
      setMessages((old) => [...old, { id: counter.current++, role: 'assistant', text: data.answer, offers: data.offers }]);
    } catch (cause) {
      if (pending.current !== controller) return;
      // Pytanie bez odpowiedzi wraca do pola, żeby nie trzeba było pisać go od nowa.
      setMessages((old) => old.filter((m) => m.id !== asked));
      setDraft((current) => current || question);
      if (!controller.signal.aborted) setError((cause instanceof Error && !(cause instanceof TypeError) && cause.message) || 'Brak połączenia. Sprawdź internet i spróbuj ponownie.');
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  };
  const restart = () => {
    const running = pending.current;
    pending.current = null;
    running?.abort();
    setBusy(false);
    setMessages([]);
    setError('');
    field.current?.focus();
  };

  const suggestions = questionList(/^\/ubezpieczenie-(psa|kota)\/[^/]+\/$/.test(path) ? texts.questions.breed : /^\/choroby\/[^/]+\/$/.test(path) ? texts.questions.condition : texts.questions.general);
  return (
    <Dialog open={open} onClose={onClose} title={texts.title} wide>
      <div ref={log} role="log" aria-label="Rozmowa" aria-busy={busy} className="grid max-h-[calc(100dvh-25rem)] min-h-40 content-start gap-4 overflow-y-auto overscroll-contain text-[16px] leading-6" tabIndex={0}>
        {messages.length === 0 && !busy && (
          <div>
            <p>{texts.intro}</p>
            <ul className="mt-4 grid gap-2">{suggestions.map((q) => <li key={q}><button type="button" className="pigulka justify-start py-2 text-left" onClick={() => void send(q)}>{q}</button></li>)}</ul>
          </div>
        )}
        {messages.map((m) =>
          m.role === 'user' ? (
            <p key={m.id} className="ml-auto max-w-[85%] rounded-pole bg-srebro px-4 py-3 break-words whitespace-pre-line"><span className="sr-only">Twoje pytanie: </span>{m.text}</p>
          ) : (
            <div key={m.id} className="grid gap-3">
              <div className="grid gap-2 rounded-pole bg-mgla px-4 py-3 break-words"><span className="sr-only">Odpowiedź: </span><Answer text={m.text} /></div>
              {m.offers.length > 0 && <ul className="grid gap-2" aria-label="Oferty z porównania">{m.offers.map((o) => <OfferLine key={o.slug} offer={o} onLeave={onClose} />)}</ul>}
            </div>
          ),
        )}
        {busy && <p className="flex items-center gap-2 text-lupek"><LoaderCircle size={18} className="animate-spin" aria-hidden />Sprawdzam warunki polis…</p>}
        {error && <Notice tone="ostrzezenie" live>{error}</Notice>}
      </div>
      <form className="mt-4 border-t border-linia pt-4" onSubmit={(event) => { event.preventDefault(); void send(draft); }}>
        <label htmlFor={id} className="mb-1.5 block text-[14px] leading-5 text-lupek">Twoje pytanie</label>
        <textarea
          ref={field}
          id={id}
          className="pole min-h-19!"
          rows={2}
          maxLength={QUESTION_MAX}
          value={draft}
          placeholder={texts.placeholder}
          aria-describedby={`${id}-info`}
          enterKeyHint="send"
          data-private
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.shiftKey) return;
            event.preventDefault();
            // Enter, który zatwierdza znak w klawiaturze ekranowej (IME), nie wysyła pytania. 229 obsługuje Safari.
            if (!event.nativeEvent.isComposing && event.nativeEvent.keyCode !== 229) event.currentTarget.form?.requestSubmit();
          }}
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {/* Osobne klucze: zatrzymanie nie może zamienić się w wysłanie formularza w trakcie tego samego kliknięcia. */}
          {busy ? <Button key="stop" variant="drugi" onClick={() => pending.current?.abort()}><Square size={16} aria-hidden />Zatrzymaj</Button> : <Button key="wyslij" type="submit" aria-disabled={draft.trim().length < 3 || undefined}>Zapytaj<SendHorizontal size={18} aria-hidden /></Button>}
          {messages.length > 0 && <Button variant="tekst" onClick={restart}><RotateCcw size={18} aria-hidden />Nowa rozmowa</Button>}
          <span className="drobny ml-auto">{draft.length}/{QUESTION_MAX}</span>
        </div>
        <p id={`${id}-info`} className="drobny mt-3">{texts.disclaimer} {texts.data} <Link className="link" href="/polityka-prywatnosci/#doradca" onClick={onClose}>Polityka prywatności</Link></p>
      </form>
    </Dialog>
  );
}
