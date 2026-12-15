import type { ComponentProps, ReactNode } from 'react';

interface PillOption { value: string; label: string; disabled?: boolean }
interface PillsProps {
  legend: string;
  /** Ukrywa legendę wzrokowo, gdy sens wynika z układu (np. Pies / Kot). */
  hideLegend?: boolean;
  name: string;
  options: PillOption[];
  defaultValue?: string;
  value?: string;
  onChange?: (value: string) => void;
}

export function ChoicePills({ legend, hideLegend, name, options, defaultValue, value, onChange }: PillsProps) {
  return (
    <fieldset>
      <legend className={hideLegend ? 'sr-only' : 'mb-1.5 text-[14px] leading-5 text-lupek'}>{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={option.value} className="pigulka">
            <input
              type="radio"
              name={name}
              value={option.value}
              disabled={option.disabled}
              {...(value === undefined ? { defaultChecked: defaultValue === option.value } : { checked: value === option.value, onChange: () => onChange?.(option.value) })}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

type MarkProps = Omit<ComponentProps<'input'>, 'type' | 'className'> & { children: ReactNode };

const row = 'inline-flex min-h-11 items-center gap-3 text-[16px] leading-6 has-disabled:cursor-not-allowed has-disabled:text-lupek';

export function Checkbox({ children, ...rest }: MarkProps) {
  return <label className={row}><input type="checkbox" className="znacznik" {...rest} /><span>{children}</span></label>;
}
export function Radio({ children, ...rest }: MarkProps) {
  return <label className={row}><input type="radio" className="znacznik" {...rest} /><span>{children}</span></label>;
}
export function Switch({ children, ...rest }: MarkProps) {
  return <label className={row}><input type="checkbox" role="switch" className="przelacznik" {...rest} /><span>{children}</span></label>;
}
