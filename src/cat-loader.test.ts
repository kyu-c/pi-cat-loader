import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import {
  deleteKittyImage,
  encodeKitty,
  encodeITerm2,
  setCapabilities,
  resetCapabilitiesCache,
  getCellDimensions,
  setCellDimensions,
  type Component,
  type TUI,
} from "@earendil-works/pi-tui";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CAT_LOADER_FRAMES_BY_COLOR } from "./cat-frames.ts";
import {
  configureCatLoader,
  hideCatLoader,
  previewCatLoader,
  setCatLoaderColors,
  setCatLoaderConfetti,
  setCatLoaderMatchChance,
  setCatLoaderRandomPool,
  showCatLoader,
} from "./cat-loader.ts";

describe("cat lineup rendering", () => {
  let widget: Component | undefined;
  let writes: string[];
  let ctx: ExtensionContext;
  const originalCellDimensions = getCellDimensions();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubEnv("TMUX", "");
    vi.stubEnv("TERM", "xterm-256color");
    setCapabilities({ images: "kitty", trueColor: true, hyperlinks: true });
    setCellDimensions({ widthPx: 9, heightPx: 18 });
    writes = [];
    widget = undefined;
    const tui = {
      requestRender() {},
      terminal: { write: (data: string) => writes.push(data) },
    } as unknown as TUI;
    ctx = {
      mode: "tui",
      ui: {
        setWorkingVisible() {},
        setWidget(
          _key: string,
          factory?: (tui: TUI, theme: { fg: (color: string, text: string) => string }) => Component,
        ) {
          widget = factory?.(tui, { fg: (_color, text) => text });
        },
      },
    } as unknown as ExtensionContext;
    configureCatLoader({
      enabled: true,
      sizeCells: 4,
      framesPerSecond: 20,
      colors: ["white", "black", "gray", "white", "peach"],
      randomPool: "all",
      matchChance: "auto",
      confetti: true,
    });
  });

  afterEach(() => {
    hideCatLoader(ctx);
    resetCapabilitiesCache();
    setCellDimensions(originalCellDimensions);
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  function imageIds(line: string): number[] {
    return [...line.matchAll(/\x1b_Ga=T[^;]*,i=(\d+)/g)].map((match) => Number(match[1]));
  }

  it("draws five ordered cats on one baseline with distinct IDs and synchronized frames", () => {
    showCatLoader(ctx);
    const lines = widget!.render(26);
    expect(lines).toHaveLength(2);
    const ids = imageIds(lines[1]);
    expect(new Set(ids).size).toBe(5);
    vi.advanceTimersByTime(50);
    const nextLine = widget!.render(26)[1];
    const colors = ["white", "black", "gray", "white", "peach"] as const;
    for (const [index, color] of colors.entries()) {
      const offset = index ? `\x1b[${index * 5}C` : "";
      expect(
        nextLine.includes(
          `\x1b7\x1b[1A${offset}${encodeKitty(CAT_LOADER_FRAMES_BY_COLOR[color][1], {
            columns: 4,
            imageId: ids[index],
            moveCursor: false,
          })}\x1b8`,
        ),
      ).toBe(true);
    }
  });

  it("holds random color while loading and rerolls on restart", () => {
    setCapabilities({ images: "iterm2", trueColor: true, hyperlinks: true });
    const random = vi.spyOn(Math, "random").mockReturnValue(0);
    setCatLoaderColors(["random"]);
    showCatLoader(ctx);
    const first = widget!.render(6);
    random.mockReturnValue(0.999);
    widget!.render(1);
    expect(widget!.render(6)).toEqual(first);
    vi.advanceTimersByTime(50);
    expect(
      widget!
        .render(6)[1]
        .includes(
          encodeITerm2(CAT_LOADER_FRAMES_BY_COLOR.classic[1], { width: 4, height: "auto" }),
        ),
    ).toBe(true);
    previewCatLoader(ctx);
    expect(widget!.render(6)).not.toEqual(first);
  });

  it("restricts only random slots to the pool", () => {
    setCapabilities({ images: "iterm2", trueColor: true, hyperlinks: true });
    setCatLoaderColors(["white", "random"]);
    setCatLoaderRandomPool(["black"]);
    vi.spyOn(Math, "random").mockReturnValue(0.999);

    showCatLoader(ctx);
    const line = widget!.render(11)[1];

    expect(line).toContain(
      encodeITerm2(CAT_LOADER_FRAMES_BY_COLOR.white[0], { width: 4, height: "auto" }),
    );
    expect(line).toContain(
      encodeITerm2(CAT_LOADER_FRAMES_BY_COLOR.black[0], { width: 4, height: "auto" }),
    );
  });

  it("uses the exact chance until a mismatch, then rolls uniformly", () => {
    setCapabilities({ images: "iterm2", trueColor: true, hyperlinks: true });
    setCatLoaderColors(["random"]);
    setCatLoaderRandomPool(["white", "black", "peach"]);
    setCatLoaderMatchChance(30);
    const random = vi.spyOn(Math, "random").mockReturnValue(0.4);
    showCatLoader(ctx);

    // Queue the later picks only after construction consumes randomness for IDs and the first cat.
    random.mockReturnValueOnce(0.29).mockReturnValueOnce(0.3).mockReturnValueOnce(0.55);
    setCatLoaderColors(["random", "random", "random", "random"]);
    const line = widget!.render(21)[1];

    const black = encodeITerm2(CAT_LOADER_FRAMES_BY_COLOR.black[0], { width: 4, height: "auto" });
    const peach = encodeITerm2(CAT_LOADER_FRAMES_BY_COLOR.peach[0], { width: 4, height: "auto" });
    expect(line).toContain(`\x1b[5C${black}`);
    expect(line).toContain(`\x1b[10C${peach}`);
    expect(line).toContain(`\x1b[15C${black}`);
  });

  it("ignores match chance for mixed lineups", () => {
    setCapabilities({ images: "iterm2", trueColor: true, hyperlinks: true });
    setCatLoaderColors(["random", "random", "peach"]);
    setCatLoaderRandomPool(["black", "white"]);
    setCatLoaderMatchChance(0);
    vi.spyOn(Math, "random").mockReturnValue(0.99);

    showCatLoader(ctx);
    const line = widget!.render(16)[1];

    const white = encodeITerm2(CAT_LOADER_FRAMES_BY_COLOR.white[0], { width: 4, height: "auto" });
    expect(line).toContain(`\x1b[5C${white}`);
  });

  it("always matches a single-color pool even at zero percent", () => {
    setCapabilities({ images: "iterm2", trueColor: true, hyperlinks: true });
    setCatLoaderColors(["random", "random"]);
    setCatLoaderRandomPool(["black"]);
    setCatLoaderMatchChance(0);

    showCatLoader(ctx);
    const line = widget!.render(11)[1];

    const black = encodeITerm2(CAT_LOADER_FRAMES_BY_COLOR.black[0], { width: 4, height: "auto" });
    expect(line.split(black)).toHaveLength(3);
  });

  it("pops pixel confetti above matching random cats", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    setCatLoaderColors(["random", "random", "random"]);
    showCatLoader(ctx);
    widget!.render(26);

    vi.advanceTimersByTime(50);
    const lines = widget!.render(26);

    expect(lines[0]).toBe("");
    expect(lines[1]).toMatch(
      /\x1b7\x1b\[1A\x1b_Ga=T,f=32,o=z,s=144,v=36,q=2,C=1,c=16,r=2,i=\d+,z=1,/,
    );
    expect(imageIds(lines[1])).toHaveLength(4); // 3 cats + confetti
  });

  it("rains confetti for most of a preview, then stops", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    setCatLoaderColors(["random", "random", "random"]);
    showCatLoader(ctx);
    widget!.render(26);

    vi.advanceTimersByTime(6000);
    const raining = widget!.render(26)[1];
    vi.advanceTimersByTime(3000);
    const settled = widget!.render(26)[1];

    expect(raining).toContain("f=32");
    expect(settled).not.toContain("f=32");
  });

  it("skips confetti when random cats differ", () => {
    const random = vi.spyOn(Math, "random").mockReturnValue(0);
    setCatLoaderColors(["random", "random"]);
    showCatLoader(ctx);
    random.mockReturnValue(0.999);
    setCatLoaderColors(["random", "random", "random"]);
    widget!.render(26);
    vi.advanceTimersByTime(50);

    const line = widget!.render(26)[1];

    expect(line).not.toContain("f=32");
  });

  it("skips confetti when turned off", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    setCatLoaderConfetti(false);
    setCatLoaderColors(["random", "random", "random"]);
    showCatLoader(ctx);
    widget!.render(26);
    vi.advanceTimersByTime(50);

    const line = widget!.render(26)[1];

    expect(line).not.toContain("f=32");
  });

  it.each([
    { widthPx: 9, heightPx: 18, rows: 2 },
    { widthPx: 10, heightPx: 16, rows: 3 },
    { widthPx: 20, heightPx: 44, rows: 2 },
    { widthPx: 9, heightPx: 19, rows: 2 },
  ])(
    "reserves whole cat height in $widthPx×$heightPx cells without fixing rows",
    ({ widthPx, heightPx, rows }) => {
      setCellDimensions({ widthPx, heightPx });
      showCatLoader(ctx);

      const lines = widget!.render(26);

      expect(lines).toHaveLength(rows);
      expect(lines[rows - 1]).toContain("f=100,q=2,C=1,c=4,i=");
    },
  );

  it("clips trailing cats without shrinking and deletes their old images on resize", () => {
    showCatLoader(ctx);
    const ids = imageIds(widget!.render(26)[1]);
    const narrow = widget!.render(10)[1];
    expect(imageIds(narrow)).toEqual(ids.slice(0, 1));
    expect(narrow).toContain("c=4,");
    for (const id of ids) expect(narrow).toContain(deleteKittyImage(id));
    expect(imageIds(widget!.render(11)[1])).toEqual(ids.slice(0, 2));
    const hidden = widget!.render(5).join("");
    expect(imageIds(hidden)).toEqual([]);
    expect(hidden).toContain(deleteKittyImage(ids[0]));
    expect(hidden).toContain(deleteKittyImage(ids[1]));
    expect(imageIds(widget!.render(26)[1])).toEqual(ids);
  });

  it("cleans up every image and timer when hidden or replaced by a single cat", () => {
    showCatLoader(ctx);
    const ids = imageIds(widget!.render(26)[1]);
    setCatLoaderColors(["black"]);
    previewCatLoader(ctx);
    for (const id of ids) expect(writes.join("")).toContain(deleteKittyImage(id));
    const singleIds = imageIds(widget!.render(26)[1]);
    expect(singleIds).toHaveLength(1);
    hideCatLoader(ctx);
    expect(writes.join("")).toContain(deleteKittyImage(singleIds[0]));
    expect(widget).toBeUndefined();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("assigns IDs to added cats even if settings change before preview restarts", () => {
    setCatLoaderColors(["white"]);
    showCatLoader(ctx);
    widget!.render(26);
    setCatLoaderColors(["white", "black", "gray"]);
    const ids = imageIds(widget!.render(26)[1]);
    expect(new Set(ids).size).toBe(3);
    hideCatLoader(ctx);
    for (const id of ids) expect(writes.join("")).toContain(deleteKittyImage(id));
  });

  it("positions iTerm2 cats independently on the same baseline", () => {
    setCapabilities({ images: "iterm2", trueColor: true, hyperlinks: true });
    showCatLoader(ctx);
    const lines = widget!.render(16);
    expect(lines).toHaveLength(2);
    const line = lines[1];
    for (const [index, color] of (["white", "black", "gray"] as const).entries()) {
      const offset = index ? `\x1b[${index * 5}C` : "";
      expect(
        line.includes(
          `\x1b7\x1b[1A${offset}${encodeITerm2(CAT_LOADER_FRAMES_BY_COLOR[color][0], {
            width: 4,
            height: "auto",
          })}\x1b8`,
        ),
      ).toBe(true);
    }
    expect(line.match(/\x1b\]1337;File=/g)).toHaveLength(3);
    hideCatLoader(ctx);
    expect(writes).toEqual([]);
  });
});
