export const WORKSPACE_NAV = [
  ['abstract', 'Abstract'], ['mission', 'Mission'], ['pitch', 'FREYA Pitch'],
  ['scad', 'CAD & SCAD'], ['mission-sim', 'Mission Sim'], ['science', 'Science Sim'],
  ['flight', 'Flight & Trades'], ['requirements', 'Requirements Spec'], ['reference', 'Reference'],
] as const;
export type WorkspaceView = typeof WORKSPACE_NAV[number][0];
export const STUDY_HASH = '#science-experiment-trade-study';

export function readWorkspaceLocation(url: URL): { view: WorkspaceView; flight: 'edl'|'trades'|'formulas'|'science-experiment'|'compatibility'; science: 'animation'|'assay'|'hardware'|'loc' } {
  const requested = url.searchParams.get('view');
  const flight = url.searchParams.get('flight');
  const science = url.searchParams.get('science');
  const view = WORKSPACE_NAV.find(([id]) => id === requested)?.[0] ?? 'mission';
  return {
    view: url.hash === STUDY_HASH ? 'flight' as const : view,
    flight: url.hash === STUDY_HASH ? 'science-experiment' as const
      : flight === 'compatibility' ? 'trades' : flight === 'trades' || flight === 'formulas' || flight === 'science-experiment' ? flight : 'edl' as const,
    science: science === 'loc' ? 'assay' : science === 'assay' || science === 'hardware' ? science : 'animation' as const,
  };
}

export function workspaceHref(view: WorkspaceView, options: { flight?: string; science?: string; hash?: string } = {}) {
  const params = new URLSearchParams({view});
  if (view === 'flight' && options.flight && options.flight !== 'edl') params.set('flight', options.flight);
  if (view === 'science' && options.science && options.science !== 'animation') params.set('science', options.science);
  return '/?' + params + (options.hash || '');
}
