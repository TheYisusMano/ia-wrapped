import { Suspense } from 'react';
import { RewindFlow } from '@/components/rewind-flow';

export default function RewindFlowLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<p className="notice" role="status">Preparando AI Wrapped…</p>}>
      <RewindFlow />
      {children}
    </Suspense>
  );
}
