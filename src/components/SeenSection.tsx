// A Section that knows when it's first scrolled into view, so what's in it can
// come to life then. Straight inside a scrolling Screen.

import type { ReactNode } from 'react';

import { Section } from './SectionLabel.tsx';
import { useSeen } from './seen.ts';

export function SeenSection({ title, children }: { title: string; children: (seen: boolean) => ReactNode }) {
  const { seen, onLayout } = useSeen();
  return (
    <Section title={title} onLayout={onLayout}>
      {children(seen)}
    </Section>
  );
}
