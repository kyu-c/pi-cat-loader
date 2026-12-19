<p align="center">
  <img src="https://raw.githubusercontent.com/kyu-c/pi-cat-loader/main/assets/banner.gif" alt="Four cats rolling beside Pi’s Working indicator" width="720">
</p>

# pi-cat-loader

[![npm version](https://img.shields.io/npm/v/@kyuc/pi-cat-loader)](https://www.npmjs.com/package/@kyuc/pi-cat-loader)

Animated rolling cat loader for [pi](https://pi.dev). Replaces pi's inline spinner with cat animation and adds `/cat-loader` command controls.

## Installation

```bash
pi install npm:@kyuc/pi-cat-loader
```

## Demo

https://github.com/user-attachments/assets/c1bd0e65-c1c3-42d9-b8d6-38fea42289ae

## Compatibility

This extension requires a terminal with inline image support. Known terminals that work include:

- Ghostty
- Kitty
- WezTerm
- iTerm2

This extension does not work inside tmux. When tmux is detected, the cat loader is automatically disabled and pi falls back to its regular spinner.

## Commands

```text
/cat-loader on                    Enable cat loader
/cat-loader off                   Disable cat loader
/cat-loader preview               Show cat loader for 5 seconds
/cat-loader clear                 Clear terminal images
/cat-loader size <value>          Set each cat's width (small, medium, large, or 1-20)
/cat-loader speed <value>         Set frame rate (slow, normal, fast, or 1-60 FPS)
/cat-loader color <colors...>     Set 1–5 ordered colors (classic, black, gray/grey, white, peach, tuxedo, random)
/cat-loader random-pool [pool]    Show the pool, set colors, or use all to restore every color
/cat-loader match-chance [value]  Show or set the chance of continuing a match (0–100 or auto)
/cat-loader confetti <on|off>     Toggle confetti when 3+ random cats match
/cat-loader help                  Show help
```

## Multiple cats

```text
/cat-loader color white black grey
/cat-loader color black black white gray peach
/cat-loader color classic
/cat-loader color white random random
```

Choose 1–5 cats in left-to-right order; repeated colors are allowed. One color returns to a single cat. Cats animate in sync at the same speed, with one-cell gaps. Size applies to each cat. When the terminal is too narrow, trailing cats are hidden until space is available—cats never shrink or wrap.

By default, each `random` slot independently picks from the available colors with equal odds at the start of each loading run or preview. Picks stay fixed across animation frames, redraws, and resizing. Duplicates and repeated picks between runs are allowed. Settings retain `random`, not the picked colors.

When every slot is `random` and 3 or more visible cats land on the same color, confetti pops over the cats once at the start of the run (kitty only). Turn it off with `/cat-loader confetti off`.

## Random pool

```text
/cat-loader random-pool black white tuxedo
/cat-loader random-pool
/cat-loader random-pool all
```

Set one or more distinct colors for `random` slots without changing the lineup. Fixed cats are unaffected. A single color makes every random pick match. Omit arguments to see the current pool. The default, `all`, includes future colors.

## Match chance

```text
/cat-loader match-chance 30
/cat-loader match-chance
/cat-loader match-chance auto
```

When every slot is `random`, the first cat picks uniformly from the pool. With `30`, each following cat has a 30% chance to match the first **until the first mismatch**. The other colors split the remaining 70% equally. After a mismatch, all remaining cats pick uniformly. For three cats, the chance of a full match is 30% × 30% = 9%.

Use a whole percentage from 0 to 100, omit the value to see the current setting, or use `auto` to restore independent picks. Mixed lineups ignore this setting. A single-color pool always matches.

## Configuration

Settings are saved under pi's `catLoader` config key. You can change these through `/cat-loader` commands, or edit pi settings directly:

```json
{
  "catLoader": {
    "enabled": true,
    "sizeCells": 4,
    "framesPerSecond": 20,
    "colors": ["white", "black", "gray"],
    "randomPool": "all",
    "matchChance": "auto",
    "confetti": true
  }
}
```

`sizeCells` must be `1-20` per cat. `framesPerSecond` must be `1-60`. `colors` must contain 1–5 entries: `classic`, `black`, `gray`, `white`, `peach`, `tuxedo`, or `random`. `grey` is accepted and saved as `gray`. Default: one `classic` cat. Invalid lineups fall back to this default. `confetti` defaults to `true`.

`randomPool` accepts `"all"` or a nonempty array of distinct colors (e.g. `["black", "tuxedo"]`). Invalid pools, including duplicate colors or `random`, fall back to `"all"`.

`matchChance` accepts `"auto"` or an integer from 0 to 100. Missing or invalid values default to `"auto"`.

Legacy `"color": "black"` settings load as `"colors": ["black"]`. Within one settings file, `colors` takes precedence over `color`. Project settings override global settings, including legacy colors. Commands save the new `colors` format globally.
