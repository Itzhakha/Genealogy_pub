import { useSyncExternalStore } from 'react';

export type Route =
  | { page: 'home' }
  | { page: 'timeline' }
  | { page: 'tree'; id?: string }
  | { page: 'person'; id: string }
  | { page: 'edit'; id: string }
  | { page: 'people' }
  | { page: 'map'; id?: string };

/** Pages live in the URL's hash, so the site needs no server rules and links can be shared. */
export function parseRoute(hash: string): Route {
  if (hash === '#tree') return { page: 'tree' };
  if (hash === '#timeline') return { page: 'timeline' };
  if (hash === '#people') return { page: 'people' };
  if (hash === '#map') return { page: 'map' };
  const match = /^#(tree|person|map|edit)-([\w-]+)$/.exec(hash);
  if (match?.[1] === 'person') return { page: 'person', id: match[2]! };
  if (match?.[1] === 'edit') return { page: 'edit', id: match[2]! };
  if (match?.[1] === 'map') return { page: 'map', id: match[2] };
  if (match) return { page: 'tree', id: match[2] };
  return { page: 'home' };
}

export const treeLink = (id: string) => `#tree-${id}`;
export const mapLink = (id: string) => `#map-${id}`;
export const editLink = (id: string) => `#edit-${id}`;
export const personLink = (id: string) => `#person-${id}`;

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

export function useRoute(): Route {
  return parseRoute(useSyncExternalStore(subscribe, () => window.location.hash));
}
