import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

import {
  clearAllKittyImages,
  configureCatLoader,
  getCatLoaderColors,
  getCatLoaderConfetti,
  getCatLoaderEnabled,
  getCatLoaderFramesPerSecond,
  getCatLoaderMatchChance,
  getCatLoaderRandomPool,
  getCatLoaderSize,
  hideCatLoader,
  isTmux,
  previewCatLoader,
  resetInlineSpinner,
  setCatLoaderEnabled,
  setCatLoaderColors,
  setCatLoaderConfetti,
  setCatLoaderFramesPerSecond,
  setCatLoaderMatchChance,
  setCatLoaderRandomPool,
  setCatLoaderSize,
  showCatLoader,
} from "./cat-loader.ts";
import {
  COMMAND_DESCRIPTION,
  COMMAND_USAGE,
  getArgumentCompletions,
  MAX_FRAMES_PER_SECOND,
  MAX_SIZE_CELLS,
  MIN_FRAMES_PER_SECOND,
  MIN_SIZE_CELLS,
  parseColors,
  parseMatchChance,
  parseSize,
  parseSpeed,
} from "./command.ts";
import { loadSettings, parseRandomPool, saveSettings } from "./settings.ts";

function getCurrentSettings() {
  return {
    enabled: getCatLoaderEnabled(),
    sizeCells: getCatLoaderSize(),
    framesPerSecond: getCatLoaderFramesPerSecond(),
    colors: getCatLoaderColors(),
    randomPool: getCatLoaderRandomPool(),
    matchChance: getCatLoaderMatchChance(),
    confetti: getCatLoaderConfetti(),
  };
}

export default function (pi: ExtensionAPI) {
  pi.on("session_start", async (_event, ctx) => {
    configureCatLoader(
      await loadSettings(ctx.cwd, { includeProjectSettings: ctx.isProjectTrusted() }),
    );
    resetInlineSpinner(ctx);
    if (isTmux()) hideCatLoader(ctx);
  });

  pi.on("agent_start", async (_event, ctx) => {
    showCatLoader(ctx);
  });

  pi.on("agent_settled", async (_event, ctx) => {
    hideCatLoader(ctx);
  });

  pi.on("session_shutdown", async (_event, ctx) => {
    hideCatLoader(ctx);
  });

  pi.registerCommand("cat-loader", {
    description: COMMAND_DESCRIPTION,
    getArgumentCompletions,
    handler: async (args, ctx) => {
      const action = args.trim().toLowerCase();
      const [command, ...values] = action.split(/\s+/);
      const value = values[0];

      if (action === "help" || action === "?") {
        ctx.ui.notify(COMMAND_USAGE, "info");
        return;
      }

      if (action === "clear") {
        clearAllKittyImages(ctx);
        ctx.ui.notify("Cleared terminal images", "info");
        return;
      }

      if (action === "off" || action === "reset") {
        setCatLoaderEnabled(false);
        await saveSettings(ctx.cwd, getCurrentSettings());
        hideCatLoader(ctx);
        resetInlineSpinner(ctx);
        ctx.ui.notify("Cat loader disabled", "info");
        return;
      }

      if (command === "size") {
        const size = parseSize(value ?? "");
        if (size === undefined) {
          ctx.ui.notify(
            `Size must be small, medium, large, or an integer from ${MIN_SIZE_CELLS} to ${MAX_SIZE_CELLS}`,
            "error",
          );
          return;
        }
        setCatLoaderSize(size);
        await saveSettings(ctx.cwd, getCurrentSettings());
        hideCatLoader(ctx);
        ctx.ui.notify(`Cat loader size set to ${getCatLoaderSize()} cells per cat`, "info");
        return;
      }

      if (command === "speed") {
        const speed = parseSpeed(value ?? "");
        if (speed === undefined) {
          ctx.ui.notify(
            `Speed must be slow, normal, fast, or an integer from ${MIN_FRAMES_PER_SECOND} to ${MAX_FRAMES_PER_SECOND} FPS`,
            "error",
          );
          return;
        }
        setCatLoaderFramesPerSecond(speed);
        await saveSettings(ctx.cwd, getCurrentSettings());
        hideCatLoader(ctx);
        ctx.ui.notify(`Cat loader speed set to ${getCatLoaderFramesPerSecond()} FPS`, "info");
        return;
      }

      if (command === "color") {
        const colors = parseColors(values.join(" "));
        if (colors === undefined) {
          ctx.ui.notify(
            "Choose 1–5 colors: classic, black, gray/grey, white, peach, tuxedo, or random (repeats allowed)",
            "error",
          );
          return;
        }
        setCatLoaderColors(colors);
        await saveSettings(ctx.cwd, getCurrentSettings());
        if (isTmux()) {
          ctx.ui.notify("Cat loader lineup saved; preview disabled in tmux", "info");
          return;
        }
        previewCatLoader(ctx);
        ctx.ui.notify(`Cat loader lineup set to ${getCatLoaderColors().join(" ")}`, "info");
        return;
      }

      if (command === "random-pool") {
        if (values.length > 0) {
          const pool = parseRandomPool(values.length === 1 && value === "all" ? "all" : values);
          if (!pool) {
            ctx.ui.notify("Choose all or a list of distinct cat colors (no random)", "error");
            return;
          }

          setCatLoaderRandomPool(pool);
          await saveSettings(ctx.cwd, getCurrentSettings());
        }

        const pool = getCatLoaderRandomPool();
        ctx.ui.notify(`Random pool: ${pool === "all" ? "all" : pool.join(" ")}`, "info");
        return;
      }

      if (command === "match-chance") {
        if (values.length > 0) {
          const chance = parseMatchChance(value);
          if (values.length !== 1 || chance === undefined) {
            ctx.ui.notify("Match chance must be auto or an integer from 0 to 100", "error");
            return;
          }

          setCatLoaderMatchChance(chance);
          await saveSettings(ctx.cwd, getCurrentSettings());
        }

        const chance = getCatLoaderMatchChance();
        ctx.ui.notify(`Match chance: ${chance === "auto" ? "auto" : `${chance}%`}`, "info");
        return;
      }

      if (command === "confetti") {
        if (value !== "on" && value !== "off") {
          ctx.ui.notify("Confetti must be on or off", "error");
          return;
        }
        setCatLoaderConfetti(value === "on");
        await saveSettings(ctx.cwd, getCurrentSettings());
        ctx.ui.notify(`Confetti ${value === "on" ? "enabled" : "disabled"}`, "info");
        return;
      }

      if (action === "preview" || action === "test") {
        if (isTmux()) {
          ctx.ui.notify("Cat loader disabled in tmux; using regular spinner", "info");
          return;
        }
        previewCatLoader(ctx);
        ctx.ui.notify("Showing cat loader preview", "info");
        return;
      }

      if (action !== "" && action !== "on") {
        ctx.ui.notify(COMMAND_USAGE, "error");
        return;
      }

      setCatLoaderEnabled(true);
      await saveSettings(ctx.cwd, getCurrentSettings());
      ctx.ui.notify(
        isTmux() ? "Cat loader disabled in tmux; using regular spinner" : "Cat loader enabled",
        "info",
      );
    },
  });
}
