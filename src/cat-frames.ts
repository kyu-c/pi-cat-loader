import { BLACK_CAT_LOADER_FRAMES } from "./cat-frame-sets/black.ts";
import { CLASSIC_CAT_LOADER_FRAMES } from "./cat-frame-sets/classic.ts";
import { GRAY_CAT_LOADER_FRAMES } from "./cat-frame-sets/gray.ts";
import { WHITE_CAT_LOADER_FRAMES } from "./cat-frame-sets/white.ts";
import { PEACH_CAT_LOADER_FRAMES } from "./cat-frame-sets/peach.ts";

import { TUXEDO_CAT_LOADER_FRAMES } from "./cat-frame-sets/tuxedo.ts";

export const MAX_CATS = 5;

export const CAT_LOADER_COLORS = ["classic", "black", "gray", "white", "peach", "tuxedo"] as const;
export type CatLoaderColor = (typeof CAT_LOADER_COLORS)[number];
export type CatLoaderColorOption = CatLoaderColor | "random";

export const CAT_LOADER_FRAMES_BY_COLOR = {
  classic: CLASSIC_CAT_LOADER_FRAMES,
  black: BLACK_CAT_LOADER_FRAMES,
  gray: GRAY_CAT_LOADER_FRAMES,
  white: WHITE_CAT_LOADER_FRAMES,
  peach: PEACH_CAT_LOADER_FRAMES,
  tuxedo: TUXEDO_CAT_LOADER_FRAMES,
} as const satisfies Record<CatLoaderColor, readonly string[]>;
