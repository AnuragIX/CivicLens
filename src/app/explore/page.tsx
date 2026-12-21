import type { Metadata } from 'next';
import { PublicDiscovery } from '@/components/PublicDiscovery';

export const metadata: Metadata = {
  title: 'Explore Verified Issues | CivicLens',
  description:
    'Browse human-verified civic infrastructure issues on an interactive generalized vector map with ~200m privacy zones.',
};

export default function ExplorePage() {
  return <PublicDiscovery />;
}
