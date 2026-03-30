# LDR | Home Page

![Version](https://img.shields.io/badge/version-1.0.0-blue)
![Obsidian](https://img.shields.io/badge/Obsidian-1.0.0+-purple)
![License](https://img.shields.io/badge/license-MIT-green)

A minimal, customizable home page dashboard for Obsidian. Opens automatically on startup and replaces the default empty workspace with a structured overview panel.

---

## Features

- Hero section with title, subtitle, quote, and optional background image
- Three configurable quick-action panels (command, note, or URL)
- Todo panel linked to a Markdown file with tab support
- Pinned notes panel for quick access to selected notes
- Image panels for visual customization
- Edit mode to configure all sections without leaving Obsidian
- Reopens automatically when all leaves are closed

---

## Installation

### Manual

1. Download `main.js`, `manifest.json`, and `styles.css`
2. Create the folder `.obsidian/plugins/ldr-obsidian-home-page/` in your vault
3. Copy the files into that folder
4. Restart Obsidian
5. Go to **Settings → Community Plugins → Enable "LDR | Home Page"**

### Development

```bash
git clone https://github.com/ldr-devx/ldr-obsidian-home-page
cd ldr-obsidian-home-page
npm install
npm run dev
```

---

## Configuration

Go to **Settings → LDR | Home Page** or use the edit mode toggle inside the dashboard.

| Setting | Description |
|---------|-------------|
| Vault title | Title shown at the top of the dashboard |
| Hero title / subtitle | Main heading and subheading in the hero section |
| Quote text / author | Quote displayed in the body section |
| Hero image | Background image for the hero panel |
| Trio panels | Three quick-action buttons (command, note, or URL) |
| Todo file | Path to the Markdown file used as a todo list |
| Todo tab names | Labels for each section tab in the todo panel |
| Selected notes | Notes pinned to the notes panel |
| Tracker path | Path to the habits file (used with LDR | Grid Tracker) |

---

## Requirements

- Obsidian 1.0.0 or later

---

## License

MIT License — see [LICENSE](LICENSE) for details.

---

Made by [LDR_Dev](https://github.com/ldr-devx)
