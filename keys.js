// The controls: which keys and mouse drags do what. A preset, and on top of it what you changed (kept as the
// "controls" setting). Key combinations are strings such as "W", "Shift+Z", "Mod+S" (⌘ or Ctrl) or "ArrowUp".
import { computed, signal } from '@preact/signals';
import { pref, setPref } from './store.js';

export const MAC = /Mac|iPhone|iPad/.test(globalThis.navigator?.platform ?? '');

// [group, note, [[action, label]...]]. Fly keys only count while a "look around" drag is held, so they may repeat the others'.
/** @type {[string, string, [string, string][]][]} */
export const ACTIONS = [
  ['Tools', '', [['translate', 'Move'], ['rotate', 'Rotate'], ['scale', 'Scale'], ['sculpt', 'Sculpt the ground'], ['snap', 'Snap on or off'], ['stepDown', 'Finer grid step'], ['stepUp', 'Coarser grid step']]],
  ['View', '', [['focus', 'Fit the selection, or the whole map'], ['top', 'From the top'], ['front', 'From the front'], ['side', 'From the side'], ['help', 'Controls']]],
  ['Edit', '', [['undo', 'Undo'], ['redo', 'Redo'], ['duplicate', 'Duplicate'], ['copy', 'Copy'], ['paste', 'Paste where you look'], ['selectAll', 'Select all shown'], ['delete', 'Delete']]],
  ['File', '', [['save', 'Save as'], ['open', 'Open'], ['play', 'Load into game']]],
  ['Move the camera', 'Shift: faster', [['forward', 'Forward'], ['back', 'Back'], ['left', 'Left'], ['right', 'Right'], ['up', 'Up'], ['down', 'Down'], ['turnLeft', 'Turn left'], ['turnRight', 'Turn right']]],
  ['Fly', 'while holding a "look around" drag', [['flyForward', 'Forward'], ['flyBack', 'Back'], ['flyLeft', 'Left'], ['flyRight', 'Right'], ['flyUp', 'Up'], ['flyDown', 'Down']]],
];
const CAMERA = ACTIONS[4][2].map(([id]) => id), FLY = ACTIONS[5][2].map(([id]) => id);
export const isHeldAction = id => CAMERA.includes(id) || FLY.includes(id);   // works while its key is down; takes no modifiers
const rivals = (a, b) => FLY.includes(a) === FLY.includes(b);                // whether one key can't do both

export const DRAGS = { orbit: 'Orbit', pan: 'Pan', zoom: 'Zoom', look: 'Look around', none: 'Nothing' };
export const BUTTONS = { left: 'Left-drag', middle: 'Middle-drag', right: 'Right-drag' };
export const WHEEL = { zoom: 'Zoom', pan: 'Pan' };

const UNREAL = {
  keys: {
    translate: ['W'], rotate: ['E'], scale: ['R'], sculpt: ['T'], snap: ['G'], stepDown: ['['], stepUp: [']'],
    focus: ['F'], top: ['Alt+J'], front: ['Alt+H'], side: ['Alt+K'], help: ['?'],
    undo: ['Mod+Z'], redo: ['Mod+Shift+Z', 'Mod+Y'], duplicate: ['Mod+D'], copy: ['Mod+C'], paste: ['Mod+V'], selectAll: ['Mod+A'], delete: ['Delete', 'Backspace'],
    save: ['Mod+S'], open: ['Mod+O'], play: ['Mod+Enter'],
    forward: ['ArrowUp'], back: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], up: ['PageUp'], down: ['PageDown'], turnLeft: [], turnRight: [],
    flyForward: ['W'], flyBack: ['S'], flyLeft: ['A'], flyRight: ['D'], flyUp: ['E'], flyDown: ['Q'],
  },
  mouse: { left: ['orbit', 'pan', 'orbit'], middle: ['pan', 'pan', 'zoom'], right: ['look', 'pan', 'zoom'] },   // alone, with Shift, with Alt
  wheel: 'zoom',
};
const over = (keys, mouse = {}) => ({ keys: { ...UNREAL.keys, ...keys }, mouse: { ...UNREAL.mouse, ...mouse }, wheel: 'zoom' });
const MIDDLE_ORBITS = { middle: ['orbit', 'pan', 'pan'] };
export const PRESETS = {
  unreal: { name: 'Unreal / UDK', ...UNREAL },
  sketchup: { name: 'SketchUp', ...over({ translate: ['M'], rotate: ['Q'], scale: ['S'], focus: ['F', 'Shift+Z'] }, MIDDLE_ORBITS) },
  blender: { name: 'Blender', ...over({ translate: ['G'], rotate: ['R'], scale: ['S'], snap: ['Shift+Tab'], focus: ['F', 'Home'], duplicate: ['Shift+D', 'Mod+D'], delete: ['X', 'Delete', 'Backspace'] }, MIDDLE_ORBITS) },
  classic: { name: 'Classic (1 2 3, WASD)', ...over({ translate: ['1'], rotate: ['2'], scale: ['3'], forward: ['W'], back: ['S'], left: ['A'], right: ['D'], turnLeft: ['Q'], turnRight: ['E'] },
    { middle: ['zoom', 'zoom', 'zoom'], right: ['pan', 'orbit', 'pan'] }) },
};

