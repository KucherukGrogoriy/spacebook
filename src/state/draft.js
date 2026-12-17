export const DRAFT_KEY = 'spacebook:draft:v1';
const VERSION = 1;

export const emptyDraft = () => ({
  spaceId: null,
  date: '',
  startHour: 9,
  hours: 1,
  people: 1,
  serviceIds: [],
});

function storageAvailable() {
  try {
    const k = '__sb_test__';
    localStorage.setItem(k, '1');
    localStorage.removeItem(k);
    return true;
  } catch {
    return false;
  }
}

function sanitize(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const draft = emptyDraft();

  const spaceId = Number(raw.spaceId);
  draft.spaceId = Number.isInteger(spaceId) && spaceId > 0 ? spaceId : null;

  draft.date = typeof raw.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.date)
    ? raw.date : '';

  const start = Number(raw.startHour);
  draft.startHour = Number.isInteger(start) && start >= 9 && start <= 19 ? start : 9;

  const hours = Number(raw.hours);
  draft.hours = Number.isInteger(hours) && hours >= 1 && hours <= 8 ? hours : 1;

  const people = Number(raw.people);
  draft.people = Number.isInteger(people) && people >= 1 ? people : 1;

  draft.serviceIds = Array.isArray(raw.serviceIds)
    ? [...new Set(raw.serviceIds.filter(id => typeof id === 'string'))]
    : [];

  return draft;
}

export function loadDraft() {
  if (!storageAvailable()) return emptyDraft();
  let raw;
  try {
    raw = localStorage.getItem(DRAFT_KEY);
  } catch {
    return emptyDraft();
  }
  if (!raw) return emptyDraft();

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== VERSION) return emptyDraft();
    return sanitize(parsed.draft ?? parsed) ?? emptyDraft();
  } catch {
    resetDraft();
    return emptyDraft();
  }
}

export function saveDraft(draft) {
  if (!storageAvailable()) return false;
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ version: VERSION, draft: sanitize(draft) }));
    return true;
  } catch {
    return false;
  }
}

export function resetDraft() {
  if (!storageAvailable()) return;
  try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
}

export function updateDraft(patch) {
  const next = { ...loadDraft(), ...patch };
  const clean = sanitize(next) ?? emptyDraft();
  saveDraft(clean);
  return clean;
}

export function applyRoomChange(draft, room) {
  const allowed = new Set(room?.services ?? []);
  const serviceIds = (draft.serviceIds ?? []).filter(id => allowed.has(id));
  return { ...draft, spaceId: room?.id ?? null, serviceIds };
}