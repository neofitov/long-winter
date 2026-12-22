// The words for the player's hands (2026-12-13): "click" with a mouse, "tap" by touch; and on a touch screen no keys or
// mouse wheel in brackets. The opening's play test (Gary: "it says tap when I am using a mouse") and 2026-12-09's (Maya, on
// her phone: "why is it telling me to press D?"). The last press tells which; before any, whether the screen has a fine
// pointer that hovers.
let mouse = typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches;
if (typeof addEventListener === 'function') addEventListener('pointerdown', (e) => { if (e.pointerType) mouse = e.pointerType === 'mouse'; }, true);
export const usesMouse = () => mouse;
export function words(s) {
  const t = String(s);
  if (mouse) return t.replace(/\bTap\b/g, 'Click').replace(/\btap\b/g, 'click').replace(/\bTapped\b/g, 'Clicked').replace(/\btapped\b/g, 'clicked');
  return t.replace(/\s*\((?:or )?[^()]*(?:mouse wheel|arrow key|hold [A-Z]\b|the [A-Z] key)[^()]*\)/g, '');
}