/** @type {import('@preact/signals').Signal<{preset: string, keys: Record<string, string[]>, mouse: Record<string, string[]>, wheel?: string}>} */
const mine = signal({ preset: 'unreal', keys: {}, mouse: {}, ...pref('controls', {}) });
export const controls = computed(() => {
  const { preset, keys, mouse, wheel } = mine.value, base = PRESETS[preset] ?? PRESETS.unreal;
  return { preset: PRESETS[preset] ? preset : 'unreal', changed: !!(Object.keys(keys).length || Object.keys(mouse).length || wheel),
           keys: { ...base.keys, ...keys }, mouse: { ...base.mouse, ...mouse }, wheel: wheel ?? base.wheel };
});
const keep = next => { mine.value = next; setPref('controls', next); };
export const usePreset = preset => keep({ preset, keys: {}, mouse: {} });
export const setWheel = wheel => keep({ ...mine.value, wheel });
export const setDrag = (button, k, does) => keep({ ...mine.value, mouse: { ...mine.value.mouse, [button]: controls.value.mouse[button].map((v, j) => j === k ? does : v) } });
/** Puts `combo` (null: none) in place of an action's n-th key, or after its last. Another action it did gives it up: returned. */
export function setKey(id, n, combo) {
  const now = controls.value.keys, keys = { ...mine.value.keys };
  const taken = combo && Object.keys(now).find(other => other !== id && rivals(other, id) && now[other].includes(combo));
  if (taken) keys[taken] = now[taken].filter(c => c !== combo);
  const list = [...now[id]];
  list.splice(n, 1, ...(combo ? [combo] : []));
  keep({ ...mine.value, keys: { ...keys, [id]: [...new Set(list)] } });
  return taken || null;
}

// Keys and events
const NAMED = { ' ': 'Space' };
export function keyOf(e) {                        // the key alone; null for Shift, Ctrl and the like
  if (['Shift', 'Control', 'Alt', 'Meta', 'AltGraph', 'CapsLock', 'Dead', 'Process', 'Unidentified'].includes(e.key) && !(e.altKey && /^Key/.test(e.code))) return null;
  if (e.altKey && !e.getModifierState?.('AltGraph') && /^Key[A-Z]$/.test(e.code)) return e.code.slice(3);   // ⌥J types ∆ on a Mac
  return NAMED[e.key] ?? (e.key.length === 1 ? e.key.toUpperCase() : e.key);
}
export function comboOf(e) {
  const key = keyOf(e);
  if (!key) return null;
  const typed = e.getModifierState?.('AltGraph');   // [ and ] take AltGr on many keyboards: part of the key, not Ctrl+Alt
  const symbol = key.length === 1 && key.toLowerCase() === key.toUpperCase();   // and so is the Shift of ?
  return [!typed && (e.metaKey || e.ctrlKey) && 'Mod', !typed && e.altKey && 'Alt', e.shiftKey && !symbol && 'Shift', key].filter(Boolean).join('+');
}
export const actionOf = combo => Object.keys(controls.value.keys).find(id => !isHeldAction(id) && controls.value.keys[id].includes(combo));
export const cameraKey = key => CAMERA.some(id => controls.value.keys[id].includes(key));

const SHOWN = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Enter: '↵', PageUp: 'PgUp', PageDown: 'PgDn', ...(MAC ? { Backspace: '⌫', Delete: '⌦' } : {}) };
const MODS = MAC ? { Mod: '⌘', Alt: '⌥', Shift: '⇧' } : { Mod: 'Ctrl+', Alt: 'Alt+', Shift: 'Shift+' };
export function shown(combo) {
  const parts = combo.split(/\+(?=.)/), key = parts.pop();
  return (MAC ? parts.reverse() : parts).map(m => MODS[m]).join('') + (SHOWN[key] ?? key);
}
export const keyFor = id => controls.value.keys[id][0] ? shown(controls.value.keys[id][0]) : null;
/** `text` with the keys of `ids` after it in brackets, which the tooltips draw as keys */
export const hint = (text, ...ids) => { const keys = ids.map(keyFor).filter(Boolean); return keys.length ? `${text} (${keys.join(' and ')})` : text; };
