import { t } from './locale.js';
// Loaded once; mirrored per arm, with impact motion handled by the panel CSS.
export function fistDent(side) {
  return `<span class="fistDent" role="img" aria-label="${t('fitted', t(side === 'L' ? 'left' : 'right'))}"><img class="dentMetal" src="./fist-dent.webp?v=1" alt="" width="384" height="384" draggable="false"></span>`;
}
