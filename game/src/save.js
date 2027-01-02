// localStorage save: medals, cleared problems, best results, settings.
const KEY = 'cracked-house-save-v1';
const DEFAULTS = { medals: [], scenariosCleared: [], wins: 0, matches: 0,
  bestMargin: 0, muted: false, skipIndex: 0, ends: 4, ice: 'standard', winsByIce: [] };
export function loadSave() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
  catch { return { ...DEFAULTS }; }
}
export function storeSave(save) {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ }
}
export function awardMedal(save, id, announce) {
  if (save.medals.includes(id)) return false;
  save.medals.push(id); storeSave(save);
  if (announce) announce(id);
  return true;
}
