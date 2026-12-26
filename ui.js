// The editor's panels: Preact components (htm, no build step) over `ui`, a store of signals. What they show is
// computed from the document (panels.js, main.js); mountUI(act) hands the components the actions their clicks call.
import { h, render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { html } from 'htm/preact';
import { signal } from '@preact/signals';
import { ACTIONS, BUTTONS, DRAGS, MAC, PRESETS, WHEEL, comboOf, controls, hint, isHeldAction, keyFor, keyOf, setDrag, setKey, setWheel, shown, usePreset } from './keys.js';

export const SNAP_STEPS = [10, 25, 50, 100, 250, 500];
const MOD = MAC ? '⌘' : 'Ctrl+';
export const ui = {
  mode: signal('translate'),                     // the gizmo's tool
  axis: signal(null),                            // the gizmo handle last clicked ('X', 'XZ', 'XYZ'; three's axes): typed numbers go to it
  sculpting: signal(false), canSculpt: signal(true),
  snap: signal(false), snapStep: signal(50),
  view: signal({ checkpoints: true, volumes: false, markers: true, huge: false, ids: false, playMotion: true, gameTextures: false }),
  helpOpen: signal(false),
  status: signal({ text: '', kind: '' }),
  slot: signal(null),                            // what Load into game last put in the game, as a line
  ask: signal(null),                             // {text, ok, answer(yes or the text typed), input?: its first text} while the dialog is up
  tab: signal('map'),                            // the left panel: 'map' or 'add'
  filter: signal(''), reveal: signal(null), count: signal(''),
  paletteFilter: signal(''), picked: signal(null),
  brushTool: signal('raise'), brushSize: signal(1200), brushStrength: signal(30),
  scriptOpen: signal(false),
  loading: signal(null),                         // the message over the view while a map opens; null: none
  // Computed elsewhere: modes (the tools the selection allows; null: all), mapName, mapTitle, dirty; the Map list
  // and the Add palette as trees of folds {key, text, open, children (only when open)} and rows (outline rows {uid,
  // text, title, sel, top, eye: {some, every} hidden in the view}, palette rows {value, text, title, top}); surfaces
  // [{value, text, group?}] and terrain {options, value, locked}; inspect (null with nothing selected, {many, kinds}
  // for several, else panels.js inspect()) and mapProps; scriptSource, scriptStatus {text, error}, scriptEvents [{label, event}].
};

// The Lucide icons the panels use (lucide.dev, ISC licence): a path's data, or [element, attributes]
const ICONS = {"BookOpen":["M12 5v16","M20.001 19A2 2 0 0022 17V5a2 2 0 00-1.999-2L16 3.002A5 5 0 0012 5a5 5 0 00-4-2H4a2 2 0 00-2 2v12a2 2 0 001.999 2H8a5 5 0 014 2 5 5 0 014-2z"],"ChevronDown":["m6 9 6 6 6-6"],"CircleHelp":[["circle",{"cx":"12","cy":"12","r":"10"}],"M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3","M12 17h.01"],"CodeXml":["m18 16 4-4-4-4","m6 8-4 4 4 4","m14.5 4-5 16"],"Coffee":["M10 2v2","M14 2v2","M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1","M6 2v2"],"EllipsisVertical":[["circle",{"cx":"12","cy":"12","r":"1"}],["circle",{"cx":"12","cy":"5","r":"1"}],["circle",{"cx":"12","cy":"19","r":"1"}]],"Eye":["M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0",["circle",{"cx":"12","cy":"12","r":"3"}]],"EyeOff":["M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49","M14.084 14.158a3 3 0 0 1-4.242-4.242","M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143","m2 2 20 20"],"FilePlus":["M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z","M14 2v5a1 1 0 0 0 1 1h5","M9 15h6","M12 18v-6"],"FolderOpen":["m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2"],"Github":["M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4","M9 18c-4.51 2-5-2-7-2"],"Gamepad2":[["line",{"x1":"6","x2":"10","y1":"11","y2":"11"}],["line",{"x1":"8","x2":"8","y1":"9","y2":"13"}],["line",{"x1":"15","x2":"15.01","y1":"12","y2":"12"}],["line",{"x1":"18","x2":"18.01","y1":"10","y2":"10"}],"M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z"],"Mountain":["m8 3 4 8 5-5 5 15H2L8 3z"],"Redo2":["m15 14 5-5-5-5","M20 9H9.5A5.5 5.5 0 0 0 4 14.5A5.5 5.5 0 0 0 9.5 20H13"],"Save":["M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z","M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7","M7 3v4a1 1 0 0 0 1 1h7"],"Search":["m21 21-4.34-4.34",["circle",{"cx":"11","cy":"11","r":"8"}]],"Undo2":["M9 14 4 9l5-5","M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11"],"Move":["M12 2v20","m15 19-3 3-3-3","m19 9 3 3-3 3","M2 12h20","m5 9-3 3 3 3","m9 5 3-3 3 3"],"Rotate3d":["m15.194 13.707 3.814 1.86-1.86 3.814","M16.47214 7.52786 A 5 10 0 1 0 13 21.79796","M21.79796 11 A 10 5 0 1 0 19 15.57071"],"Scaling":["M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7","M14 15H9v-5","M16 3h5v5","M21 3 9 15"]};
export const Icon = ({ name, class: c = 'size-4' }) => h('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
  'stroke-width': 1.75, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', class: c }, ICONS[name].map(p => typeof p === 'string' ? h('path', { d: p }) : h(p[0], p[1])));

const face = text => html`<button><span>${text}</span></button>`;   // a <select>'s closed face; unlike Chrome's own, it can end a long value in …
const menu = 'dropdown-content z-30 mt-1 p-1.5 flex flex-col gap-0.5 bg-base-200 border border-white/10 rounded-box shadow-xl';
const VIEW = [
  ['checkpoints', 'Checkpoints, lava and trigger zones'], ['volumes', 'Other trigger zones'], ['markers', 'Objects without a shape'],
  ['huge', 'Huge objects (sky, barriers)'], ['ids', 'Object ids', 'Labels that AI agents building the map refer to'],
  ['playMotion', 'Play moving shapes', 'Moving shapes move in the view as they will in the game'],
  ['gameTextures', 'Game textures', "Textures and colours of the game's own surfaces, read from the game folder (TAGame/CookedPCConsole)"],
];
const snapTitle = () => hint(`Dragging lines edges up with the grid and with shapes nearby, sizes in grid steps, turns 15° at a time; hold ${MAC ? '⌘' : 'Ctrl'} while dragging to snap the other way`, 'snap');

function Toolbar({ act }) {
  const modes = ui.modes.value, view = ui.view.value;
  const tool = (mode, icon, title) => html`<button class="btn btn-sm btn-square join-item ${!ui.sculpting.value && ui.mode.value === mode ? 'active' : ''}"
    disabled=${modes !== null && !modes.includes(mode)} title=${title} onClick=${() => act.setMode(mode)}><${Icon} name=${icon}/></button>`;
  return html`
    <div class="flex items-center gap-1 min-w-0">
      <button class="btn btn-sm btn-ghost btn-square" title="New map: flat grass, the car and the ball" onClick=${act.newMap}><${Icon} name="FilePlus"/></button>
      <button class="btn btn-sm btn-ghost btn-square" title=${hint(`Open a Rocket League workshop map (.udk), a map piece (.json), a 3D model (.glb, .gltf, .obj, .stl) or a picture, or drop one on the view. Nothing leaves this computer.`, 'open')} onClick=${act.open}><${Icon} name="FolderOpen"/></button>
      <button class="btn btn-sm btn-ghost btn-square" title=${hint('Undo', 'undo')} onClick=${act.undo}><${Icon} name="Undo2"/></button>
      <button class="btn btn-sm btn-ghost btn-square" title=${hint('Redo', 'redo')} onClick=${act.redo}><${Icon} name="Redo2"/></button>
      <span class="mx-1.5 h-5 w-px shrink-0 bg-base-300"></span>
      <div class="join shrink-0" role="toolbar" aria-label="Tools">
        ${tool('translate', 'Move', hint('Move', 'translate'))}${tool('rotate', 'Rotate3d', hint('Rotate', 'rotate'))}${tool('scale', 'Scaling', hint('Scale', 'scale'))}
        <button class="btn btn-sm btn-square join-item ${ui.sculpting.value ? 'active' : ''}" disabled=${!ui.canSculpt.value} title=${hint('Sculpt the ground: hills, mountains and roads', 'sculpt')} onClick=${act.toggleSculpt}><${Icon} name="Mountain"/></button>
      </div>
      <label class="ml-2 flex shrink-0 cursor-pointer items-center gap-1.5 text-base-content/70" title=${snapTitle()}>
        <input type="checkbox" class="toggle toggle-xs toggle-primary" checked=${ui.snap.value} onChange=${e => act.setSnap(e.currentTarget.checked)}/> Snap</label>
      <select class="select select-xs ml-1 w-24 shrink-0" title=${hint('Grid step', 'stepDown', 'stepUp')} value=${ui.snapStep.value} onChange=${e => act.setSnapStep(+e.currentTarget.value)}>${face(`${ui.snapStep.value} units`)}
        ${SNAP_STEPS.map(s => html`<option value=${s}>${s} units</option>`)}
      </select>
    </div>
    <div class="flex items-center justify-end gap-1 min-w-0">
      <details class="dropdown dropdown-end">
        <summary class="btn btn-sm btn-ghost" title="What the view shows"><${Icon} name="Eye"/><span class="max-[1200px]:hidden">View</span><${Icon} name="ChevronDown" class="size-3 opacity-60"/></summary>
        <div class="${menu} w-72">
          ${VIEW.map(([key, label, title]) => html`<label title=${title}><input type="checkbox" class="checkbox checkbox-xs" checked=${view[key]} onChange=${e => act.setView(key, e.currentTarget.checked)}/> ${label}</label>`)}
          <div class="join mt-1 w-full">${[['top', 'Top'], ['front', 'Front'], ['side', 'Side']].map(([side, label]) => html`
            <button class="btn btn-sm join-item flex-1" title=${hint(`Look from the ${side}`, side)} onClick=${() => act.viewFrom(side)}>${label}</button>`)}</div>
        </div>
      </details>
      <button id="scriptButton" class="btn btn-sm btn-ghost" title="Events and what they set off, in JavaScript" onClick=${act.toggleScript}><${Icon} name="CodeXml"/><span class="max-[1200px]:hidden">Script</span></button>
      <button class="btn btn-sm btn-ghost btn-square" title=${hint('Keyboard and mouse controls', 'help')} onClick=${() => { ui.helpOpen.value = !ui.helpOpen.value; }}><${Icon} name="CircleHelp"/></button>
      <a class="btn btn-sm btn-ghost btn-square" href="https://github.com/hajnalben/rl-map-editor" target="_blank" rel="noopener" title="Source code on GitHub (MIT)"><${Icon} name="Github"/></a>
      <a class="btn btn-sm btn-ghost btn-square" href="https://buymeacoffee.com/hajnalben" target="_blank" rel="noopener" title="Buy me a coffee"><${Icon} name="Coffee"/></a>
      <span class="mx-1.5 h-5 w-px shrink-0 bg-base-300"></span>
      <button class="btn btn-sm" title=${hint('Save the map as a .udk file', 'save')} onClick=${act.save}><${Icon} name="Save"/>Save as…</button>
      <button class="btn btn-sm btn-primary" title=${`Writes the map over Free Play's Underpass (Chrome or Edge). Be on the main menu, not in Underpass.${keyFor('play') ? ` (${keyFor('play')})` : ''}${ui.slot.value ? `\n${ui.slot.value}` : ''}`} onClick=${act.play}><${Icon} name="Gamepad2"/>Load into game</button>
      <details class="dropdown dropdown-end">
        <summary class="btn btn-sm btn-ghost btn-square" title="More game actions"><${Icon} name="EllipsisVertical"/></summary>
        <div class="${menu} w-64">${ui.slot.value && html`<div class="px-2 py-1 text-xs text-base-content/60">${ui.slot.value}</div>`}
          <button class="btn btn-sm btn-ghost justify-start font-normal" title="Put the game's own Underpass back" onClick=${act.restore}>Restore the original Underpass</button></div>
      </details>
    </div>`;
}

const Footer = () => html`
  <div class="flex min-w-0 items-center gap-2.5">
    <div class="boot-only skeleton h-3 w-48"></div>
    <div class="boot-hide flex min-w-0 max-w-80 shrink-0 items-center gap-1.5 whitespace-nowrap">
      <span class="truncate font-medium" title=${ui.mapTitle.value}>${ui.mapName.value}</span>
      <span class="tabular-nums text-base-content/50" title="Changes since the map was opened">· ${ui.dirty.value ? `${ui.dirty.value} ${ui.dirty.value === 1 ? 'change' : 'changes'}` : 'no changes'}</span>
    </div>
    <span class="h-3.5 w-px shrink-0 bg-base-300"></span>
    <div id="status" class=${ui.status.value.kind}>${ui.status.value.text}</div>
  </div>
  <div class="flex items-center gap-1 whitespace-nowrap text-base-content/60">
    <${FooterHint}/>
  </div>`;

const FooterHint = () => {
  const { mouse } = controls.value, kbd = k => html`<kbd class="kbd kbd-xs">${k}</kbd>`, tools = ['translate', 'rotate', 'scale'].map(keyFor), help = keyFor('help');
  const drags = Object.entries(BUTTONS).filter(([b]) => mouse[b][0] !== 'none').map(([b, name]) => `${name.toLowerCase()}: ${DRAGS[mouse[b][0]].toLowerCase()}`);
  return html`${tools.every(Boolean) && html`${tools.map(kbd)} move, rotate, scale · `}${drags.join(' · ')}${help && html` · ${kbd(help)} all controls`}`;
};

// The Measurements box: shown once a handle of the gizmo is clicked, takes the numbers typed from then on
const AXIS_NAME = { X: 'X', Z: 'Y', Y: 'Z' }, TURN_NAME = { X: 'roll', Z: 'pitch', Y: 'yaw' };
function Measure({ act }) {
  const axis = ui.axis.value, mode = ui.mode.value, [wrong, setWrong] = useState(null);
  const error = wrong?.handle === mode + axis ? wrong.text : null, setError = text => setWrong(text && { handle: mode + axis, text });
  if (!axis || !ui.inspect.value) return null;
  const letters = ['X', 'Z', 'Y'].filter(c => axis.includes(c)), many = letters.length > 1;
  const label = mode === 'rotate' ? `Turn ${TURN_NAME[axis]}` : `${mode === 'scale' ? 'Size' : 'Move'} ${letters.map(c => AXIS_NAME[c]).join(' ')}`;
  const example = mode === 'scale' ? (letters.length === 2 ? '200 100 or *2' : '200 or *2') : mode === 'rotate' ? '45 or 90/3' : many ? [200, 100, 50].slice(0, letters.length).join(' ') : '200 or 200/5';
  const keys = e => {
    const box = e.currentTarget;
    if (e.key === 'Escape') { box.value = ''; box.blur(); }
    if (e.key !== 'Enter') return setError(null);
    e.preventDefault();
    if (!box.value.trim()) return box.blur();
    const problem = act.applyMeasure(box.value, e.shiftKey);
    setError(problem);
    if (!problem) { box.value = ''; box.blur(); }
  };
  return html`<div class="absolute left-1/2 top-3 z-[4] flex -translate-x-1/2 flex-col items-center gap-1">
    <label class="input input-sm w-64 bg-base-200 shadow-xl" title=${`Type a number, then Enter; Shift+Enter puts a copy there instead.\n${mode === 'scale' ? '200: that size · *2: twice the size · =2: the Inspector\'s Scale'
      : '200/5: 5 copies spread up to 200 · 200x5: 5 copies, each 200 further · =200: to that value in the Inspector'}`}>
      <span class="whitespace-nowrap text-base-content/60">${label}</span>
      <input id="measure" autocomplete="off" spellcheck="false" placeholder=${example} onKeyDown=${keys} onBlur=${e => { e.currentTarget.value = ''; setError(null); }}/></label>
    ${error && html`<div class="rounded bg-base-300/90 px-2 py-0.5 text-xs text-error">${error}</div>`}
  </div>`;
}

// The controls: what each key and drag does, to look up and to change. Click a key, then press the new one.
function KeyRow({ id, label, listening, listen }) {
  const list = controls.value.keys[id], at = listening?.id === id ? listening.n : -1;
  const key = (n, text) => at === n
    ? html`<button class="btn btn-xs btn-primary" onClick=${() => listen(null)}>Press a key…</button>${n < list.length && html`<button class="btn btn-xs btn-ghost" title="Remove this key" onClick=${() => { setKey(id, n, null); listen(null); }}>✕</button>`}`
    : html`<button class="btn btn-xs ${n < list.length ? 'btn-neutral' : 'btn-ghost opacity-50'}" title=${n < list.length ? 'Change this key' : 'Add a key'} onClick=${() => listen({ id, n })}>${text}</button>`;
  return html`<div class="flex min-h-6 items-center gap-1"><span class="grow">${label}</span>${list.map((c, n) => key(n, shown(c)))}${list.length < 3 && key(list.length, '+')}</div>`;
}
const LABEL = Object.fromEntries(ACTIONS.flatMap(([group, , list]) => list.map(([id, label]) => [id, group === 'Fly' ? `Fly: ${label}` : label])));
function Controls() {
  const [listening, listen] = useState(/** @type {{id: string, n: number} | null} */ (null)), [note, setNote] = useState(null);
  const { preset, changed, mouse, wheel } = controls.value;
  useEffect(() => {
    if (!listening) return;
    const press = e => {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.key === 'Escape') return listen(null);
      const combo = isHeldAction(listening.id) ? keyOf(e) : comboOf(e);
      if (!combo) return;                         // Shift and the like: wait for the key itself
      const taken = setKey(listening.id, listening.n, combo);
      setNote(taken ? `${shown(combo)} was "${LABEL[taken]}", which no longer has it.` : null);
      listen(null);
    };
    addEventListener('keydown', press, true);
    return () => removeEventListener('keydown', press, true);
  }, [listening]);
  const select = (value, options, onChange, title) => html`<select class="select select-xs w-full" title=${title} value=${value} onChange=${e => onChange(e.currentTarget.value)}>${face(options[value])}
    ${Object.entries(options).map(([v, text]) => html`<option value=${v}>${text}</option>`)}</select>`;
  const heading = (text, more) => html`<h3 class="mb-1 text-[11px] font-semibold uppercase tracking-wider text-base-content/60">${text}${more && html` <span class="font-normal normal-case tracking-normal">${more}</span>`}</h3>`;
  return html`
    <div class="fixed inset-0 z-30 grid place-items-center bg-black/50" onClick=${e => { if (e.target === e.currentTarget) ui.helpOpen.value = false; }}>
      <div class="flex max-h-[calc(100vh-32px)] w-[min(760px,calc(100vw-32px))] flex-col border border-white/10 bg-base-200 rounded-box shadow-2xl">
        <div class="flex items-center gap-2 border-b border-white/5 py-2.5 pl-5 pr-3"><b class="text-base">Controls</b><span class="grow"></span>
          <span class="text-base-content/60">Like</span><div class="w-48">${select(preset, Object.fromEntries(Object.entries(PRESETS).map(([k, p]) => [k, p.name])), v => { setNote(null); listen(null); usePreset(v); }, 'Keys and drags of a program you know; your own changes start over')}</div>
          <button class="btn btn-xs" disabled=${!changed} title="Undo your own changes to the keys and drags" onClick=${() => { setNote(null); listen(null); usePreset(preset); }}>Reset</button>
          <button class="btn btn-sm btn-square btn-ghost" title="Close (Esc)" onClick=${() => { ui.helpOpen.value = false; }}>✕</button></div>
        <div class="min-h-0 overflow-auto px-5 py-4">
          ${note && html`<p class="mb-3 text-warning">${note}</p>`}
          <div class="mb-4">${heading('Mouse and trackpad')}
            <div class="grid grid-cols-[auto_1fr_1fr_1fr] items-center gap-x-2 gap-y-1">
              <span></span><span class="text-base-content/60">Alone</span><span class="text-base-content/60">With Shift</span><span class="text-base-content/60">With ${MAC ? '⌥' : 'Alt'}</span>
              ${Object.entries(BUTTONS).map(([b, name]) => html`<span>${name}</span>${mouse[b].map((does, k) => select(does, DRAGS, v => setDrag(b, k, v)))}`)}
              <span>Wheel, two fingers</span>${select(wheel, WHEEL, setWheel)}<span class="col-span-2 text-base-content/60">Pinching always zooms.</span>
            </div></div>
          ${heading('Selecting and typing sizes')}
          <dl class="mb-4 grid grid-cols-[auto_1fr] gap-x-5 gap-y-1 [&_dt]:text-primary [&_dt]:whitespace-nowrap">
            <dt>Click · Shift-click</dt><dd>Select · add or take away. Esc deselects</dd>
            <dt>${MAC ? '⌘' : 'Ctrl'} while dragging</dt><dd>Snaps the other way</dd>
            <dt>Click a handle, 200 ↵</dt><dd>Moves by 200, turns by 200°, or makes that side 200 long</dd>
            <dt>200 ⇧↵</dt><dd>Puts a copy there instead</dd>
            <dt>200/5 ↵ · 200x5 ↵</dt><dd>5 copies spread evenly up to 200 · 5 copies, each 200 from the one before</dd>
            <dt>=200 ↵ · *2 ↵</dt><dd>To the Inspector's value 200 · twice the size (Scale)</dd>
          </dl>
          <div class="mb-4 columns-2 gap-8">${ACTIONS.map(([group, more, list]) => html`<section class="mb-4 break-inside-avoid">${heading(group, more)}
            ${list.map(([id, label]) => html`<${KeyRow} id=${id} label=${label} listening=${listening} listen=${listen}/>`)}</section>`)}</div>
          <p class="mt-4 text-base-content/60">AI agents that can run JavaScript in this page can build maps here on their own: <code class="px-1 rounded bg-base-300 text-base-content">await mapAI.help()</code> (or <a class="link link-primary" href="ai-guide.md" target="_blank">ai-guide.md</a>) explains how.</p>
        </div>
      </div>
    </div>`;
}
const Help = () => ui.helpOpen.value ? html`<${Controls}/>` : null;

const Search = ({ value, placeholder, onInput }) => html`
  <label class="input input-sm w-full"><${Icon} name="Search" class="size-3.5 opacity-50"/>
    <input type="search" placeholder=${placeholder} value=${value} onInput=${e => onInput(e.currentTarget.value)}/></label>`;
// a fold of the tree; its toggles (the user's, or a render opening it) go to onFold
const Fold = ({ n, onFold, extra, children }) => html`
  <details open=${n.open} onToggle=${e => onFold(n.key, e.currentTarget.open)}><summary>${n.text}${extra}</summary>${children}</details>`;
const nodeKey = n => n.key !== undefined ? `k:${n.key}` : n.uid !== undefined ? `u:${n.uid}` : `v:${n.value}`;

const Eye = ({ eye, onClick }) => html`
  <button class=${eye.some ? 'eye shown' : 'eye'} title=${eye.every ? 'Show in the view' : 'Hide in the view'}
    onClick=${e => { e.preventDefault(); e.stopPropagation(); onClick(); }}><${Icon} name=${eye.every ? 'EyeOff' : 'Eye'} class="size-3.5"/></button>`;
function OutlineNode({ n, act }) {
  if (n.key === undefined) return html`<div class="item${n.top ? ' top' : ''}${n.sel ? ' sel' : ''}" data-uid=${n.uid} title=${n.title}
    onClick=${e => act.outlineRow(n.uid, e.shiftKey || e.metaKey || e.ctrlKey)}>${n.text}<${Eye} eye=${n.eye} onClick=${() => act.outlineEye({ uid: n.uid })}/></div>`;
  return html`<${Fold} n=${n} onFold=${act.foldOutline} extra=${html`<${Eye} eye=${n.eye} onClick=${() => act.outlineEye({ key: n.key })}/>`}>
    ${n.children.map(c => html`<${OutlineNode} key=${nodeKey(c)} n=${c} act=${act}/>`)}<//>`;
}
function Outline({ act }) {                      // the Map list; a revealed row scrolls into view
  const ref = useRef(null), { nodes, empty } = ui.outline.value, reveal = ui.reveal.value;
  useEffect(() => { if (reveal) ref.current.querySelector(`.item[data-uid="${reveal.uid}"]`)?.scrollIntoView({ block: 'nearest' }); }, [reveal]);
  return html`<div id="outline" ref=${ref} class="tree" role="tree" aria-label="Objects in the map">
    ${nodes.length ? nodes.map(n => html`<${OutlineNode} key=${nodeKey(n)} n=${n} act=${act}/>`) : html`<div class="empty">${empty}</div>`}</div>`;
}
function PaletteNode({ n, act }) {
  if (n.key === undefined) return html`<div class="item${n.top ? ' top' : ''}${ui.picked.value === n.value ? ' sel' : ''}" title=${n.title}
    onClick=${() => { ui.picked.value = n.value; }} onDblClick=${act.place}>${n.text}</div>`;
  return html`<${Fold} n=${n} onFold=${act.foldPalette}>${n.children.map(c => html`<${PaletteNode} key=${nodeKey(c)} n=${c} act=${act}/>`)}<//>`;
}
function LeftPanel({ act }) {                    // the Map list and the Add palette; the hidden tab stays mounted, scrolled where it was
  const tab = ui.tab.value, { nodes, empty } = ui.palette.value;
  const tabButton = (t, label, title) => html`<button role="tab" class="tab ${tab === t ? 'tab-active' : ''}" aria-selected=${tab === t} title=${title}
    onClick=${() => { ui.tab.value = t; }}>${label}</button>`;
  return html`
    <div class="tabs tabs-box tabs-sm grid grid-cols-2" role="tablist">
      ${tabButton('map', 'Map', "What's in the map")}${tabButton('add', 'Add', 'Shapes, checkpoints, lava and lights to place')}</div>
    <section class="boot-hide flex flex-col flex-1 gap-1.5 min-h-0" hidden=${tab !== 'map'}>
      <${Search} value=${ui.filter.value} placeholder="Find objects: name, kind or shape" onInput=${act.setFilter}/>
      <${Outline} act=${act}/>
      <div class="text-xs text-base-content/60">${ui.count.value}</div>
    </section>
    <section class="flex flex-col flex-1 gap-1.5 min-h-0" hidden=${tab !== 'add'}>
      <${Search} value=${ui.paletteFilter.value} placeholder="Search shapes, checkpoints and lights" onInput=${act.setPaletteFilter}/>
      <div id="palette" class="tree" role="tree" aria-label="Things to place">
        ${nodes.length ? nodes.map(n => html`<${PaletteNode} key=${nodeKey(n)} n=${n} act=${act}/>`) : html`<div class="empty">${empty}</div>`}</div>
      <div class="flex gap-1.5">
        <button class="btn btn-sm btn-primary flex-1" title="Place the picked shape or checkpoint where you're looking (or double-click it in the list)" onClick=${act.place}>Place</button>
        ${ui.picked.value?.startsWith('piece:') && html`<button class="btn btn-sm btn-ghost text-error" title="Delete this saved piece" onClick=${() => act.deletePiece(ui.picked.value)}>Delete</button>`}
      </div>
      <div class="flex gap-1.5">
        <button class="btn btn-sm flex-1" title="A 3D model (.glb or .gltf with its files, .obj with a texture picture, .stl) as a shape: it joins Your models, the car collides with its shape" onClick=${act.pickModel}>3D model…</button>
        <button class="btn btn-sm flex-1" title="The shapes of another workshop map (.udk), without opening it: they join Library, each with its texture or colour from that map" onClick=${act.pickMapItems}>From a map…</button>
      </div>
    </section>`;
}

// The Inspector: the selected object's settings, or the map's own with nothing selected. Inputs show what
// ui.inspect says and report edits through act; index.html checks and clamps what they report.
const Section = ({ title, children }) => html`<div class="section"><h3>${title}</h3>${children}</div>`;
const Check = ({ label, title, checked, disabled, onChange }) => html`
  <label class="check" title=${title}><input type="checkbox" class="checkbox checkbox-sm" checked=${checked} disabled=${disabled} onChange=${e => onChange(e.currentTarget.checked)}/> ${label}</label>`;
const NumberField = ({ label, title, value, min, max, step, placeholder, onChange }) => html`
  <label class="field" title=${title}>${label} <input type="number" class="input input-sm w-full" value=${value} min=${min} max=${max} step=${step} placeholder=${placeholder} onChange=${e => onChange(e.currentTarget.value)}/></label>`;
const SelectField = ({ label, title, value, options, onChange }) => html`
  <label class="field" title=${title}>${label} <select class="select select-sm w-full" value=${value} onChange=${e => onChange(e.currentTarget.value)}>${face(options.find(([v]) => String(v) === String(value))?.[1])}
    ${options.map(([v, text]) => html`<option value=${v}>${text}</option>`)}</select></label>`;
// each field's axis letter in the gizmo's colour for it (the view's Y and Z are Unreal's Z and Y)
const AXES = [['X', 'text-error'], ['Y', 'text-info'], ['Z', 'text-success']];
// Roll, pitch, yaw sit under X, Y, Z, the axes they turn about (as UE5 lays them out); the values stay [pitch, yaw, roll]
const TURNS = [['R', 'text-error', 'Roll', 2], ['P', 'text-info', 'Pitch', 0], ['Y', 'text-success', 'Yaw', 1]];
const Vec = ({ label, title, values, step, axes = AXES, unused = [], onChange }) => html`
  <div class="vec" title=${title}><span>${label}</span>${axes.map(([letter, color, name, k = AXES.findIndex(a => a[0] === letter)]) => html`<label class="input input-sm w-full ${unused.includes(k) ? 'invisible' : ''}" title=${name}>
    <span class=${color}>${letter}</span><input type="number" step=${step} value=${values[k]} onFocus=${e => e.currentTarget.select()} onChange=${e => onChange(k, e.currentTarget.value)}/></label>`)}</div>`;
const Join = ({ buttons }) => html`<div class="join w-full">${buttons.map(([label, title, active, onClick, disabled]) => html`
  <button class="btn btn-sm join-item flex-1 ${active ? 'active' : ''}" title=${title} disabled=${disabled} onClick=${onClick}>${label}</button>`)}</div>`;
const PICTURE = 'picture';                       // the Surface option that asks for a picture
let pickPicture = null;                           // act.pickPicture: a picture from this computer as a surface value, or null
function SurfaceSelect({ s, title = 'What it looks like in game', disabled = false, onChange }) {   // s: {value, missing}: a label for a value the list lacks
  const list = ui.surfaces.value, plain = list.filter(o => !o.group), groups = [...new Set(list.filter(o => o.group).map(o => o.group))];
  const change = e => {
    const v = e.currentTarget.value;
    if (v !== PICTURE) return onChange(v);
    e.currentTarget.value = String(s.value ?? '');   // until a picture is picked
    pickPicture().then(p => p && onChange(p));
  };
  return html`<select class="select select-sm w-full" title=${title} disabled=${disabled} value=${String(s.value ?? '')} onChange=${change}>${face(list.find(o => String(o.value) === String(s.value ?? ''))?.text ?? s.missing)}
    ${plain.map(o => html`<option value=${o.value}>${o.text}</option>`)}
    ${s.missing && html`<option value=${s.value}>${s.missing}</option>`}
    ${groups.map(g => html`<optgroup label=${g}>${list.filter(o => o.group === g).map(o => html`<option value=${o.value}>${o.text}</option>`)}</optgroup>`)}
    <option value=${PICTURE}>Your picture…</option>
  </select>`;
}

function MapProps({ act }) {
  const { lighting, hud, ground } = ui.mapProps.value;
  return html`
    <div><h2 class="m-0 text-sm font-semibold">Map</h2>
      <p class="mt-0.5 text-base-content/60">Select an object in the view or in the Map list to edit it, or place a new one from the Add tab.</p></div>
    ${ground && html`<${Section} title="Ground"><label class="field">Surface <${SurfaceSelect} s=${ground} title="What the ground looks like in game: one of the map's surfaces, or a picture of yours" onChange=${act.setGround}/></label><//>`}
    ${lighting && html`<${Section} title="Lighting"><${SelectField} label="Mood" title="The mood of the map's sun and sky lights" value=${lighting.value} options=${lighting.options} onChange=${act.setLighting}/><//>`}
    <${Section} title="On screen">
      <${Check} label="Timer" title="Counts up from the start and stops for good when the last checkpoint becomes the respawn point" checked=${hud.timer} onChange=${v => act.setHud('timer', v)}/>
      <${Check} label="Death counter" title="Counts lava touches and resets" checked=${hud.deaths} onChange=${v => act.setHud('deaths', v)}/>
    <//>`;
}

const SECONDS = { slide: ['Move time', 'Seconds from one end to the other'], path: ['Move time', 'Seconds from one spot to the next'],
  spin: ['Step time', 'Seconds a step takes (with one step, a whole turn)'], swing: ['Swing time', 'Seconds a whole swing takes, there and back'] };
function Motion({ m, act }) {
  const set = (field, v) => act.setMotion(field, v), k = m.kind;
  return html`<${Section} title="Motion">
    <${SelectField} label="Moves" title="How it moves in the game" value=${k} options=${[['', 'No'], ...Object.entries(m.kinds)]} onChange=${v => set('kind', v)}/>
    ${k === 'slide' && html`<${Vec} label="Goes by" title="Where it goes, from where it stands (units)" step="50" values=${m.to} onChange=${(i, v) => set(`to.${i}`, v)}/>`}
    ${k === 'path' && html`
      ${m.points.map((p, n) => html`<${Vec} label=${`Spot ${n + 1}`} title="A spot it visits, from where it stands (units)" step="50" values=${p} onChange=${(i, v) => set(`spot.${n}.${i}`, v)}/>`)}
      <div class="flex gap-2"><button class="btn btn-sm flex-1" title="Another spot after the last one" onClick=${act.addSpot}>Add spot</button><button class="btn btn-sm flex-1" onClick=${act.dropSpot}>Remove last</button></div>`}
    ${(k === 'slide' || k === 'path') && html`<${SelectField} label="Back" title="How it gets back to where it started" value=${m.back}
      options=${[['same', 'The same way'], ...(k === 'path' ? [['start', 'Straight to the start']] : []), ['jump', 'Jumps to the start']]} onChange=${v => set('back', v)}/>`}
    ${(k === 'spin' || k === 'swing') && html`<${SelectField} label="Axis" title="The shape's own axis it turns about" value=${m.axis}
      options=${[['yaw', 'Up (like a turntable)'], ['roll', 'Forward (like a windmill)'], ['pitch', 'Sideways (tumbling)']]} onChange=${v => set('axis', v)}/>`}
    ${k === 'spin' && html`
      <${NumberField} label="Steps" title="Turns this many times per round, waiting the pause after each" value=${m.steps} min="1" max="36" step="1" onChange=${v => set('steps', v)}/>
      <${Check} label="The other way round" checked=${m.reverse} onChange=${v => set('reverse', v)}/>`}
    ${k === 'swing' && html`
      <${NumberField} label="Angle°" title="How far it swings each way from where it hangs" value=${m.angle} min="1" max="180" step="5" onChange=${v => set('angle', v)}/>
      <${SelectField} label="Hinge" title="The point it swings about" value=${m.hinge} options=${[['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']]} onChange=${v => set('hinge', v)}/>`}
    ${k && html`
      <${NumberField} label=${SECONDS[k][0]} title=${SECONDS[k][1]} value=${m.seconds} min="0.1" max="600" step="0.1" onChange=${v => set('seconds', v)}/>
      <${NumberField} label="Pause" title="Seconds it waits at each stop" value=${m.pause} min="0" max="600" step="0.1" onChange=${v => set('pause', v)}/>
      <${Check} label="Smooth starts and stops" title="Eases into and out of every stop; a swing moves like a pendulum" checked=${m.smooth} onChange=${v => set('smooth', v)}/>
      <${SelectField} label="Starts" title="What sets it going; the view plays every moving shape from the start" value=${m.trigger} options=${m.triggers} onChange=${v => set('trigger', v)}/>
      <${NumberField} label="Delay" title="Seconds after it starts before it moves" value=${m.delay} min="0" max="600" step="0.1" onChange=${v => set('delay', v)}/>
      <${Check} label="Runs once" title="Moves through its round once, instead of over and over" checked=${m.once} onChange=${v => set('once', v)}/>`}
  <//>`;
}

function Light({ l, act }) {
  const set = (field, v) => act.setLight(field, v);
  return html`<${Section} title="Light">
    <label class="field">Colour <input type="color" class="input input-sm w-full cursor-pointer px-1" value=${l.color} onInput=${e => set('color', e.currentTarget.value)}/></label>
    <${NumberField} label="Brightness" title="1 is a plain light; most maps' suns are 0.3 to 1.3" value=${l.brightness} min="0" max="100" step="0.1" onChange=${v => set('brightness', v)}/>
    ${l.radius !== null && html`<${NumberField} label="Radius" title="How far it reaches" value=${l.radius} min="10" max="100000" step="50" onChange=${v => set('radius', v)}/>`}
    ${l.outer !== null && html`
      <${NumberField} label="Cone°" title="From the middle of the cone to its edge" value=${l.outer} min="1" max="89" step="1" onChange=${v => set('outer', v)}/>
      <${NumberField} label="Core°" title="Full brightness inside this angle, fading out to the cone's edge" value=${l.inner} min="0" max="89" step="1" onChange=${v => set('inner', v)}/>`}
    <${Check} label="Casts shadows" title="Shadows from many lights can cost frame rate" checked=${l.shadows} onChange=${v => set('shadows', v)}/>
    <${Check} label="On" checked=${l.on} onChange=${v => set('on', v)}/>
  <//>`;
}

function Zone({ z, act }) {
  const lava = z.lava, ball = z.ball;
  return html`<${Section} title="Zone">
    ${z.gate !== null && html`<div class="field"><span class="text-base-content/60">Shape</span><${Join} buttons=${[
      ['Box', 'A box you drive or dribble into', !z.gate, () => act.setGate(false)], ['Gate', 'A flat gate you pass through, 20 units thick', z.gate, () => act.setGate(true)]]}/></div>`}
    ${z.panel !== null && html`<${Check} label="Visible in game" title="Adds an opaque panel the size of the checkpoint, so players see it; nothing collides with it" checked=${z.panel} onChange=${act.setPanel}/>`}
    ${z.title && html`<label class="field" title="Shown on screen for 2 seconds when this checkpoint becomes the respawn point">Title
      <input class="input input-sm w-full" maxlength="60" value=${z.title.value} disabled=${z.title.disabled} placeholder=${z.title.placeholder} onInput=${e => act.setTitle(e.currentTarget.value)}/></label>`}
    ${lava && html`
      <${Check} label="Resets on car touch" title="The car goes back to the last checkpoint when it touches the lava" checked=${lava.car} disabled=${lava.car && !lava.ball} onChange=${v => act.setLava('car', v)}/>
      <${Check} label="Resets on ball touch" title="The car goes back to the last checkpoint, with a fresh ball, when the ball touches the lava" checked=${lava.ball} disabled=${lava.ball && !lava.car} onChange=${v => act.setLava('ball', v)}/>`}
    ${z.gravity !== null && html`<${NumberField} label="Gravity" title="Units per second²: Rocket League's own is −650; less floats, more is heavy, above 0 pulls up" value=${z.gravity}
      min="-20000" max="20000" step="50" placeholder="map default" onChange=${act.setGravity}/>`}
    ${ball && html`<div class="field"><span class="leading-tight text-base-content/60">Ball after reset</span><${Join} buttons=${[
      ['In front', ball.old ?? 'The new ball appears ahead of the car, the way the checkpoint faces', !ball.onTop, () => act.setBallOnTop(false), !!ball.old],
      ['On the car', ball.old ?? "The new ball drops onto the car's roof", ball.onTop, () => act.setBallOnTop(true), !!ball.old]]}/></div>`}
  <//>`;
}

function Arrange({ act }) {                      // copies in a row, and the selection kept as a piece or a file
  const [count, setCount] = useState(5), [by, setBy] = useState([600, 0, 0]);
  return html`<${Section} title="Arrange">
    <${Vec} label="Apart" title="Each copy this far from the one before (units)" step="50" values=${by} onChange=${(k, v) => setBy(by.map((x, j) => j === k ? +v : x))}/>
    <div class="field" title="How many copies of the selection">Copies <div class="flex gap-1.5">
      <input type="number" class="input input-sm w-14" min="1" max="200" step="1" value=${count} onChange=${e => setCount(e.currentTarget.value)}/>
      <button class="btn btn-sm flex-1 px-2 whitespace-nowrap" title="Copies in a row, each the distance above from the one before" onClick=${() => act.makeArray(count, by)}>Make copies</button></div></div>
  <//>`;
}
const Actions = ({ act }) => html`
  <div class="actions">
    <div><button class="btn btn-sm" title=${hint('Duplicate', 'duplicate')} onClick=${act.duplicate}>Duplicate</button>
      <button class="btn btn-sm" title=${hint('Copy, to paste where you look in this map or another', 'copy', 'paste')} onClick=${act.copy}>Copy</button>
      <button class="btn btn-sm text-error" title=${hint('Delete', 'delete')} onClick=${act.delete}>Delete</button></div>
    <div><button class="btn btn-sm" title="Keep it under Add > Your pieces, for any map" onClick=${act.savePiece}>Save as piece</button>
      <button class="btn btn-sm" title="Save it as a file to share: opening or dropping it places it" onClick=${act.exportPiece}>Export…</button></div>
  </div>`;
function Inspector({ act }) {
  if (ui.sculpting.value) return null;
  const s = ui.inspect.value;
  if (!s) return html`<div class="flex flex-col gap-3"><${MapProps} act=${act}/></div>`;
  if (s.many) return html`
    <div class="break-words text-base-content/60">
      <div><b class="text-sm font-semibold text-base-content">${s.many} objects</b></div>
      <div class="mt-0.5">${s.kinds}. The gizmo moves, turns and scales them together; Shift-click adds or takes one away.</div>
    </div>
    <div class="flex flex-col gap-3">${s.actions && html`<${Arrange} act=${act}/><${Actions} act=${act}/>`}</div>`;
  const { info, transform: t, zone: z } = s;
  return html`
    <div class="break-words text-base-content/60">
      <div><b class="text-sm font-semibold text-base-content">${info.title}</b>${info.note && html` <span>${info.note}</span>`}</div>
      ${info.text && html`<div class="mt-0.5">${info.text}</div>`}
    </div>
    <div class="flex flex-col gap-3">
      ${s.name !== null && html`<label class="field" title="What the Script and AI agents call it: letters, digits, - and _">Name
        <input class="input input-sm w-full" maxlength="40" spellcheck="false" value=${s.name} onChange=${e => act.rename(e.currentTarget.value)}/></label>`}
      ${t.loc && html`<${Section} title="Transform">
        <${Vec} label="Location" values=${t.loc} onChange=${(k, v) => act.setTransform('loc', k, v)}/>
        ${t.rot && html`<${Vec} label="Rotation°" values=${t.rot} axes=${TURNS} unused=${t.yawOnly ? [0, 2] : []} onChange=${(k, v) => act.setTransform('rot', k, v)}/>`}
        ${t.scale && html`<${Vec} label="Scale" step="0.05" values=${t.scale} onChange=${(k, v) => act.setTransform('scale', k, v)}/>`}
      <//>`}
      ${(s.surface || s.parts) && html`<${Section} title="Appearance">
        ${s.surface && html`<label class="field">Surface <${SurfaceSelect} s=${s.surface} onChange=${act.setSurface}/></label>`}
        ${s.parts?.map((p, k) => html`<label class="field">Part ${k + 1} <${SurfaceSelect} s=${p} title="What this part looks like in game" onChange=${v => act.setPartSurface(k, v)}/></label>`)}
      <//>`}
      ${z && html`<${Zone} z=${z} act=${act}/>`}
      ${s.light && html`<${Light} l=${s.light} act=${act}/>`}
      ${s.motion && html`<${Motion} m=${s.motion} act=${act}/>`}
      ${s.actions && html`<${Arrange} act=${act}/><${Actions} act=${act}/>`}
    </div>`;
}

const TOOLS = [['raise', 'Raise'], ['lower', 'Lower'], ['smooth', 'Smooth'], ['flatten', 'Flatten', 'Level the ground to the height where the stroke started'],
               ['road', 'Road', 'A drivable road along your drag, flat across its width']];
function Brush({ act }) {                        // the terrain brush, while sculpting
  if (!ui.sculpting.value) return null;
  const tool = ui.brushTool.value, terrain = ui.terrain.value;
  return html`
    <h2 class="m-0 text-[11px] font-semibold uppercase tracking-wider text-base-content/60">Terrain brush</h2>
    <div class="grid grid-cols-3 gap-1">${TOOLS.map(([t, label, title]) => html`
      <button class="btn btn-sm ${tool === t ? 'active' : ''}" title=${title} onClick=${() => act.setTool(t)}>${label}</button>`)}</div>
    <label class="field">Size <input type="range" class="range range-xs range-primary w-full" min="200" max="4000" step="50" value=${ui.brushSize.value}
      onInput=${e => act.setBrushSize(+e.currentTarget.value)}/></label>
    <label class="field">Strength <input type="range" class="range range-xs range-primary w-full" min="1" max="100" value=${ui.brushStrength.value}
      onInput=${e => { ui.brushStrength.value = +e.currentTarget.value; }}/></label>
    <div class="text-base-content/60">${tool === 'road' ? 'Drag along the road. The circle is its width; it climbs evenly from where you press to where you let go'
      : 'Drag on the ground to paint · Shift: lower'} · ${MAC ? '⌥' : 'Alt'}-drag: ${DRAGS[controls.value.mouse.left[2]].toLowerCase()}</div>
    ${terrain.options.length ? html`<label class="field">Surface <${SurfaceSelect} s=${{ value: terrain.value, missing: null }} disabled=${terrain.locked}
      title="Surface of the hills, as the Ground's until you pick one; set for good when the first hill is saved" onChange=${act.setTerrainSurface}/></label>` : null}`;
}

const SCRIPT_EXAMPLE = "const pad = zone('pad');\non(pad.enter('car'), text('Hello!', 2));";
async function scriptGuide() {                   // ai-guide.md's Scripts section, as HTML
  const [{ marked }, md] = await Promise.all([import('marked'), fetch('ai-guide.md', { cache: 'no-store' }).then(r => r.text())]);
  const from = md.indexOf('## Scripts');
  return marked.parse(md.slice(md.indexOf('\n', from), md.indexOf('\n## ', from)));   // without its heading: the modal's title says it
}
function ScriptPanel({ act }) {                  // stays mounted while closed: hidden, so #app:has(#scriptPanel:not([hidden])) lights the toolbar button
  const ref = useRef(null), open = ui.scriptOpen.value, status = ui.scriptStatus.value, [guide, setGuide] = useState(null);
  useEffect(() => { if (open) ref.current.focus(); }, [open]);
  const keys = e => {
    e.stopPropagation();                         // typing isn't a shortcut
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); act.runScript(); }
    if (e.key === 'Tab') { e.preventDefault(); document.execCommand('insertText', false, '  '); }
  };
  return html`<section id="scriptPanel" class="absolute inset-x-0 bottom-0 z-[5] flex h-[45%] flex-col border-t border-base-300 bg-base-100" hidden=${!open}>
    <div class="flex items-center gap-2 px-3 py-1.5"><b>Script</b> <span class="min-w-0 ${status.error ? 'text-error' : 'text-base-content/60'}">${status.text}</span><span class="grow"></span>
      <button class="btn btn-sm btn-ghost" title="What a script can do" onClick=${async () => setGuide(await scriptGuide())}><${Icon} name="BookOpen"/>Reference</button>
      <button class="btn btn-sm btn-primary" title=${`Run the script: check it and use it from now on (${MOD}↵)`} onClick=${act.runScript}>Apply</button>
      <button class="btn btn-sm btn-square btn-ghost" title="Close" onClick=${() => { ui.scriptOpen.value = false; }}>✕</button></div>
    <div class="flex min-h-0 flex-1 gap-2 px-3 pb-3">
      <textarea ref=${ref} class="textarea h-auto flex-1 resize-none bg-base-300 font-mono text-xs leading-normal [tab-size:2]" spellcheck="false"
        placeholder=${SCRIPT_EXAMPLE} value=${ui.scriptSource.value} onInput=${e => act.setScriptSource(e.currentTarget.value)} onKeyDown=${keys}></textarea>
      <div class="flex w-56 flex-col gap-1 overflow-auto"><span class="text-xs text-base-content/60">Preview: set off an event</span>
        <button class="btn btn-sm justify-start" title="Back to the start, then the map-start events" onClick=${act.startPreview}>▶ Start over</button>
        ${ui.scriptEvents.value.map(({ label, event }) => html`
          <button class="btn btn-sm h-auto min-h-8 justify-start whitespace-normal py-1 text-left font-mono text-xs font-normal" onClick=${() => act.fireEvent(event)}>${label}</button>`)}</div>
    </div>
    ${guide && html`<dialog class="modal" ref=${d => d && !d.open && d.showModal()} onClose=${() => setGuide(null)}>
      <div class="modal-box flex h-[min(52rem,calc(100vh-4rem))] w-[min(60rem,calc(100vw-2rem))] max-w-none flex-col overflow-hidden border border-white/10 p-0 shadow-2xl">
        <div class="flex items-center border-b border-white/5 py-2.5 pl-6 pr-3"><b class="text-base">Script reference</b><span class="grow"></span>
          <form method="dialog"><button class="btn btn-sm btn-square btn-ghost" title="Close (Esc)">✕</button></form></div>
        <div class="doc min-h-0 flex-1 px-6 py-5" dangerouslySetInnerHTML=${{ __html: guide }}></div>
      </div>
      <form method="dialog" class="modal-backdrop"><button>Close</button></form>
    </dialog>`}
  </section>`;
}
const Loading = () => html`
  <div id="loading" class="pointer-events-none absolute inset-0 grid place-items-center text-base-content/60" hidden=${ui.loading.value === null}>${ui.loading.value}</div>`;

// confirm() as a page dialog: the desktop app's browser pane answers native dialogs with "no" without showing them
function Ask() {
  const ref = useRef(null), field = useRef(null), q = ui.ask.value;
  useEffect(() => {
    if (q && !ref.current.open) { ref.current.showModal(); field.current?.select(); }
    if (!q && ref.current.open) ref.current.close();
  }, [q]);
  const answer = yes => { q?.answer(yes && q.input !== undefined ? field.current.value : yes); ui.ask.value = null; };   // not on 'close', which the pane delivers seconds late
  return html`<dialog ref=${ref} class="modal" onCancel=${e => { e.preventDefault(); answer(false); }}>
    <div class="modal-box max-w-md p-5 bg-base-200 border border-white/10">
      <p class="mb-4">${q?.text}</p>
      ${q?.input !== undefined && html`<input ref=${field} class="input input-sm mb-4 w-full" maxlength="60" value=${q.input} onKeyDown=${e => { if (e.key === 'Enter') { e.preventDefault(); answer(true); } }}/>`}
      <div class="flex justify-end gap-2"><button class="btn btn-sm btn-primary" onClick=${() => answer(true)}>${q?.ok}</button><button class="btn btn-sm" onClick=${() => answer(false)}>Cancel</button></div>
    </div>
  </dialog>`;
}

// Every `title` shows as our own tooltip: sooner than the browser's, styled, its shortcut "(⌘S)" as keys. While the
// pointer is on an element its title moves to data-tip, so the browser's own doesn't show too; it comes back after.
const KEY = /^(?:[⌘⇧⌥⌃]*(?:.|PgUp|PgDn|Home|End|Space|Tab|F\d+)|(?:Ctrl|Alt|Shift)\+.+|Delete|Backspace|Insert)$/u;
function tooltips() {
  const tip = Object.assign(document.createElement('div'), { id: 'tip', popover: 'manual', role: 'tooltip' });
  document.body.append(tip);
  let current = null, timer, warmUntil = 0;
  const hide = () => {
    clearTimeout(timer);
    if (tip.matches(':popover-open')) { tip.hidePopover(); warmUntil = performance.now() + 300; }
  };
  const leave = () => {
    hide();
    if (current && !current.hasAttribute('title')) current.title = current.dataset.tip;
    delete current?.dataset.tip;
    current = null;
  };
  const show = () => {
    const [first, ...more] = current.dataset.tip.split('\n');
    const m = first.match(/^(.*?)\s*\(([^()]+)\)$/), keys = m?.[2].split(/, | and /);
    const shortcut = keys?.every(k => KEY.test(k));
    render(html`<div class="row"><span>${shortcut ? m[1] : first}</span>${shortcut && html`<span class="keys">${keys.map(k => html`<kbd class="kbd kbd-xs">${k}</kbd>`)}</span>`}</div>
      ${more.map(line => html`<p>${line}</p>`)}`, tip);
    tip.showPopover();
    const r = current.getBoundingClientRect(), t = tip.getBoundingClientRect();
    const below = r.bottom + 6 + t.height < innerHeight - 8;
    tip.style.left = `${Math.max(8, Math.min(innerWidth - t.width - 8, r.left + r.width / 2 - t.width / 2))}px`;
    tip.style.top = `${below ? r.bottom + 6 : r.top - 6 - t.height}px`;
  };
  addEventListener('pointerover', e => {
    const el = /** @type {HTMLElement} */ (/** @type {Element} */ (e.target).closest?.('[title], [data-tip]'));
    if (el === current) return;
    leave();
    if (!el?.title) return;
    current = el;
    el.dataset.tip = el.title;
    el.removeAttribute('title');
    timer = setTimeout(show, performance.now() < warmUntil ? 0 : 450);
  });
  addEventListener('pointerout', e => { if (current && !current.contains(e.relatedTarget)) leave(); });
  for (const type of ['pointerdown', 'keydown', 'wheel']) addEventListener(type, hide, true);
}

export function mountUI(act) {
  const at = id => document.getElementById(id);
  tooltips();
  pickPicture = act.pickPicture;
  render(html`<${Toolbar} act=${act}/>`, at('toolbar'));
  render(html`<${LeftPanel} act=${act}/>`, at('leftPanel'));
  render(html`<${Inspector} act=${act}/>`, at('selection'));
  render(html`<${Brush} act=${act}/>`, at('brush'));
  render(html`<${Loading}/><${Measure} act=${act}/>`, at('loadingMount'));
  render(html`<${ScriptPanel} act=${act}/>`, at('scriptMount'));
  render(html`<${Footer}/>`, at('footer'));
  render(html`<${Help}/><${Ask}/>`, at('overlays'));
}
