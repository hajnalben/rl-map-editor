// What you type after clicking one of the gizmo's handles, as SketchUp's Measurements box takes it:
//   200      by that much from where it stands (Scale: to that size)       =200     to that value, as in the Inspector
//   200/5    5 copies spread evenly up to 200       200x5   5 copies, each 200 from the one before       *2   (Scale) twice the size
// A handle for two or three axes takes a value for each: "200 100", "200;100" or "200,100". A comma is a decimal
// point wherever it can't be that separator.
export const MAX_COPIES = 200;
const NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)$/;

/** @returns {{ values?: number[], absolute?: boolean, factor?: boolean, copies?: number, split?: boolean, error?: string }} */
export function parseMeasure(text, axes = 1) {
  const m = text.trim().match(/^([=*]?)\s*([^/x*]+?)\s*(?:([/x*])\s*(\d+))?$/i);
  if (!m) return { error: 'Type a number, such as 200, 200/5 or 200x5.' };
  const [, sign, body, by, count] = m, listed = /[;\s]/.test(body);
  const parts = axes === 1 ? [body] : body.split(listed ? /[;\s]+/ : ',');
  const values = parts.filter(Boolean).map(p => NUMBER.test(p.replace(',', '.')) ? parseFloat(p.replace(',', '.')) : NaN);
  if (!values.length || values.some(Number.isNaN)) return { error: 'Type a number, such as 200, 200/5 or 200x5.' };
  if (values.length !== 1 && values.length !== axes) return { error: `This handle takes ${axes} values, such as ${[200, 100, 50].slice(0, axes).join(' ')}.` };
  const copies = by ? +count : 0;
  if (by && !(copies >= 1 && copies <= MAX_COPIES)) return { error: `1 to ${MAX_COPIES} copies at a time.` };
  return { values, absolute: sign === '=', factor: sign === '*', copies, split: by === '/' };
}
