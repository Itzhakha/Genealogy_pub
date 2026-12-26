import { useSyncExternalStore } from 'react';

export type Route =
  | { page: 'tree'; id?: string }
  | { page: 'person'; id: string }
  | { page: 'people' };

/** Pages live in the URL's hash, so the site needs no server rules and links can be shared. */
export function parseRoute(hash: string): Route {
  if (hash === '#people') return { page: 'people' };
  const match = /^#(tree|person)-([\w-]+)$/.exec(hash);
  if (match?.[1] === 'person') return { page: 'person', id: match[2]! };
  return { page: 'tree', id: match?.[2] };
}

export const treeLink = (id: string) => `#tree-${id}`;
export const personLink = (id: string) => `#person-${id}`;

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

export function useRoute(): Route {
  return parseRoute(useSyncExternalStore(subscribe, () => window.location.hash));
}
