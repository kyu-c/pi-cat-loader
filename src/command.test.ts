import { describe, expect, it } from "vitest";

import { getArgumentCompletions, parseColors, parseSpeed } from "./command.ts";

describe("cat lineups", () => {
  it.each(["", "white purple"])(
    "rejects invalid lineup %j instead of accepting a partial list",
    (value) => {
      expect(parseColors(value)).toBeUndefined();
    },
  );

  it("suggests and accepts a tuxedo cat", () => {
    expect(getArgumentCompletions("color tu")?.map((item) => item.value)).toEqual(["color tuxedo"]);
    expect(parseColors("tuxedo")).toEqual(["tuxedo"]);
  });

  it("completes the current color without dropping earlier cats", () => {
    expect(getArgumentCompletions("color white black gr")?.map((item) => item.value)).toEqual([
      "color white black gray",
      "color white black grey",
    ]);
    expect(
      getArgumentCompletions("color white ")?.some((item) => item.value === "color white white"),
    ).toBe(true);
  });

  it("allows completing cat five but not adding cat six or continuing an invalid list", () => {
    expect(
      getArgumentCompletions("color white black gray white p")?.map((item) => item.value),
    ).toEqual(["color white black gray white peach"]);
    expect(getArgumentCompletions("color white black gray white peach ")).toBeNull();
    expect(getArgumentCompletions("color purple ")).toBeNull();
  });
});

describe("random pool completions", () => {
  it("offers all only by itself and excludes selected colors and aliases", () => {
    expect(getArgumentCompletions("random-pool a")?.map((item) => item.value)).toEqual([
      "random-pool all",
    ]);
    expect(
      getArgumentCompletions("random-pool grey white black peach classic ")?.map(
        (item) => item.value,
      ),
    ).toEqual(["random-pool grey white black peach classic tuxedo"]);
  });
});

describe("confetti completions", () => {
  it("completes on and off", () => {
    expect(getArgumentCompletions("confetti ")?.map((item) => item.value)).toEqual([
      "confetti on",
      "confetti off",
    ]);
    expect(getArgumentCompletions("confetti of")?.map((item) => item.value)).toEqual([
      "confetti off",
    ]);
  });
});

describe("parseSpeed", () => {
  it.each([
    ["slow", 10],
    ["normal", 20],
    ["fast", 30],
    ["1", 1],
    ["60", 60],
  ])("parses %s as %i FPS", (value, expected) => {
    expect(parseSpeed(value)).toBe(expected);
  });

  it.each(["", "0", "61", "10.5", "quick", "NaN"])("rejects %s", (value) => {
    expect(parseSpeed(value)).toBeUndefined();
  });
});
