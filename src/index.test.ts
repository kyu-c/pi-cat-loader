import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ExtensionAPI, ExtensionCommandContext } from "@earendil-works/pi-coding-agent";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import extension from "./index.ts";
import { configureCatLoader, getCatLoaderColors, getCatLoaderConfetti } from "./cat-loader.ts";
import { DEFAULT_SETTINGS } from "./settings.ts";

describe("cat-loader command", () => {
  let directory: string;
  let ctx: ExtensionCommandContext;
  let command: Parameters<ExtensionAPI["registerCommand"]>[1];
  const notify = vi.fn();

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), "pi-cat-loader-command-"));
    vi.stubEnv("PI_CODING_AGENT_DIR", directory);
    notify.mockClear();
    configureCatLoader(DEFAULT_SETTINGS);
    extension({
      on() {},
      registerCommand(_name, options) {
        command = options;
      },
    } as ExtensionAPI);
    ctx = {
      mode: "print",
      cwd: directory,
      ui: { notify },
    } as unknown as ExtensionCommandContext;
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  });

  async function savedSettings() {
    return JSON.parse(await readFile(join(directory, "settings.json"), "utf8")).catLoader;
  }

  async function savedColors() {
    return (await savedSettings()).colors;
  }

  it("persists the entire ordered lineup, then replaces it with a single color", async () => {
    await command.handler("  color white BLACK\tgrey white peach  ", ctx);
    expect(await savedColors()).toEqual(["white", "black", "gray", "white", "peach"]);
    expect(getCatLoaderColors()).toEqual(await savedColors());

    await command.handler("color black", ctx);
    expect(await savedColors()).toEqual(["black"]);
    expect(getCatLoaderColors()).toEqual(["black"]);
  });

  it("rejects removed yellow without changing runtime or saved lineup", async () => {
    await command.handler("color peach", ctx);
    await command.handler("color white yellow", ctx);
    expect(notify).toHaveBeenLastCalledWith(expect.any(String), "error");
    expect(await savedColors()).toEqual(["peach"]);
    expect(getCatLoaderColors()).toEqual(["peach"]);
  });

  it("rejects a sixth cat without changing runtime or saved lineup", async () => {
    await command.handler("color white black", ctx);
    await command.handler("color white black gray white peach classic", ctx);
    expect(notify).toHaveBeenLastCalledWith(expect.any(String), "error");
    expect(await savedColors()).toEqual(["white", "black"]);
    expect(getCatLoaderColors()).toEqual(["white", "black"]);
  });

  it("sets, shows and resets the pool independently of the lineup", async () => {
    await command.handler("color white random", ctx);
    await command.handler("random-pool black grey", ctx);

    expect(await savedSettings()).toMatchObject({
      colors: ["white", "random"],
      randomPool: ["black", "gray"],
    });

    notify.mockClear();
    await command.handler("random-pool", ctx);

    expect(notify).toHaveBeenCalledWith("Random pool: black gray", "info");

    await command.handler("random-pool all", ctx);

    expect((await savedSettings()).randomPool).toBe("all");
  });

  it.each(["white random", "all black"])(
    "rejects pool %j without replacing a single-color pool",
    async (pool) => {
      await command.handler("random-pool tuxedo", ctx);

      await command.handler(`random-pool ${pool}`, ctx);

      expect(notify).toHaveBeenLastCalledWith(expect.any(String), "error");
      expect((await savedSettings()).randomPool).toEqual(["tuxedo"]);
    },
  );

  it("sets, shows and resets the match chance", async () => {
    await command.handler("match-chance 0", ctx);

    expect((await savedSettings()).matchChance).toBe(0);

    notify.mockClear();
    await command.handler("match-chance", ctx);

    expect(notify).toHaveBeenCalledWith("Match chance: 0%", "info");

    await command.handler("match-chance auto", ctx);

    expect((await savedSettings()).matchChance).toBe("auto");
  });

  it.each(["101", "10.5", "30 40"])(
    "rejects match chance %j without changing the saved percentage",
    async (value) => {
      await command.handler("match-chance 100", ctx);

      await command.handler(`match-chance ${value}`, ctx);

      expect(notify).toHaveBeenLastCalledWith(expect.any(String), "error");
      expect((await savedSettings()).matchChance).toBe(100);
    },
  );

  it("toggles and persists confetti, rejecting invalid values", async () => {
    await command.handler("confetti off", ctx);
    expect(getCatLoaderConfetti()).toBe(false);
    expect((await savedSettings()).confetti).toBe(false);

    await command.handler("confetti maybe", ctx);
    expect(notify).toHaveBeenLastCalledWith(expect.any(String), "error");
    expect(getCatLoaderConfetti()).toBe(false);

    await command.handler("confetti on", ctx);
    expect(getCatLoaderConfetti()).toBe(true);
    expect((await savedSettings()).confetti).toBe(true);
  });
});
