import data from './logo-data.json';

type Form = 'poziome' | 'napis' | 'znak' | 'plakietka';
type Tone = 'podstawowe' | 'negatyw' | 'czarne' | 'biale';

const COLORS: Record<Tone, { cat: string; tail: string }> = {
  podstawowe: { cat: '#2F4356', tail: '#E08A3C' },
  negatyw: { cat: '#FFFFFF', tail: '#E08A3C' },
  czarne: { cat: '#1D2731', tail: '#1D2731' },
  biale: { cat: '#FFFFFF', tail: '#FFFFFF' },
};

/** Poniżej tej szerokości brandbook każe użyć znaku na plakietce. */
export const MIN_HORIZONTAL_WIDTH = 140;

interface Props {
  form?: Form;
  tone?: Tone;
  /** Szerokość w pikselach; wysokość wynika z proporcji, więc logo nie da się rozciągnąć. */
  width: number;
  /** Pusty opis, gdy nazwa serwisu stoi obok albo logo jest ozdobą. */
  label?: string;
  className?: string;
}

function Mark({ cat, tail }: { cat: string; tail: string }) {
  const { mark } = data;
  return (
    <>
      {mark.tail.map((d) => <path key={d} fill={tail} d={d} />)}
      {mark.cat.map((d) => <path key={d} fill={cat} d={d} />)}
      <path fill={cat} stroke={cat} strokeWidth={mark.earStroke} strokeLinejoin="round" d={mark.ears} />
    </>
  );
}

/** Logo z krzywych brandbooka (scripts/brand/build-logos.py). Kot zawsze siedzi po lewej stronie ogona. */
export function Logo({ form = 'poziome', tone = 'podstawowe', width, label = 'SpokojnyOgon', className }: Props) {
  const colors = COLORS[tone];
  const shape = (form === 'poziome' || form === 'napis') && width < MIN_HORIZONTAL_WIDTH ? 'plakietka' : form;
  const size =
    shape === 'poziome' ? data.horizontal : shape === 'napis' ? data.wordmark : shape === 'znak' ? data.mark : { width: data.badge.size, height: data.badge.size };
  const a11y = label ? ({ role: 'img', 'aria-label': label } as const) : ({ 'aria-hidden': true } as const);

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${size.width} ${size.height}`}
      width={width}
      height={Math.round((width * size.height) / size.width)}
      className={className ? `logo ${className}` : 'logo'}
      {...a11y}
    >
      {shape === 'znak' && <Mark {...colors} />}
      {shape === 'plakietka' && (
        <>
          <rect width={data.badge.size} height={data.badge.size} rx={data.badge.radius} fill="#2F4356" />
          <g transform={`translate(${data.badge.x} ${data.badge.y}) scale(${data.badge.scale})`}>
            <Mark cat="#FBFAF8" tail="#E08A3C" />
          </g>
        </>
      )}
      {shape === 'poziome' && (
        <>
          <Mark {...colors} />
          <g transform={`translate(${data.horizontal.dx} ${data.horizontal.dy})`} fill={colors.cat}>
            <path d={data.horizontal.light} />
            <path d={data.horizontal.bold} />
          </g>
        </>
      )}
      {shape === 'napis' && (
        <>
          {data.wordmark.tail.map((d) => <path key={d} fill={colors.tail} d={d} />)}
          <path fill={colors.cat} d={data.wordmark.light} />
          <path fill={colors.cat} d={data.wordmark.bold} />
        </>
      )}
    </svg>
  );
}
