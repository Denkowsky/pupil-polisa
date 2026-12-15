'use client';
import { Plus, Trash2 } from 'lucide-react';
import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/choice';
import { Dialog } from '@/components/ui/dialog';
import { SelectField, TextAreaField, TextField } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { PRODUCT_TYPE_LABELS } from '@/lib/insurers';
import { EMPTY_FORM, formFromOffer, offerFromForm, type OfferForm } from '@/lib/offer-form';
import type { AdminOffer, OfferInput, VerifiableField } from '@/lib/offer-input';
import { TaskMessages, useTask } from '../panel-context';

interface Props {
  /** Brak oznacza nową ofertę. */
  offer?: AdminOffer | undefined;
  onClose: () => void;
  onSave: (input: OfferInput, validUntil: string | null) => Promise<void>;
}

type TextKey = { [K in keyof OfferForm]: OfferForm[K] extends string ? K : never }[keyof OfferForm];

function Group({ title, lead, children }: { title: string; lead?: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0 border-t border-linia pt-5">
      <legend className="float-left mb-3 w-full font-display text-[20px] leading-[26px] font-bold">{title}</legend>
      {lead && <p className="clear-both -mt-2 mb-4 text-[16px] leading-6 text-lupek">{lead}</p>}
      <div className="clear-both grid gap-5">{children}</div>
    </fieldset>
  );
}

