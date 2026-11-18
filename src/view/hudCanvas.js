// HUD 用的 2D canvas
import { $ } from '../core/dom.js';
export let hudC, hctx;

export function init_view_hudCanvas(){hudC=$('hud');hctx=hudC.getContext('2d');
}
