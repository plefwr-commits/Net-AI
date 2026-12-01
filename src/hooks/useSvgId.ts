// A gradient id unique to one component instance. SVG ids are global on web, and
// with a stack of screens two copies of the same component can be mounted at
// once; a shared id would make one of them lose its gradient.

import { useId } from 'react';

export function useSvgId(name: string): string {
  return `${name}-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
}
