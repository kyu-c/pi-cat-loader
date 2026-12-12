import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { CONFIG_DIR_NAME, getAgentDir } from "@earendil-works/pi-coding-agent";
import { Type, type Static } from "typebox";
import { Value } from "typebox/value";

import { CAT_LOADER_COLORS, MAX_CATS } from "./cat-frames.ts";

const ColorSchema = Type.Enum(CAT_LOADER_COLORS);

const RandomPoolSchema = Type.Union(
  [Type.Literal("all"), Type.Array(ColorSchema, { minItems: 1, uniqueItems: true })],
  { default: "all" },
);

const MatchChanceSchema = Type.Union(
  [Type.Literal("auto"), Type.Integer({ minimum: 0, maximum: 100 })],
  { default: "auto" },
);

const ColorsSchema = Type.Array(Type.Union([ColorSchema, Type.Literal("random")]), {
  default: ["classic"],
  minItems: 1,
  maxItems: MAX_CATS,
  description: "Ordered cat colors; repeats allowed. Random picks per slot for each loading run.",
});

export const CatLoaderSettingsSchema = Type.Object(
  {
    enabled: Type.Boolean({
      default: true,
      description: "Whether the cat loader is enabled.",
    }),
    sizeCells: Type.Integer({
      default: 4,
      minimum: 1,
      maximum: 20,
      description: "Width of each cat in terminal cells.",
    }),
    framesPerSecond: Type.Integer({
      default: 20,
      minimum: 1,
      maximum: 60,
      description: "Animation frames rendered per second.",
    }),
    colors: ColorsSchema,
    randomPool: RandomPoolSchema,
    matchChance: MatchChanceSchema,
    confetti: Type.Boolean({
      default: true,
      description: "Pop confetti when 3 or more random cats all match.",
    }),
  },
  { additionalProperties: false },
);

export type CatLoaderSettings = Static<typeof CatLoaderSettingsSchema>;

const SETTINGS_KEY = "catLoader";
export const DEFAULT_SETTINGS: CatLoaderSettings = Value.Create(CatLoaderSettingsSchema);

function getGlobalSettingsPath(): string {
  return join(getAgentDir(), "settings.json");
}

function getProjectSettingsPath(cwd: string): string {
  return join(cwd, CONFIG_DIR_NAME, "settings.json");
}

function parseSettings(value: unknown): CatLoaderSettings {
  return Value.Parse(CatLoaderSettingsSchema, Value.Repair(CatLoaderSettingsSchema, value));
}

function normalizeColors(value: unknown): unknown {
  return Array.isArray(value) ? value.map((color) => (color === "grey" ? "gray" : color)) : value;
}

export function parseRandomPool(value: unknown): CatLoaderSettings["randomPool"] | undefined {
  const pool = normalizeColors(value);
  return Value.Check(RandomPoolSchema, pool) ? pool : undefined;
}

// Normalize each scope before merging so a legacy project color can override
// a global lineup. Within one scope, the new colors field takes precedence.
function normalizeSettings(value: unknown): Record<string, unknown> {
  if (!isObject(value)) return {};
  const { color, ...settings } = value;
  if (!("colors" in settings) && color !== undefined) settings.colors = [color];
  if ("colors" in settings) {
    const colors = normalizeColors(settings.colors);
    settings.colors = Value.Check(ColorsSchema, colors) ? colors : ["classic"];
  }
  if ("randomPool" in settings) {
    settings.randomPool = parseRandomPool(settings.randomPool) ?? "all";
  }
  if ("matchChance" in settings && !Value.Check(MatchChanceSchema, settings.matchChance)) {
    settings.matchChance = "auto";
  }
  return settings;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

async function readSettingsFile(path: string): Promise<Record<string, unknown>> {
  try {
    const content = await readFile(path, "utf8");
    const parsed = JSON.parse(content) as unknown;
    return isObject(parsed) ? parsed : {};
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return {};
    }
    throw error;
  }
}

export async function loadSettings(
  cwd: string,
  options: { includeProjectSettings?: boolean } = {},
): Promise<CatLoaderSettings> {
  const globalSettings = await readSettingsFile(getGlobalSettingsPath());
  const projectSettings =
    options.includeProjectSettings === false
      ? {}
      : await readSettingsFile(getProjectSettingsPath(cwd));
  const rawSettings = {
    ...normalizeSettings(globalSettings[SETTINGS_KEY]),
    ...normalizeSettings(projectSettings[SETTINGS_KEY]),
  };
  return parseSettings(rawSettings);
}

export async function saveSettings(_cwd: string, settings: CatLoaderSettings): Promise<void> {
  const settingsPath = getGlobalSettingsPath();
  const fileSettings = await readSettingsFile(settingsPath);

  fileSettings[SETTINGS_KEY] = settings;
  await mkdir(dirname(settingsPath), { recursive: true });
  await writeFile(settingsPath, `${JSON.stringify(fileSettings, null, 2)}\n`, "utf8");
}
