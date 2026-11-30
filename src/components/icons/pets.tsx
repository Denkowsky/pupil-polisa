/** Ikony psa i kota dla wysp Preact — te same ścieżki co PetArtwork.astro. */
import { CAT, DOG, type PetShape } from './petPaths';

interface IconProps {
  class?: string;
  strokeWidth?: number;
}

function PetIcon({ shape, class: className, strokeWidth = 1.5 }: IconProps & { shape: PetShape }) {
  return (
    <svg
      viewBox="0 0 24 24"
      class={className}
      fill="none"
      stroke="currentColor"
      stroke-width={strokeWidth}
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      {shape.strokes.map((d) => (
        <path key={d} d={d} />
      ))}
      {shape.fills.map((d) => (
        <path key={d} d={d} fill="currentColor" stroke="none" />
      ))}
    </svg>
  );
}

export const DogIcon = (p: IconProps) => <PetIcon shape={DOG} {...p} />;
export const CatIcon = (p: IconProps) => <PetIcon shape={CAT} {...p} />;
export const SpeciesIcon = ({ species, ...p }: IconProps & { species: 'dog' | 'cat' }) =>
  species === 'dog' ? <DogIcon {...p} /> : <CatIcon {...p} />;
