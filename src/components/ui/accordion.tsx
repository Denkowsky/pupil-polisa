import { ChevronDown } from 'lucide-react';

export function Accordion({ items, label }: { items: { question: string; answer: string }[]; label: string }) {
  return (
    <div role="group" aria-label={label} className="border-t border-linia">
      {items.map((item) => (
        <details key={item.question} className="pytanie">
          <summary>{item.question}<ChevronDown size={20} aria-hidden /></summary>
          <p className="max-w-[720px] pb-5">{item.answer}</p>
        </details>
      ))}
    </div>
  );
}
