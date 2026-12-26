/** Picture of a resting scene, for browsers without WebGL and while the live scene loads. `n` tall, `w` wide, `r` wide with the text on the right. */
export const stillUrl = (base: string, scene: number, narrow: boolean, rtl = false) => `${base}film/${narrow ? 'n' : rtl ? 'r' : 'w'}${scene}.webp`;
export const artUrl = (base: string, name: string) => `${base}film/a-${name}.webp`;
export const plateUrl = (base: string, scene: number) => `${base}film/plate${scene}.webp`;
