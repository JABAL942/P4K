import type { SpriteName } from './sprites';

/* The whole journey is one set of ingredients flying between six arrangements.
   Each row is [x, y, z, scale, turn, roll]; `null` means out of shot. The camera sits at z = 9. */
export type Pose = [number, number, number, number, number, number] | null;
export type Actor = { key: string; art: SpriteName; spin?: number; poses: Pose[] };
const T = Math.PI * 2;
export const CAST: Actor[] = [
  { key: 'bottle', art: 'bottle', poses: [[0, 0.05, 0, 1.12, 0.1, 0.05], [-0.05, -0.2, 2.3, 1.12, T, -0.08], [2.9, 3.8, -4, 1, T * 1.2, 0.8], null, null, [-0.55, 0.45, -1, 0.92, 0.35, -0.03]] },
  { key: 'half', art: 'half', poses: [[1.55, -1.15, 1.1, 0.72, -0.28, 0.16], [3.2, -2.7, 0.5, 0.7, 0.5, 0.6], null, [0.95, -0.7, 1.7, 1, -0.34, 0.12], null, [-0.95, -1.35, 1.6, 0.62, 0.3, 0.1]] },
  { key: 'pom', art: 'pom', spin: 0.12, poses: [[-1.75, -1.35, -0.5, 0.66, 0.4, 0.35], null, null, [2.15, 0.75, -1.6, 0.7, 2, -0.3], null, [-1.75, -0.75, -0.3, 0.56, 1.2, 0.3]] },
  { key: 'branchA', art: 'brancha', poses: [[-1.35, 1.75, -0.6, 0.95, -0.2, 0.35], [-1.5, 1.35, 1.5, 0.95, 0.1, 0.05], [-3.4, 3.4, -2, 1, 0.2, 1], [-1.9, 1.9, -1.4, 0.9, 0, 0.5], null, [-1.5, 1.75, -1.2, 0.85, -0.1, 0.3]] },
  { key: 'branchB', art: 'branchb', poses: [[1.75, 1.35, -1.2, 0.8, -0.2, -0.3], [1.65, -1.25, 1.3, 0.95, 0, 0.15], [3.8, -2, -3, 0.8, 0.3, -1], null, null, [2.1, 1.1, -2, 0.8, -0.2, -0.2]] },
  { key: 'olives', art: 'olives', spin: 0.12, poses: [[-0.95, -1.75, 1.3, 0.52, 0, 0], [-1.35, -1.35, 2.2, 0.55, 1, 0], null, [-0.85, -1.55, 0.7, 0.72, 2, 0.4], null, [-0.2, -0.9, 0.9, 0.4, 2.6, 0.2]] },
  { key: 'tea', art: 'tea', poses: [[-1.35, 0.42, 0.3, 0.56, 0, 0.06], null, null, null, [1.25, -0.45, 1.3, 1.02, 0, 0.02], [1.95, 0.35, 0.1, 0.66, 0, 0.02]] },
  { key: 'dateA', art: 'date', spin: 0.18, poses: [[2.3, 0.2, 0.3, 0.42, 0, 0.9], null, null, null, [-1.35, -1.35, 1.6, 0.58, 0.5, 1.2], [0.15, -1.85, 1.7, 0.34, 0.5, 1.2]] },
  { key: 'dateB', art: 'date2', spin: -0.14, poses: [[2.05, -0.28, -0.4, 0.38, 1, -0.5], null, null, null, [-0.55, -1.72, 1.9, 0.54, 1.6, 0.5], [0.75, -1.95, 1.3, 0.32, 1.6, 0.5]] },
  { key: 'dateC', art: 'date', spin: 0.1, poses: [null, null, null, null, [-1.95, -0.6, 0.2, 0.5, 1.2, -0.4], null] },
  { key: 'mint', art: 'mint', spin: 0.1, poses: [[0.98, 1.05, 0.7, 0.44, 0.4, -0.55], [2.6, 2.2, -0.5, 0.5, 1, -0.9], null, [-0.5, 0.75, 1.3, 0.82, 1.4, 0.35], [2.35, 1.35, -0.5, 0.5, 2, -0.5], [1.55, 1.75, -0.6, 0.42, 1.2, -0.5]] },
  { key: 'cinnamon', art: 'cinnamon', spin: 0.09, poses: [[2.75, 1.05, -0.9, 0.42, 0.2, 0.95], null, [-1.1, 0.75, 1.5, 0.82, 1.6, 0.85], null, null, null] },
  { key: 'aniseA', art: 'anise', spin: 0.22, poses: [[1.15, -0.05, 1.5, 0.27, 0.4, 0], [2.3, 0.6, 1.2, 0.27, 1.5, 0], [1.35, 0.95, 1.8, 0.62, -0.3, 0.4], [3.6, 2.6, -2, 0.4, 1, 0], null, [-1.55, 0.35, 0.9, 0.24, 0.2, 0.3]] },
  { key: 'aniseB', art: 'anise', spin: -0.16, poses: [[-0.98, 0.95, 1.2, 0.2, 0.2, 1], null, [2.2, -0.35, -0.2, 0.5, 0.6, 1], null, [2.5, -1.6, -0.5, 0.34, 0.3, 0], null] },
  { key: 'bowl', art: 'bowl', poses: [[0.1, -2.35, -0.4, 0.62, 0.1, 0], null, [0.15, -1.15, 1.2, 1.12, 0.9, 0.03], null, null, [0.75, 0.75, -1.6, 0.5, 0.1, 0]] },
  { key: 'paprika', art: 'bowlp', poses: [null, null, [1.95, -1.75, 0, 0.74, 0.1, 0.08], null, null, null] },
  { key: 'cumin', art: 'bowlc', poses: [null, null, [-1.75, -0.95, -0.4, 0.74, -0.2, -0.08], null, null, null] },
  { key: 'saffron', art: 'saffron', spin: 0.12, poses: [[0.62, 1.85, 0.3, 0.42, 0, 0.3], null, [0.1, 1.62, 0.4, 0.95, 1, 0.12], null, null, null] },
  { key: 'pistA', art: 'pist2', spin: 0.3, poses: [[-0.62, -0.75, 1.9, 0.16, 0.4, 0.8], null, null, null, [0.35, -1.75, 2.2, 0.27, 0.3, 1.1], [1.55, -1.75, 1.6, 0.16, 0.4, 1.1]] },
  { key: 'pistB', art: 'pist', spin: -0.25, poses: [[0.75, -1.7, 1.8, 0.17, 1, -0.4], null, null, null, [1, -1.95, 1.6, 0.26, -0.5, -0.7], [-0.15, 1.9, -0.2, 0.15, 1, 0.4]] },
  { key: 'pistC', art: 'pist2', spin: 0.2, poses: [[2.6, -0.95, 0.2, 0.17, 0.2, 0.2], null, null, null, [-0.1, 1.55, 0.5, 0.27, 0.8, 0.5], null] },
  { key: 'pistD', art: 'pist', spin: -0.2, poses: [[-2.2, 1.1, 0.1, 0.16, 0.4, 0.2], null, null, null, [1.95, 0.55, 1.2, 0.25, 0.9, 2], null] },
  { key: 'lemon', art: 'lemon', spin: 0.1, poses: [null, null, null, [1.7, 0.35, 0.6, 0.78, -0.25, 0.5], null, [2.05, -1.35, 0.8, 0.46, -0.3, 0.6]] },
  { key: 'tomato', art: 'tomato', spin: 0.12, poses: [null, null, null, [-1.6, -0.35, 0.4, 0.72, 0.4, 0.18], null, null] },
  { key: 'baklava', art: 'baklava', poses: [null, null, null, null, [-0.45, 0.15, 0.7, 1.04, 0.35, 0.03], [0.75, -0.75, 1.1, 0.72, 0.5, 0.03]] },
];
/** Loose seeds around the set: picture, how many, size, and how much of them each arrangement shows. */
export const SWARMS: { art: SpriteName[]; n: number; s: number; show: number[] }[] = [
  { art: ['aril'], n: 46, s: 0.085, show: [1, 0.25, 0, 1.35, 0.35, 0] },
  { art: ['card'], n: 26, s: 0.12, show: [0.75, 0, 1.45, 0, 0.6, 0] },
  { art: ['thread', 'thread2'], n: 48, s: 0.15, show: [0.75, 0, 1.4, 0, 0, 0] },
];
export const SCENES = 6;
