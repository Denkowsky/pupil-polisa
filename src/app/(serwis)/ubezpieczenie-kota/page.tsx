import { SpeciesHubView } from '@/views/species-hub';
import { pageMetadata } from '@/lib/pages';
import { speciesHubPath } from '@/lib/species';

export const generateMetadata = () => pageMetadata(speciesHubPath('cat'));

export default function Page() {
  return <SpeciesHubView species="cat" />;
}
