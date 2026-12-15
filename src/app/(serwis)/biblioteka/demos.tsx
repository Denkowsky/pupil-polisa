'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { SelectField, TextField } from '@/components/ui/field';
import { ChoicePills } from '@/components/ui/choice';
import { useFormErrors, type Rules } from '@/components/ui/use-form-errors';

const rules: Rules = {
  rasa: (v) => (v ? undefined : 'Wybierz rasę z listy. Jeśli nie ma Twojej, wybierz „Inna rasa”.'),
  wiek: (v) => (/^\d{1,2}$/.test(v) && Number(v) <= 25 ? undefined : 'Podaj wiek psa w latach, np. 4.'),
};

export function FormDemo() {
  const [result, setResult] = useState('');
  const { errors, announcement, formProps } = useFormErrors(rules, (data) => setResult(`Formularz poprawny: wiek ${data.get('wiek')} lat.`));
  return (
    <form {...formProps} aria-label="Przykładowy formularz" className="grid gap-3 rounded-panel bg-white p-4 text-atrament">
      <ChoicePills legend="Zwierzę" hideLegend name="gatunek" defaultValue="pies" options={[{ value: 'pies', label: 'Pies' }, { value: 'kot', label: 'Kot' }]} />
      <SelectField label="Rasa" name="rasa" defaultValue="" error={errors.rasa}>
        <option value="" disabled>Wybierz rasę</option>
        <option value="labrador">Labrador</option>
        <option value="inna">Inna rasa</option>
      </SelectField>
      <TextField label="Wiek w latach" name="wiek" inputMode="numeric" autoComplete="off" error={errors.wiek} />
      <Button type="submit" className="mt-1">Porównaj oferty</Button>
      <p role="status" className="drobny empty:hidden">{result}</p>
      <p aria-live="polite" className="sr-only">{announcement}</p>
    </form>
  );
}

export function DialogDemo() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="drugi" onClick={() => setOpen(true)}>Otwórz okno</Button>
      <Dialog
        open={open}
        title="Wycofać ofertę?"
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button variant="drugi" autoFocus onClick={() => setOpen(false)}>Anuluj</Button>
            <Button onClick={() => setOpen(false)}>Wycofaj ofertę</Button>
          </>
        }
      >
        <p>Karta zniknie ze strony. Historia wersji zostanie w bazie i w każdej chwili opublikujesz ofertę ponownie.</p>
      </Dialog>
    </>
  );
}

export function BusyDemo() {
  const [busy, setBusy] = useState(false);
  return (
    <Button busy={busy} busyLabel="Zapisuję…" onClick={() => { setBusy(true); setTimeout(() => setBusy(false), 2000); }}>
      Zapisz szkic
    </Button>
  );
}
