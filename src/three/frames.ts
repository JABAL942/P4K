/** The journey film: 81 frames, one scene resting every 16 frames. */
export const STEP = 16, LAST = 80;
/** Frames where the bottle label is readable. Right-to-left pages mirror the picture, so these have their own version. */
export const LABEL = (f: number) => f <= 26 || f >= 70;
export const frameUrl = (base: string, f: number, narrow: boolean, rtl: boolean) => `${base}film/${narrow ? 'n' : rtl && LABEL(f) ? 'r' : 'w'}${String(f).padStart(2, '0')}.webp`;
/** Six seamless clips, one per scene, that keep everything in the air moving while the page rests. */
export const loopUrl = (base: string, scene: number, narrow: boolean, rtl: boolean) => `${base}film/loop-${narrow ? 'n' : rtl && [0, 1, 5].includes(scene) ? 'r' : 'w'}${scene}.mp4`;