export function OfferEditor({ offer, onClose, onSave }: Props) {
  const [initial] = useState<OfferForm>(() => (offer ? formFromOffer(offer.input, offer.validUntil) : EMPTY_FORM));
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [leaving, setLeaving] = useState(false);
  const { busy, error, run } = useTask();
  const element = useRef<HTMLFormElement>(null);

  const set = <K extends keyof OfferForm>(key: K, value: OfferForm[K]) => {
    setForm((old) => ({ ...old, [key]: value }));
    clear(key);
  };
  const clear = (field: string) => setErrors((old) => (old[field] ? Object.fromEntries(Object.entries(old).filter(([k]) => k !== field)) : old));

  const field = (key: TextKey, label: string, extra: { hint?: string; maxLength?: number; required?: boolean; placeholder?: string } = {}) => ({
    label,
    name: key,
    value: form[key] as string,
    onChange: (e: { target: { value: string } }) => set(key, e.target.value as never),
    autoComplete: 'off',
    ...(errors[key] && { error: errors[key] }),
    ...extra,
  });
  const amount = (key: TextKey, label: string, hint?: string) => <TextField {...field(key, label, hint ? { hint } : {})} inputMode="decimal" placeholder="Nie podano" />;

  /** Dopisek i znacznik „do potwierdzenia” dla jednego parametru. */
  const meta = (key: VerifiableField, { note = true }: { note?: boolean } = {}) => (
    <div className="grid items-end gap-x-5 gap-y-1 sm:grid-cols-2">
      {note && (
        <TextField
          label="Dopisek widoczny na stronie"
          name={`note.${key}`}
          placeholder="np. od wariantu Plus"
          autoComplete="off"
          maxLength={120}
          value={form.notes[key] ?? ''}
          error={errors[`note.${key}`]}
          onChange={(e) => {
            setForm((old) => ({ ...old, notes: { ...old.notes, [key]: e.target.value } }));
            clear(`note.${key}`);
          }}
        />
      )}
      <Checkbox checked={form.pending.includes(key)} onChange={(e) => set('pending', e.target.checked ? [...form.pending, key] : form.pending.filter((p) => p !== key))}>
        Do potwierdzenia w OWU
      </Checkbox>
    </div>
  );
  const param = (title: string, key: VerifiableField, children: ReactNode, options?: { note?: boolean }) => (
    <div role="group" aria-label={title} className="grid gap-4 rounded-pole border border-linia p-4">
      <p className="font-semibold">{title}</p>
      {children}
      {meta(key, options)}
    </div>
  );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = offerFromForm(form);
    if (!result.ok) {
      setErrors(result.errors);
      // Kolejność pól na ekranie, nie kolejność błędów.
      requestAnimationFrame(() => {
        const first = element.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
        first?.focus();
        first?.scrollIntoView({ block: 'center' });
      });
      return;
    }
    void run(() => onSave(result.input, result.validUntil));
  };
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const canClose = () => {
    if (busy) return false;
    if (dirty) setLeaving(true);
    return !dirty;
  };
  const errorCount = Object.keys(errors).length;

  return (
    <Dialog open wide title={offer ? `Edytuj ofertę: ${offer.input.productName}` : 'Dodaj ofertę'} onClose={onClose} canClose={canClose}>
      <form ref={element} noValidate onSubmit={submit} className="grid gap-6">
        <p className="text-[16px] leading-6 text-lupek">Zapisujesz szkic. Na stronie zostaje dotychczasowa wersja, dopóki Administrator nie opublikuje nowej. Puste pole oznacza „nie podano”, a nie zero.</p>

        <Group title="Produkt i link">
          <div className="grid items-start gap-5 sm:grid-cols-2">
            <TextField {...field('insurerName', 'Ubezpieczyciel', { maxLength: 80, required: true })} />
            <TextField {...field('productName', 'Nazwa produktu', { maxLength: 120, required: true, ...(!offer && { hint: 'Z nazwy powstanie adres strony oferty. Później się nie zmieni.' }) })} />
            <TextField {...field('distributor', 'Sprzedawca, jeśli inny niż ubezpieczyciel', { maxLength: 80 })} />
            <SelectField label="Typ produktu" name="productType" value={form.productType} onChange={(e) => set('productType', e.target.value as OfferForm['productType'])}>
              {Object.entries(PRODUCT_TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </SelectField>
            <TextField {...field('mark', 'Symbol marki', { maxLength: 3, required: true, hint: 'Od 1 do 3 znaków. Widać go tylko w panelu.' })} />
            <fieldset aria-describedby={errors.species ? 'species-error' : undefined}>
              <legend className="mb-1.5 text-[14px] leading-5 text-lupek">Zwierzęta</legend>
              <div className="flex gap-6">
                <Checkbox checked={form.dog} aria-invalid={!!errors.species} onChange={(e) => { set('dog', e.target.checked); clear('species'); }}>Psy</Checkbox>
                <Checkbox checked={form.cat} aria-invalid={!!errors.species} onChange={(e) => { set('cat', e.target.checked); clear('species'); }}>Koty</Checkbox>
              </div>
              {errors.species && <p id="species-error" className="mt-1.5 text-[14px] leading-5 font-semibold text-czerwien">{errors.species}</p>}
            </fieldset>
          </div>
          <TextField {...field('affiliateUrl', 'Link do oferty', { maxLength: 2000, required: true, placeholder: 'https://', hint: 'Wklej cały adres, razem z parametrami śledzącymi, jeśli są.' })} type="url" inputMode="url" spellCheck={false} />
          {meta('affiliateUrl', { note: false })}
          <TextField {...field('owuUrl', 'Link do OWU lub karty produktu', { maxLength: 2000, placeholder: 'https://' })} type="url" inputMode="url" spellCheck={false} />
          {meta('owuUrl', { note: false })}
        </Group>

        <Group title="Parametry" lead="Przepisz je z OWU. Odznacz „Do potwierdzenia”, gdy znajdziesz wartość w aktualnym dokumencie.">
          {param('Składka miesięczna od', 'monthlyPremiumFromPLN', (
            <div className="grid items-start gap-5 sm:grid-cols-2">
              {form.dog && amount('premiumDog', 'Pies, zł')}
              {form.cat && amount('premiumCat', 'Kot, zł')}
            </div>
          ))}
          {param('Suma ubezpieczenia', 'sumInsuredPLN', (
            <>
              <div className="grid items-start gap-5 sm:grid-cols-2">
                {amount('sumMin', 'Najniższa, zł')}
                {amount('sumMax', 'Najwyższa, zł')}
              </div>
              <Checkbox checked={form.sumUnlimited} onChange={(e) => set('sumUnlimited', e.target.checked)}>Jest też wariant bez rocznego limitu</Checkbox>
            </>
          ))}
          {param('Udział własny', 'deductible', (
            <div className="grid items-start gap-5 sm:grid-cols-2">
              <SelectField label="Sposób liczenia" name="deductibleType" value={form.deductibleType} onChange={(e) => { set('deductibleType', e.target.value as OfferForm['deductibleType']); clear('deductibleValue'); }}>
                <option value="">Nie podano</option>
                <option value="none">Bez udziału własnego</option>
                <option value="percent">Procent rachunku</option>
                <option value="percent-above">Procent powyżej progu</option>
                <option value="fixed">Kwota od szkody</option>
                <option value="choice">Do wyboru przez kupującego</option>
              </SelectField>
              {(form.deductibleType === 'percent' || form.deductibleType === 'percent-above') && amount('deductibleValue', 'Procent')}
              {form.deductibleType === 'fixed' && amount('deductibleValue', 'Kwota, zł')}
              {form.deductibleType === 'percent-above' && amount('deductibleThreshold', 'Próg, zł')}
              {form.deductibleType === 'choice' && <TextField {...field('deductibleAmounts', 'Kwoty na okres umowy, zł', { placeholder: 'np. 300, 2000' })} />}
              {form.deductibleType === 'choice' && <TextField {...field('deductibleRefunds', 'Zwrot, %', { placeholder: 'np. 70, 80, 90' })} />}
            </div>
          ))}
          {param('Karencje w dniach', 'waitingPeriodDays', (
            <div className="grid items-start gap-5 sm:grid-cols-3">
              {amount('waitAccident', 'Wypadki', '0 oznacza brak karencji.')}
              {amount('waitIllness', 'Choroby')}
              {amount('waitOrthopedic', 'Ortopedia')}
            </div>
          ))}
          {param('Umowa przed którymi urodzinami', 'entryBeforeBirthday', (
            <div className="grid items-start gap-5 sm:grid-cols-2">
              {form.dog && amount('beforeDog', 'Pies', '8 oznacza, że ośmiolatek już się nie kwalifikuje.')}
              {form.cat && amount('beforeCat', 'Kot')}
            </div>
          ))}
          {([['Choroby przewlekłe', 'chronic', 'coversChronicConditions'], ['Wady wrodzone', 'congenital', 'coversCongenitalConditions']] as const).map(([title, key, verifiable]) => (
            <div key={key}>
              {param(title, verifiable, (
                <SelectField label="Czy polisa je obejmuje" name={key} value={form[key]} onChange={(e) => set(key, e.target.value as OfferForm['chronic'])}>
                  <option value="">Do wyjaśnienia</option><option value="tak">Tak</option><option value="nie">Nie</option>
                </SelectField>
              ))}
            </div>
          ))}
          {param('OC opiekuna', 'thirdPartyLiability', (
            <SelectField label="Dostępność" name="liability" value={form.liability} onChange={(e) => set('liability', e.target.value as OfferForm['liability'])}>
              <option value="">Nie podano</option><option value="included">W pakiecie</option><option value="optional">Za dopłatą</option><option value="none">Brak</option>
            </SelectField>
          ))}
          {param('Limit na leki', 'medicationLimitPLN', amount('medication', 'Kwota, zł'))}
          <div className="grid gap-x-6 sm:grid-cols-3">
            {([['insurerName', 'Ubezpieczyciel do potwierdzenia'], ['productName', 'Nazwa do potwierdzenia'], ['species', 'Zwierzęta do potwierdzenia']] as const).map(([key, label]) => (
              <Checkbox key={key} checked={form.pending.includes(key)} onChange={(e) => set('pending', e.target.checked ? [...form.pending, key] : form.pending.filter((p) => p !== key))}>{label}</Checkbox>
            ))}
          </div>
        </Group>

        <Group title="Opis na stronie" lead="Do publikacji potrzebne są: „Komu pasuje”, co najmniej jedna mocna strona i jedno ograniczenie oraz opis zgłaszania szkody.">
          <TextAreaField {...field('bestFor', 'Komu pasuje', { maxLength: 220, hint: `${form.bestFor.length} z 220 znaków` })} />
          <TextAreaField {...field('pros', 'Mocne strony', { hint: 'Każda w osobnym wierszu, do 6.' })} rows={4} />
          <TextAreaField {...field('cons', 'Ograniczenia', { hint: 'Każde w osobnym wierszu, do 6. Pierwsze widać w rankingu.' })} rows={4} />
          <TextAreaField {...field('claim', 'Jak zgłosić szkodę', { maxLength: 400, hint: `${form.claim.length} z 400 znaków` })} />
          <TextAreaField {...field('additionalCosts', 'Dodatkowe opłaty', { maxLength: 1000, hint: 'Np. opłata za abonament albo za płatność w ratach.' })} />
          <TextAreaField {...field('example', 'Przykład wyliczenia', { maxLength: 2000, hint: 'Np. ile zwróci polisa przy operacji za 8000 zł.' })} />
          <div className="grid gap-4">
            <p className="font-semibold">Pytania i odpowiedzi</p>
            {form.faq.map((item, i) => {
              const change = (part: 'question' | 'answer', value: string) => {
                setForm((old) => ({ ...old, faq: old.faq.map((f, n) => (n === i ? { ...f, [part]: value } : f)) }));
                clear(`faq.${i}.${part}`);
              };
              return (
                <div key={i} role="group" aria-label={`Pytanie ${i + 1}`} className="grid gap-4 rounded-pole border border-linia p-4">
                  <TextField label={`Pytanie ${i + 1}`} name={`faq.${i}.question`} maxLength={160} value={item.question} error={errors[`faq.${i}.question`]} onChange={(e) => change('question', e.target.value)} />
                  <TextAreaField label="Odpowiedź" name={`faq.${i}.answer`} maxLength={900} value={item.answer} error={errors[`faq.${i}.answer`]} onChange={(e) => change('answer', e.target.value)} />
                  <div>
                    <Button variant="tekst" size="maly" onClick={() => { setForm((old) => ({ ...old, faq: old.faq.filter((_, n) => n !== i) })); setErrors((old) => Object.fromEntries(Object.entries(old).filter(([k]) => !k.startsWith('faq.')))); }}>
                      <Trash2 size={16} aria-hidden />Usuń pytanie<span className="sr-only"> {i + 1}</span>
                    </Button>
                  </div>
                </div>
              );
            })}
            {form.faq.length < 6 && <div><Button variant="drugi" size="maly" onClick={() => setForm((old) => ({ ...old, faq: [...old.faq, { question: '', answer: '' }] }))}><Plus size={16} aria-hidden />Dodaj pytanie</Button></div>}
          </div>
        </Group>

        <Group title="Źródła i ważność">
          <TextAreaField {...field('sources', 'Źródła', { hint: 'Adresy dokumentów i stron, każdy w osobnym wierszu. Widać je na stronie „Jak liczymy ranking”.' })} rows={4} spellCheck={false} />
          <div className="grid items-start gap-5 sm:grid-cols-2">
            <TextField {...field('checkedAt', 'Data sprawdzenia w OWU')} type="date" />
            <TextField {...field('validUntil', 'Oferta ważna do', { hint: 'Czas lokalny. Po tej chwili oferta zniknie ze strony w ciągu 10 minut.' })} type="datetime-local" />
          </div>
          <TextAreaField {...field('editorNotes', 'Notatki redakcji', { maxLength: 2000, hint: 'Widać je tylko w panelu.' })} rows={3} />
        </Group>

        <div className="sticky bottom-[-16px] -mx-4 -mb-4 grid gap-3 border-t border-linia bg-white px-4 py-4 sm:bottom-[-24px] sm:-mx-6 sm:-mb-6 sm:px-6">
          {errorCount > 0 && <Notice tone="ostrzezenie" live>{errors.form ?? `Popraw zaznaczone pola: ${errorCount}.`}</Notice>}
          <TaskMessages error={error} />
          {leaving && dirty ? (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-semibold">Masz niezapisane zmiany.</p>
              <div className="flex flex-wrap gap-2"><Button variant="drugi" onClick={onClose}>Odrzuć zmiany</Button><Button onClick={() => setLeaving(false)}>Wróć do edycji</Button></div>
            </div>
          ) : (
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="drugi" onClick={() => canClose() && onClose()}>Anuluj</Button>
              <Button type="submit" busy={busy} busyLabel="Zapisuję…">Zapisz szkic</Button>
            </div>
          )}
        </div>
      </form>
    </Dialog>
  );
}
