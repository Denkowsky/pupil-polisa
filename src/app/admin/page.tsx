import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AdminPanel } from '@/components/admin/panel';

export const metadata: Metadata = { title: 'Panel | SpokojnyOgon', robots: { index: false, follow: false } };

export default function AdminPage() {
  return <Suspense><AdminPanel /></Suspense>;
}
