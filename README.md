<p align="center">
  <img src="docs/icone/catulla-512.png" width="160" height="160" alt="Catulla icon: a golden letter C and a quill on a midnight blue background">
</p>

<h1 align="center">Catulla</h1>

<p align="center">Long-form writing software for Linux, made for novels and short stories.</p>

You write scene by scene, arrange and move the scenes freely, then turn them into a book.

Catulla works entirely offline: no account, no telemetry, no artificial intelligence. **The interface and the manual are in French only for now**; an English interface is planned.

![A chapter, one scene after another](docs/images/ecrire.png)

![The book plan: linked scenes in three acts, with their characters](docs/images/plan.png)

| Corkboard | Dark theme |
|---|---|
| ![The scenes of a chapter as index cards](docs/images/liege.png) | ![The same chapter in the dark theme](docs/images/sombre.png) |

## Features

- **Write**: French typography, footnotes, images with captions, spell checking, styles, focus mode, writing goals, abbreviations, character names suggested as you type.
- **Plan**: every scene of the book is a box, linked to the others by arrows, with its characters; laid out in columns if you like, or told as a one-page story.
- **Organise**: binder, corkboard, list, synopses, labels, statuses, keywords, collections, search, several panes.
- **Revise**: versions of every document with comparison, comments, coloured revision passes, repeated words, text read aloud.
- **Import**: Scrivener, DOCX, ODT, RTF, Markdown.
- **Make the book**: DOCX, ODT, EPUB, PDF, HTML page, Markdown and plain text. You leaf through the book before producing it, and clicking a title, a number or an ornament opens its setting. Eleven ready-made layouts, eight chapter openings, drop caps, lines aligned across facing pages, series and volume, and four book typefaces included, EB Garamond among them.

The full list, with what is tested, partial or missing, is in [docs/PARITE.md](docs/PARITE.md) (in French).

## Install

You need Debian or a derived distribution on a 64-bit computer (amd64). Catulla is tested on Debian 13 with GNOME.

Download the `.deb` package from the [Releases](../../releases) page, then install it from the folder where you saved it:

```bash
sudo apt install ./catulla_1.6.1_amd64.deb
```

## Learn

The start page and the Help menu (*Aide*) offer three ways to discover Catulla:

- **Step by step** (*Apprendre pas à pas*): a tutorial in a small practice project. It shows where to click and waits for each step to be done.
- **A finished book** (*Voir un livre terminé*): "Le dernier feu", a complete short story with its character sheets, versions and collections, and seven pages telling you where to look.
- **The manual** (*Manuel de Catulla*, F1): chapter by chapter, with a search field. You can also read it here: [docs/MANUEL.md](docs/MANUEL.md) (in French).

![The book preview before producing it](docs/images/compiler.png)

## Where your texts are kept

| What | Where |
|---|---|
| A project | a `Name.catulla` folder, wherever you created it |
| Automatic backups | `~/.local/share/catulla/sauvegardes` |
| Preferences and templates | `~/.config/catulla` |

Each document is a separate file, and exporting to Markdown or plain text makes it readable anywhere. You can keep a copy of the backups on another disk (Preferences, *Enregistrement* section): it is the best protection against a hardware failure.

**This repository contains only the code.** It does not back up any manuscript, and `.gitignore` leaves `.catulla` projects out.

## Known limitations

- DOCX files are checked with LibreOffice, not with Microsoft Word.
- Scrivener import has been tested on a project made for testing, not yet on a real manuscript.
- There are no bullet lists, tables or citation management. Images from an imported DOCX file or Scrivener project are stored in the Research section, with a link in their place: you put them back into the text yourself.

## For developers

Catulla is built on Tauri 2, WebKitGTK, ProseMirror and Rust. The code, its comments and the project documents are in French.

| Folder | Contents |
|---|---|
| `coeur/` | the core, in Rust: projects, versions, backups, imports, book compilation |
| `src-tauri/` | the window and its commands |
| `interface/` | the interface, in TypeScript |
| `essais/` | tests run in the real window |
| `paquet/` | how the `.deb` is built |
| `outils/` | code checks and formatting |
| `maquette/` | scripts that draw the reference screens and the icon |
| `docs/icone/` | the icon as SVG and PNG, for the documentation and GitHub |

You need Rust 1.89 or later, Node 22.6 or later, npm, and the development files for WebKitGTK 4.1 and GTK 3 (`libwebkit2gtk-4.1-dev` and `libgtk-3-dev` on Debian).

```bash
npm ci
```

```bash
outils/verifier.sh
```

```bash
paquet/construire.sh
```

The first command installs the interface dependencies, the second runs the quick checks, and the third builds the package in `paquet/`. The scripts use the tools found in `outils/sys` if there are any, and those of the system otherwise.

The project rules, past decisions and speed measurements are in [CLAUDE.md](CLAUDE.md) (in French).

## Rights

No licence is granted for now: all rights reserved. The free libraries used keep their own; the list is installed with the package, in `/usr/share/doc/catulla`. The typefaces in `polices/` are free too, each under its own licence, stored next to them: SIL Open Font License for EB Garamond, Crimson Pro and Baskervville, GUST Font License for TeX Gyre Pagella.

Catulla is an independent project, not affiliated with Literature & Latte, the publisher of Scrivener.
