const bookmarkKey = 'mri-ar:ucsf-pdgm-0004:view:v1';

type View = { position: [number, number, number]; target: [number, number, number] };

function isPoint(value: unknown): value is View['position'] {
  return Array.isArray(value) && value.length === 3 && value.every(Number.isFinite);
}

export function readBookmark(): View | undefined {
  const saved = localStorage.getItem(bookmarkKey);
  if (!saved) return;
  const view = JSON.parse(saved);
  if (isPoint(view?.position) && isPoint(view?.target)) return view;
}

export function saveBookmark(view: View) {
  localStorage.setItem(bookmarkKey, JSON.stringify(view));
}
