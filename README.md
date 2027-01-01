<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.png">
    <img src="assets/logo-light.png" width="500" alt="A fan deck of forty paint chips, one for each theme">
  </picture>

# Swatchbook

### Forty themes for the Claude desktop app, and any you add

[![Claude Code: 2.1.324+](https://img.shields.io/badge/Claude_Code-2.1.324%2B-D97757?logo=claude&logoColor=white)](#install) [![Themes: 26 dark, 14 light](https://img.shields.io/badge/Themes-26_dark%2C_14_light-blue)](#the-collection) [![Tested on: macOS](https://img.shields.io/badge/Tested_on-macOS-brightgreen?logo=apple&logoColor=white)](#install) [![License: MIT](https://img.shields.io/badge/License-MIT-yellow)](LICENSE)

[Install](#install) &nbsp;•&nbsp; [Add your own](#add-your-own) &nbsp;•&nbsp; [Favorites](#keep-the-ones-you-like) &nbsp;•&nbsp; [Collection](#the-collection)

<br>

  <img src="assets/demo.webp" width="100%" alt="Two panes side by side. In the picker on the right, clicking Tokyo Night, Monokai, Solarized Dark and Rosé Pine Dawn changes the colors of both. Then typing 'rain on slate roofs' makes a new blue-gray theme.">

</div>

## Get started

Click a card and the chat, the panes, the buttons and the code all change at once. When none of the forty is right, describe the one you want.

```sh
claude plugin install swatchbook --marketplace divisionseven/swatchbook
```

Then type `/themes` in the Code tab. There are [other ways to install](#install) too.

## Add your own

<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/add-dark.png">
    <img src="assets/add-light.png" width="100%" alt="Left: a field to describe or paste a theme, with ten themes found in VS Code below it. Right: four themes made from descriptions: Slate Rain, Citrus Grove, Reading Room and Peach Tide.">
  </picture>
</p>

Click **Your own** and choose a way in.

- **Describe it.** "Old library, green reading lamps" is enough. Claude picks the palette. It can see the theme you're using, so "this, but warmer" works too.
- **Bring one from VS Code.** Swatchbook finds the color themes installed in VS Code, Cursor, Windsurf and VSCodium, and shows them as cards.
- **Paste one.** It takes the JSON of a VS Code theme, a path to that file, or a theme someone shared from Swatchbook.

Whatever you start from, Swatchbook adjusts it until text is readable on every surface, then puts it to use. The menu on your theme's card edits it, copies it as text to send to someone, or deletes it. To edit, say what should change, like "a warmer accent". Then keep the result or undo it.

## Keep the ones you like

<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/keep-dark.png">
    <img src="assets/keep-light.png" width="100%" alt="Left: four favorites, with one light and one dark theme in use together. Right: a search for blue that finds nine dark themes and more light ones.">
  </picture>
</p>

Star a theme and it moves to the top. Hide the ones you'll never use, and they wait in a closed section at the bottom in case you change your mind. Search looks at names and colors, so "blue" and "cream" both find something.

Turn on **Follow light and dark** to keep two themes at once. The app shows the light one in light mode and the dark one in dark mode.

## The collection

<p><img src="assets/themes/01.png" width="100%" alt="Blackout, Vesper, GitHub Dark"></p>
<p><img src="assets/themes/02.png" width="100%" alt="Tokyo Night, Catppuccin Mocha, Rosé Pine"></p>
<p><img src="assets/themes/03.png" width="100%" alt="Dracula, One Dark Pro, Night Owl"></p>
<p><img src="assets/themes/04.png" width="100%" alt="Monokai, Kanagawa, Gruvbox Material"></p>
<p><img src="assets/themes/05.png" width="100%" alt="Everforest, Nord, Solarized Dark"></p>
<p><img src="assets/themes/06.png" width="100%" alt="Ayu Dark, Ayu Mirage, Catppuccin Macchiato"></p>
<p><img src="assets/themes/07.png" width="100%" alt="Rosé Pine Moon, Palenight, Synthwave ’84"></p>
<p><img src="assets/themes/08.png" width="100%" alt="Cobalt2, Flexoki Dark, Poimandres"></p>
<p><img src="assets/themes/09.png" width="100%" alt="Horizon, Moonlight, Claude's default"></p>
<p><img src="assets/themes/10.png" width="100%" alt="GitHub Light, Catppuccin Latte, Rosé Pine Dawn"></p>
<p><img src="assets/themes/11.png" width="100%" alt="Solarized Light, One Light, Gruvbox Light"></p>
<p><img src="assets/themes/12.png" width="100%" alt="Everforest Light, Tokyo Night Light, Ayu Light"></p>
<p><img src="assets/themes/13.png" width="100%" alt="Kanagawa Lotus, Flexoki Light, Light Owl"></p>
<p><img src="assets/themes/14.png" width="100%" alt="Vitesse Light, Noctis Lux, Your own"></p>

Most of these palettes were drawn for code editors, where muted text can be faint. An app is mostly prose, so text here is stronger where the original falls short. In all forty, main text has a contrast of at least 9:1 on every surface, and muted text at least 4.5:1.

Code is highlighted by a theme the desktop app already ships. Where it has no exact match, Swatchbook uses the closest one. Those code colors are the app's own, so the contrast figures don't cover them.

## Install

You need the Claude desktop app with Claude Code 2.1.324 or later. The app includes its own copy. You can open the picker in the terminal and VS Code, but the colors show only in the desktop app. Developed and tested on macOS.

**From a shell.** This also makes it available in the desktop app.

```sh
claude plugin install swatchbook --marketplace divisionseven/swatchbook
```

**In a terminal session**

```
/plugin install swatchbook --marketplace divisionseven/swatchbook
```

**In the desktop app.** Click **+** next to the prompt box, choose **Plugins**, then **Add marketplace**. Enter `divisionseven/swatchbook` and choose **Add plugin**.

If another plugin already uses `/themes`, open the picker with `/swatchbook`. Use one theme mod at a time. Each one sets the whole look, so the most recent wins.

## What it does on your computer

A mod is code that runs with your permissions, so here is all of it.

- It sets the app's colors. It saves the themes you add, your favorites, the ones you hid, and which theme is in use.
- It checks those saved choices once a second, so a theme you pick in one session shows up in every open session.
- **From VS Code** reads the theme files in your editors' extension folders. It looks only when you press the button.
- Pasting a path reads that one file.
- **Make theme** sends your description and the current theme's colors to Claude Sonnet, through the account you use for Claude Code. Pasted themes are read on your computer and aren't sent.

It runs no programs, and it has no server and no analytics.

## Work on it

```sh
git clone https://github.com/divisionseven/swatchbook
claude --plugin-dir ./swatchbook
```

```sh
claude plugin validate ./swatchbook
claude plugin test ./swatchbook
```

The collection is in [`hooks/collection.ts`](hooks/collection.ts). Each theme is a few colors, and hover states, borders and the rest are worked out from them. The tests fail if the desktop app would refuse to draw a theme, or if its text is too faint.

## Credits

Blackout is Swatchbook's own. The other palettes are adapted from other people's work. If you like one, use the original in your editor too.

<details>
<summary>Every adapted theme, its source and its license</summary>

| Theme | Original | License |
| --- | --- | --- |
| Ayu Light, Mirage and Dark | [Ayu](https://github.com/ayu-theme/vscode-ayu) | MIT |
| Catppuccin Latte, Macchiato and Mocha | [Catppuccin](https://github.com/catppuccin/catppuccin) | MIT |
| Cobalt2 | [Cobalt2](https://github.com/wesbos/cobalt2-vscode) | MIT |
| Dracula | [Dracula](https://github.com/dracula/dracula-theme) | MIT |
| Everforest, light and dark | [Everforest](https://github.com/sainnhe/everforest) | MIT |
| Flexoki, light and dark | [Flexoki](https://github.com/kepano/flexoki) | MIT |
| GitHub, light and dark | [GitHub VS Code themes](https://github.com/primer/github-vscode-theme) | MIT |
| Gruvbox Light | [Gruvbox Theme](https://github.com/jdinhify/vscode-theme-gruvbox) | MIT |
| Gruvbox Material | [Gruvbox Material](https://github.com/sainnhe/gruvbox-material) | MIT |
| Horizon | [Horizon](https://github.com/jolaleye/horizon-theme-vscode) | MIT |
| Kanagawa and Kanagawa Lotus | [Kanagawa](https://github.com/rebelot/kanagawa.nvim) | MIT |
| Monokai | [VS Code](https://github.com/microsoft/vscode) | MIT |
| Moonlight | [Moonlight](https://github.com/atomiks/moonlight-vscode-theme) | MIT |
| Night Owl and Light Owl | [Night Owl](https://github.com/sdras/night-owl-vscode-theme) | MIT |
| Noctis Lux | [Noctis](https://github.com/liviuschera/noctis) | MIT |
| Nord | [Nord](https://github.com/nordtheme/nord) | MIT |
| One Dark Pro | [One Dark Pro](https://github.com/Binaryify/OneDark-Pro) | MIT |
| One Light | [Atom One Light](https://github.com/akamud/vscode-theme-onelight) | MIT |
| Palenight | [Palenight](https://github.com/whizkydee/vscode-palenight-theme) | MIT |
| Poimandres | [Poimandres](https://github.com/drcmda/poimandres-theme) | MIT |
| Rosé Pine, Moon and Dawn | [Rosé Pine](https://github.com/rose-pine/rose-pine-theme) | MIT |
| Solarized, light and dark | [Solarized](https://github.com/altercation/solarized) | MIT |
| Synthwave ’84 | [SynthWave ’84](https://github.com/robb0wen/synthwave-vscode) | MIT |
| Tokyo Night, light and dark | [Tokyo Night](https://github.com/tokyo-night/tokyo-night-vscode-theme) | MIT |
| Vesper | [Vesper](https://github.com/raunofreiberg/vesper) | MIT |
| Vitesse Light | [Vitesse](https://github.com/antfu/vscode-theme-vitesse) | MIT |

</details>

## Support Swatchbook

[![GitHub Sponsors: Donate](https://img.shields.io/badge/GitHub%20Sponsors-Donate-green?logo=githubsponsors)](https://github.com/sponsors/divisionseven) [![Buy Me a Coffee: Donate](https://img.shields.io/badge/BuyMeACoffee-Donate-green?logo=buymeacoffee)](https://buymeacoffee.com/divisionseven)

> [!NOTE]
> Swatchbook is free and open-source software, built and maintained independently.
> If the tool provides value to your workflow or organization, consider supporting its
> continued development, and starring the project so that others can find it.
>
> Your support helps fund ongoing maintenance, feature development, and infrastructure
> costs — keeping the project available to everyone at no cost. Thank you.

## License

[MIT](LICENSE)

The pane in the theme pictures is [Sidetrack](https://github.com/divisionseven/sidetrack), source control for Claude Code by the same maker.
