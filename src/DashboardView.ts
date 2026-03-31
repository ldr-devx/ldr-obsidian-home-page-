// ─────────────────────────────────────────────
//  LDR | Home Page — Dashboard View (Fase 4)
// ─────────────────────────────────────────────

import {
  ItemView,
  WorkspaceLeaf,
  TFile,
  Notice,
  TAbstractFile,
  Platform,
} from "obsidian";
import type { LDRSettings } from "./types";

export const VIEW_TYPE_LDR_DASHBOARD = "ldr-home-page-view";

export interface ILDRPlugin {
  settings: LDRSettings;
  saveSettings(): Promise<void>;
  refreshView(): void;
}

export class DashboardView extends ItemView {
  plugin: ILDRPlugin;
  private fontStyleEl: HTMLStyleElement | null = null;
  private activeTab: number = 0;
  private _scrollRAF: number | null = null;
  private _cardScrollCleanup: (() => void) | null = null;
  private _animCleanup: (() => void) | null = null;
  private _visibilityHandler: (() => void) | null = null;

  constructor(leaf: WorkspaceLeaf, plugin: ILDRPlugin) {
    super(leaf);
    this.plugin = plugin;
  }

  getViewType(): string {
    return VIEW_TYPE_LDR_DASHBOARD;
  }
  getDisplayText(): string {
    return "LDR | Home Page";
  }
  getIcon(): string {
    return "home";
  }

  async onOpen(): Promise<void> {
    this.render();
  }
  async onClose(): Promise<void> {
    this._cleanupCardScroll();
    this._cleanupAnimations();
    if (this.fontStyleEl) {
      this.fontStyleEl.remove();
      this.fontStyleEl = null;
    }
  }
  refresh(): void {
    this.render();
  }

  // ─────────────────────────────────────────
  //  FONT INJECTION
  // ─────────────────────────────────────────
  private injectFonts(): void {
    if (document.getElementById("ldr-fonts")) return;
    const toURL = (filename: string) => {
      try {
        const adapter = (this.app as any).vault.adapter;
        // En desktop: basePath es la ruta absoluta del vault
        const basePath = adapter.basePath ?? adapter.getRealPath?.("") ?? "";
        if (basePath) {
          return `app://local/${basePath}/.obsidian/plugins/ldr-obsidian-home-page/fonts/${filename}`.replace(
            /\\/g,
            "/",
          );
        }
      } catch (_) {}
      // Fallback: ruta relativa via resourcePath del manifest
      const pluginPath =
        (this.app as any).plugins?.plugins?.["ldr-obsidian-home-page"]?.manifest
          ?.dir ?? ".obsidian/plugins/ldr-obsidian-home-page";
      return `app://obsidian.md/${pluginPath}/fonts/${filename}`;
    };

    // En mobile los OTF locales no son accesibles via app:// — se omiten y
    // se usa el monospace del sistema como fallback sin romper nada.
    const monoCSS = Platform.isMobile
      ? `@font-face { font-family: 'PPModelMono'; src: local('monospace'); font-display: swap; }`
      : [
          { file: "PPModelMono-Light.otf", weight: 300, style: "normal" },
          { file: "PPModelMono-LightItalic.otf", weight: 300, style: "italic" },
          { file: "PPModelMono-Medium.otf", weight: 500, style: "normal" },
          { file: "PPModelMono-MediumItalic.otf", weight: 500, style: "italic" },
          { file: "PPModelMono-Super.otf", weight: 900, style: "normal" },
          { file: "PPModelMono-SuperItalic.otf", weight: 900, style: "italic" },
        ]
          .map(
            (f) => `
      @font-face {
        font-family: 'PPModelMono';
        src: url('${toURL(f.file)}') format('opentype');
        font-weight: ${f.weight}; font-style: ${f.style}; font-display: swap;
      }`,
          )
          .join("");

    // Playfair Display para el titulo hero (similar al serif editorial de la referencia)
    if (!document.getElementById("ldr-gfonts")) {
      const gfLink = document.createElement("link");
      gfLink.id = "ldr-gfonts";
      gfLink.rel = "stylesheet";
      gfLink.href =
        "https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&display=swap";
      document.head.appendChild(gfLink);
    }

    const style = document.createElement("style");
    style.id = "ldr-fonts";
    style.textContent =
      monoCSS +
      `
      @font-face {
        font-family: 'PPModelPlastic';
        src: url('${toURL("PPModelPlastic-LightItalic.otf")}') format('opentype');
        font-weight: 300; font-style: italic; font-display: swap;
      }`;
    document.head.appendChild(style);
    this.fontStyleEl = style;
  }

  // ─────────────────────────────────────────
  //  RENDER
  // ─────────────────────────────────────────
  private render(): void {
    this._cleanupCardScroll();
    this._cleanupAnimations();
    const root = this.containerEl.children[1] as HTMLElement;
    root.empty();
    root.addClass("ldr-root");
    this.injectFonts();
    const s = this.plugin.settings;
    this.buildNavbar(root, s);
    this.buildHero(root, s);
    this.buildTitle(root, s);
    this.buildQuoteRow(root, s);
    this.buildMidRow(root, s);
    this.buildTrioRow(root, s);
    root.createDiv({ cls: "ldr-divider ldr-anim-block ldr-anim-fade" });
    this.buildNoteCards(root, s);
    root.createDiv({ cls: "ldr-footer" });
    this.initScrollObserver(root);
  }

  // ─────────────────────────────────────────
  //  NAVBAR
  // ─────────────────────────────────────────
  private buildNavbar(root: HTMLElement, s: LDRSettings): void {
    const navbar = root.createDiv({ cls: "ldr-navbar" });
    const inner = navbar.createDiv({ cls: "ldr-navbar-inner" });
    const navLeft = inner.createDiv({ cls: "ldr-navbar-left" });
    navLeft.createEl("span", { text: s.vaultTitle, cls: "ldr-vault-title" });
    const navCenter = inner.createDiv({ cls: "ldr-navbar-center" });
    const navLinks: { label: string; action: () => void }[] = [
      {
        label: "grafic",
        action: () =>
          (this.app as any).commands.executeCommandById("graph:open"),
      },
      {
        label: "note",
        action: async () => {
          let name = "Untitled";
          let i = 1;
          while (this.app.vault.getAbstractFileByPath(`${name}.md`))
            name = `Untitled ${i++}`;
          const nf = await this.app.vault.create(`${name}.md`, "");
          await this.app.workspace.getLeaf(false).openFile(nf);
        },
      },
      {
        label: "canva",
        action: () =>
          (this.app as any).commands.executeCommandById("canvas:new-file"),
      },
      {
        label: "today",
        action: () =>
          (this.app as any).commands.executeCommandById("daily-notes"),
      },
    ];
    navLinks.forEach(({ label, action }) => {
      navCenter
        .createEl("button", { text: label, cls: "ldr-nav-btn" })
        .addEventListener("click", action);
    });
    const navRight = inner.createDiv({ cls: "ldr-navbar-right" });
    const editBtn = navRight.createDiv({
      cls: "ldr-edit-btn" + (s.editMode ? " ldr-edit-active" : ""),
    });
    editBtn.createEl("span", { cls: "ldr-edit-icon" });
    editBtn.addEventListener("click", async () => {
      s.editMode = !s.editMode;
      await this.plugin.saveSettings();
      this.render();
    });
  }

  // ─────────────────────────────────────────
  //  HERO IMAGE
  // ─────────────────────────────────────────
  private buildHero(root: HTMLElement, s: LDRSettings): void {
    const hero = root.createDiv({
      cls: "ldr-hero ldr-anim-block ldr-anim-fade",
    });
    this.buildImagePanel(
      hero,
      s.heroImage,
      "ldr-hero-inner",
      s.editMode,
      async (path) => {
        s.heroImage = path;
        await this.plugin.saveSettings();
        this.render();
      },
    );
  }

  // ─────────────────────────────────────────
  //  TITLE
  // ─────────────────────────────────────────
  private buildTitle(root: HTMLElement, s: LDRSettings): void {
    const block = root.createDiv({
      cls: "ldr-title-block ldr-anim-block ldr-anim-fade",
    });
    const h1 = block.createEl("h1", { cls: "ldr-hero-title ldr-loop-anim" });
    h1.textContent = s.heroTitle;
  }

  // ─────────────────────────────────────────
  //  QUOTE ROW — solo icono + quote (sin repeticion del titulo)
  // ─────────────────────────────────────────
  private buildQuoteRow(root: HTMLElement, s: LDRSettings): void {
    const row = root.createDiv({
      cls: "ldr-quote-row ldr-anim-block ldr-anim-fade",
    });
    const icon = row.createDiv({ cls: "ldr-quote-icon" });
    icon.innerHTML = `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
      <circle cx="40" cy="40" r="36" fill="none" stroke="currentColor" stroke-width="1"/>
      <circle cx="40" cy="40" r="22" fill="none" stroke="currentColor" stroke-width="1"/>
      <circle cx="40" cy="40" r="8"  fill="none" stroke="currentColor" stroke-width="1"/>
      <line x1="4"  y1="40" x2="76" y2="40" stroke="currentColor" stroke-width="1"/>
      <line x1="40" y1="4"  x2="40" y2="76" stroke="currentColor" stroke-width="1"/>
    </svg>`;
    row.createDiv({ cls: "ldr-quote-divider" });
    const text = row.createDiv({ cls: "ldr-quote-text" });
    const quoteBody = text.createEl("p", {
      cls: "ldr-quote-body ldr-glitch-text",
    });
    quoteBody.dataset.text = s.quoteText;
    quoteBody.textContent = s.quoteText;
    text.createEl("p", { text: s.quoteAuthor, cls: "ldr-quote-author" });
  }

  // ─────────────────────────────────────────
  //  MID ROW — imagen + reloj + panel + todo
  // ─────────────────────────────────────────
  private buildMidRow(root: HTMLElement, s: LDRSettings): void {
    const row = root.createDiv({ cls: "ldr-mid-row ldr-anim-block" });
    const left = row.createDiv({ cls: "ldr-mid-left ldr-anim-slide-left" });

    // El panel tall y el reloj comparten el mismo ancho via flex-column
    this.buildImagePanel(
      left.createDiv({ cls: "ldr-panel-tall" }),
      s.imagePanelLeft,
      "ldr-panel-inner",
      s.editMode,
      async (p) => {
        s.imagePanelLeft = p;
        await this.plugin.saveSettings();
        this.render();
      },
    );
    // Reloj: mismo ancho que el panel tall
    this.buildClock(left);

    const right = row.createDiv({ cls: "ldr-mid-right ldr-anim-slide-right" });
    this.buildImagePanel(
      right.createDiv({ cls: "ldr-panel-short" }),
      s.imagePanelTop,
      "ldr-panel-inner",
      s.editMode,
      async (p) => {
        s.imagePanelTop = p;
        await this.plugin.saveSettings();
        this.render();
      },
    );
    this.buildTodoWidget(right, s);
  }

  // ─────────────────────────────────────────
  //  CLOCK WIDGET
  // ─────────────────────────────────────────
  private buildClock(container: HTMLElement): void {
    const widget = container.createDiv({ cls: "ldr-clock-widget" });
    const dateEl = widget.createEl("p", { cls: "ldr-clock-date" });
    const timeEl = widget.createEl("p", { cls: "ldr-clock-time" });
    const dayEl = widget.createEl("p", { cls: "ldr-clock-day" });

    const DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
    const MONTHS = [
      "JAN",
      "FEB",
      "MAR",
      "APR",
      "MAY",
      "JUN",
      "JUL",
      "AUG",
      "SEP",
      "OCT",
      "NOV",
      "DEC",
    ];
    const pad = (n: number) => String(n).padStart(2, "0");

    const tick = () => {
      const now = new Date();
      timeEl.setText(
        `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`,
      );
      dateEl.setText(
        `${pad(now.getDate())} ${MONTHS[now.getMonth()]} ${now.getFullYear()}`,
      );
      dayEl.setText(`${DAYS[now.getDay()]} — LOCAL`);
    };

    tick();
    const interval = window.setInterval(tick, 1000);

    // Cleanup cuando el widget se desmonte del DOM
    const obs = new MutationObserver(() => {
      if (!widget.isConnected) {
        window.clearInterval(interval);
        obs.disconnect();
      }
    });
    obs.observe(widget.parentElement ?? document.body, { childList: true });
  }

  // ─────────────────────────────────────────
  //  TODO WIDGET
  // ─────────────────────────────────────────
  private buildTodoWidget(container: HTMLElement, s: LDRSettings): void {
    const widget = container.createDiv({ cls: "ldr-todo-widget" });

    // ── Header row: titulo + boton editar ─────────────────────────────
    const headerRow = widget.createDiv({ cls: "ldr-todo-header-row" });
    headerRow.style.cssText =
      "display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;";
    headerRow.createEl("p", {
      text: "TODO LIST",
      cls: "ldr-todo-title",
    }).style.margin = "0";

    const todoFile = this.app.vault.getAbstractFileByPath(s.todoFile);

    // ── Sin archivo ────────────────────────────────────────────────────
    if (!todoFile || !(todoFile instanceof TFile)) {
      const list = widget.createDiv({ cls: "ldr-todo-list" });
      list.createEl("p", {
        text: "Archivo de tareas no encontrado.",
        cls: "ldr-todo-empty",
      });
      const btn = list.createEl("button", {
        text: `Crear ${s.todoFile}`,
        cls: "ldr-todo-create-btn",
      });
      btn.addEventListener("click", async () => {
        await this.ensureTodoFile(s);
        this.render();
      });
      return;
    }

    // ── Estado de edicion (local al widget, persiste mientras no re-render) ─
    let isEditing = false;

    // Boton toggle edicion
    const editBtn = headerRow.createEl("button", {
      text: "editar md",
      cls: "ldr-todo-edit-btn",
    });

    // ── Contenido principal ────────────────────────────────────────────
    const contentArea = widget.createDiv({ cls: "ldr-todo-content-area" });
    contentArea.style.cssText =
      "flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden;";

    // ── Render modo LECTURA ────────────────────────────────────────────
    const renderReadMode = (content: string) => {
      contentArea.empty();
      editBtn.classList.remove("ldr-editing");
      editBtn.textContent = "editar md";

      const sections = this.parseTodoSections(content);
      const sectionKeys = Object.keys(sections);

      if (sectionKeys.length === 0) {
        contentArea.createEl("p", {
          text: "Sin secciones en el archivo.",
          cls: "ldr-todo-empty",
        });
        return;
      }

      if (this.activeTab >= sectionKeys.length) this.activeTab = 0;

      const tabBar = contentArea.createDiv({ cls: "ldr-todo-tabs" });
      sectionKeys.forEach((name, i) => {
        const tab = tabBar.createEl("button", {
          text: name,
          cls:
            "ldr-todo-tab" +
            (i === this.activeTab ? " ldr-todo-tab-active" : ""),
        });
        tab.addEventListener("click", () => {
          this.activeTab = i;
          tabBar
            .querySelectorAll(".ldr-todo-tab")
            .forEach((t, ti) =>
              t.classList.toggle("ldr-todo-tab-active", ti === i),
            );
          renderSection(sectionKeys[i]);
        });
      });

      const listEl = contentArea.createDiv({ cls: "ldr-todo-list" });

      // ── renderSection: items con MD parseado + links clickeables ──────
      const renderSection = (sectionName: string) => {
        listEl.empty();
        this.app.vault.read(todoFile as TFile).then((freshContent: string) => {
          const freshSections = this.parseTodoSections(freshContent);
          const freshItems = freshSections[sectionName] ?? [];

          if (freshItems.length === 0) {
            listEl.createEl("p", {
              text: "Sin tareas.",
              cls: "ldr-todo-empty",
            });
            return;
          }

          freshItems.forEach(({ text, checked, lineIndex, rawLine }) => {
            const rowEl = listEl.createDiv({ cls: "ldr-todo-item" });

            const checkbox = rowEl.createEl("input", {
              type: "checkbox",
            }) as HTMLInputElement;
            checkbox.checked = checked;
            checkbox.classList.add("ldr-todo-checkbox");

            // Label con HTML parseado (links + bold + italic)
            const label = rowEl.createDiv({
              cls: "ldr-todo-label" + (checked ? " ldr-todo-done" : ""),
            });
            label.innerHTML = this.parseMdInline(text);

            // Links internos de Obsidian [[nota]] y externos [text](url)
            label.querySelectorAll("a[data-href]").forEach((a) => {
              (a as HTMLElement).addEventListener("click", (e) => {
                e.preventDefault();
                const href = (a as HTMLElement).dataset.href ?? "";
                this.app.workspace.openLinkText(href, "", false);
              });
            });
            label.querySelectorAll("a[href]").forEach((a) => {
              const href = (a as HTMLAnchorElement).href;
              if (href && !href.startsWith("app://")) {
                (a as HTMLElement).addEventListener("click", (e) => {
                  e.preventDefault();
                  (window as any).open(href, "_blank");
                });
              }
            });

            checkbox.addEventListener("change", async () => {
              const current = await this.app.vault.read(todoFile as TFile);
              const updated = this.toggleTodoLine(
                current,
                lineIndex,
                checkbox.checked,
              );
              await this.app.vault.modify(todoFile as TFile, updated);
              label.classList.toggle("ldr-todo-done", checkbox.checked);
            });
          });
        });
      };

      renderSection(sectionKeys[this.activeTab]);
    };

    // ── Render modo EDICION ────────────────────────────────────────────
    const renderEditMode = (content: string) => {
      contentArea.empty();
      editBtn.classList.add("ldr-editing");
      editBtn.textContent = "guardar";

      const textarea = contentArea.createEl("textarea", {
        cls: "ldr-todo-editor",
      }) as HTMLTextAreaElement;
      textarea.value = content;
      setTimeout(() => textarea.focus(), 30);

      // Guardar al perder el foco o al hacer click en "guardar"
      const save = async () => {
        const newContent = textarea.value;
        await this.app.vault.modify(todoFile as TFile, newContent);
        isEditing = false;
        renderReadMode(newContent);
        editBtn.textContent = "editar md";
        editBtn.classList.remove("ldr-editing");
      };

      textarea.addEventListener("blur", () => {
        // Solo guardamos en blur si seguimos en modo edicion
        if (isEditing) save();
      });

      // Re-bind del boton para guardar
      editBtn.onclick = async () => {
        await save();
        isEditing = false;
      };
    };

    // ── Toggle edicion ─────────────────────────────────────────────────
    editBtn.addEventListener("click", async () => {
      const content = await this.app.vault.read(todoFile as TFile);
      if (!isEditing) {
        isEditing = true;
        renderEditMode(content);
      } else {
        isEditing = false;
        renderReadMode(content);
      }
    });

    // ── Inicio: modo lectura ───────────────────────────────────────────
    this.app.vault.read(todoFile as TFile).then((content) => {
      renderReadMode(content);
    });
  }

  // ── Parser de Markdown inline (links, bold, italic, wiki-links) ──────
  private parseMdInline(text: string): string {
    // Escapar HTML primero
    let html = text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    // Wiki-links internos [[Nota]] o [[Nota|alias]]
    html = html.replace(
      /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g,
      (_, path, alias) => {
        const label = alias ?? path;
        return `<a data-href="${path}" style="color:var(--interactive-accent);text-decoration:none;cursor:pointer;">${label}</a>`;
      },
    );

    // Links externos [texto](url)
    html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => {
      return `<a href="${url}" style="color:var(--interactive-accent);text-decoration:none;cursor:pointer;">${label}</a>`;
    });

    // Bold **texto** o __texto__
    html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    html = html.replace(/__([^_]+)__/g, "<strong>$1</strong>");

    // Italic *texto* o _texto_
    html = html.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    html = html.replace(/_([^_]+)_/g, "<em>$1</em>");

    // Code `inline`
    html = html.replace(
      /`([^`]+)`/g,
      '<code style="font-size:10px;opacity:0.8;">$1</code>',
    );

    return html;
  }

  private parseTodoSections(
    content: string,
  ): Record<
    string,
    { text: string; checked: boolean; lineIndex: number; rawLine: string }[]
  > {
    const lines = content.split("\n");
    const sections: Record<
      string,
      { text: string; checked: boolean; lineIndex: number; rawLine: string }[]
    > = {};
    let currentSection = "default";
    lines.forEach((line, i) => {
      if (line.startsWith("## ")) {
        currentSection = line.replace("## ", "").trim();
        sections[currentSection] = [];
      } else if (line.match(/^- \[[ x]\] /)) {
        const checked = line.startsWith("- [x] ");
        const text = line.replace(/^- \[[ x]\] /, "").trim();
        if (!sections[currentSection]) sections[currentSection] = [];
        sections[currentSection].push({
          text,
          checked,
          lineIndex: i,
          rawLine: line,
        });
      }
    });
    return sections;
  }

  private toggleTodoLine(
    content: string,
    lineIndex: number,
    checked: boolean,
  ): string {
    const lines = content.split("\n");
    if (lines[lineIndex]) {
      lines[lineIndex] = checked
        ? lines[lineIndex].replace("- [ ] ", "- [x] ")
        : lines[lineIndex].replace("- [x] ", "- [ ] ");
    }
    return lines.join("\n");
  }

  private async ensureTodoFile(s: LDRSettings): Promise<void> {
    const path = s.todoFile;
    if (this.app.vault.getAbstractFileByPath(path)) return;
    const parts = path.split("/");
    if (parts.length > 1) {
      const folder = parts.slice(0, -1).join("/");
      if (!this.app.vault.getAbstractFileByPath(folder))
        await this.app.vault.createFolder(folder);
    }
    await this.app.vault.create(
      path,
      s.todoTabNames.map((n) => `## ${n}\n- [ ] Tarea de ejemplo\n`).join("\n"),
    );
  }

  // ─────────────────────────────────────────
  //  TEXT ROW
  // ─────────────────────────────────────────
  private buildTextRow(root: HTMLElement, s: LDRSettings): void {
    root
      .createDiv({ cls: "ldr-text-row ldr-scroll-reveal" })
      .createDiv({ cls: "ldr-text-block" })
      .createEl("p", { text: s.bodyText, cls: "ldr-body-text" });
  }

  // ─────────────────────────────────────────
  //  TRIO ROW
  // ─────────────────────────────────────────
  private buildTrioRow(root: HTMLElement, s: LDRSettings): void {
    const row = root.createDiv({ cls: "ldr-trio-row ldr-anim-block" });

    const animClasses = [
      "ldr-anim-slide-left",
      "ldr-anim-slide-up",
      "ldr-anim-slide-right",
    ];
    const imageKeys = [
      "imageTrioLeft",
      "imageTrioCenter",
      "imageTrioRight",
    ] as const;

    // Garantizar que siempre haya 3 paneles aunque settings sea viejo
    const panels = [0, 1, 2].map(
      (i) =>
        s.trioPanels?.[i] ?? {
          label: ["excalidraw", "tracker", "canvas"][i],
          actionType: "command" as const,
          actionValue: [
            "obsidian-excalidraw-plugin:excalidraw-autocreate-newtab",
            "ldr-grid-tracker:open-habit-grid-view",
            "canvas:new-file",
          ][i],
        },
    );

    panels.forEach((panelCfg, i) => {
      const panel = row.createDiv({ cls: `ldr-panel-trio ${animClasses[i]}` });

      // Imagen de fondo configurable
      this.buildImagePanel(
        panel,
        (s as any)[imageKeys[i]] as string | null,
        "ldr-panel-inner",
        s.editMode,
        async (newPath) => {
          (s as any)[imageKeys[i]] = newPath;
          await this.plugin.saveSettings();
          this.render();
        },
      );

      // Overlay inferior con label
      const shortcut = panel.createDiv({ cls: "ldr-panel-shortcut" });
      shortcut.createEl("span", {
        text: panelCfg.label,
        cls: "ldr-panel-shortcut-label",
      });

      // Click en todo el panel (no solo el overlay) ejecuta la accion
      panel.addEventListener("click", (e) => {
        // En edit mode, el click lo gestiona buildImagePanel — no interferir
        if (s.editMode) return;
        e.stopPropagation();
        this._executeTrioAction(panelCfg.actionType, panelCfg.actionValue);
      });
    });
  }

  // ─────────────────────────────────────────
  //  TRIO ACTION DISPATCHER
  // ─────────────────────────────────────────
  private _executeTrioAction(type: string, value: string): void {
    if (!value.trim()) return;
    switch (type) {
      case "command":
        try {
          (this.app as any).commands.executeCommandById(value);
        } catch {
          // El plugin puede no estar instalado
          const { Notice } = require("obsidian");
          new Notice(`Comando no encontrado: ${value}`);
        }
        break;

      case "note":
        this.app.workspace.openLinkText(value, "", false);
        break;

      case "url":
        try {
          (window as any).open(value, "_blank");
        } catch {
          const { Notice } = require("obsidian");
          new Notice(`No se pudo abrir: ${value}`);
        }
        break;
    }
  }

  // ─────────────────────────────────────────────────────────────────────
  //  NOTE CARDS — titulo superpuesto + scroll infinito
  //
  //  DOM:
  //    .ldr-cards-section            (posicion relativa, altura fija)
  //      .ldr-cards-bg-title         (titulo HERO centrado, z-index bajo)
  //      .ldr-add-notes-fab          (boton esquina sup. der.)
  //      .ldr-fan-scene              (perspectiva 3D)
  //        .ldr-fan-track            (scroll horizontal)
  //          .ldr-note-card * N*3    (tarjetas triplicadas para loop)
  //
  //  Scroll infinito:
  //    Las tarjetas se generan 3 veces (A-B-C). El scroll empieza en el
  //    bloque B (el del medio). Cuando el usuario llega al final de B
  //    (inicio de C) o al inicio de B (fin de A) se hace un salto silencioso
  //    de exactamente setWidth px. El usuario nunca ve el salto porque
  //    los bloques A y C son identicos a B.
  // ─────────────────────────────────────────────────────────────────────
  private buildNoteCards(root: HTMLElement, s: LDRSettings): void {
    const section = root.createDiv({
      cls: "ldr-cards-section ldr-anim-block ldr-anim-fade",
    });

    // ── Titulo grande superpuesto ──────────────────────────────────────
    section.createEl("h2", {
      text: "BREVIS",
      cls: "ldr-cards-bg-title ldr-loop-anim",
    });

    // ── Sin notas ──────────────────────────────────────────────────────
    if (s.selectedNotes.length === 0) {
      if (s.editMode) {
        const btn = section.createEl("button", {
          text: "+ anadir nota",
          cls: "ldr-add-notes-fab",
        });
        btn.addEventListener("click", () => this.openNotePicker(s));
      }
      section
        .createDiv({ cls: "ldr-fan-scene" })
        .createDiv({ cls: "ldr-cards-placeholder" })
        .createEl("p", {
          text: "Notas seleccionadas apareceran aqui.",
          cls: "ldr-placeholder-text",
        });
      return;
    }

    // ── Boton añadir (edit mode) ───────────────────────────────────────
    if (s.editMode) {
      const fabRow = section.createDiv({ cls: "ldr-fab-row" });
      const addBtn = fabRow.createEl("button", {
        text: "+ añadir nota",
        cls: "ldr-add-notes-fab",
      });
      addBtn.addEventListener("click", () => this.openNotePicker(s));

      const manageBtn = fabRow.createEl("button", {
        text: "gestionar notas",
        cls: "ldr-add-notes-fab ldr-manage-notes-fab",
      });
      manageBtn.addEventListener("click", () => this.openManageNotesModal(s));
    }

    // ── Escena 3D ─────────────────────────────────────────────────────
    const scene = section.createDiv({ cls: "ldr-fan-scene" });
    const track = scene.createDiv({ cls: "ldr-fan-track" });

    // Construir N copias para loop infinito (3 copias: A, B, C)
    const COPIES = 3;
    for (let copy = 0; copy < COPIES; copy++) {
      s.selectedNotes.forEach((notePath) => {
        const file = this.app.vault.getAbstractFileByPath(notePath);
        if (!(file instanceof TFile)) return;

        const card = track.createDiv({ cls: "ldr-note-card" });

        const date = new Date(file.stat.mtime);
        card.createEl("p", {
          text: date.toLocaleDateString("es-GT", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          }),
          cls: "ldr-note-card-date",
        });
        card.createEl("p", { text: file.basename, cls: "ldr-note-card-title" });
        const previewEl = card.createEl("p", { cls: "ldr-note-card-preview" });

        this.app.vault.cachedRead(file).then((content: string) => {
          let t = content;
          t = t.replace(/^---[\s\S]*?---\n?/m, "");
          t = t.replace(/^#+\s+.*/gm, "");
          t = t.replace(/^- \[[ x]\] /gm, "");
          t = t.replace(/!\[.*?\]\(.*?\)/g, "");
          t = t.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
          t = t.replace(/[*_`~#>|]/g, "");
          t = t.replace(/\s+/g, " ");
          previewEl.setText(t.trim().slice(0, 180) || "—");
        });

        // Click abre la nota — en todas las copias
        card.addEventListener("click", () => {
          this.app.workspace.openLinkText(notePath, "", false);
        });
      });
    }

    // Iniciar efectos
    requestAnimationFrame(() =>
      this._initFanScroll(track, s.selectedNotes.length),
    );
  }

  // ─────────────────────────────────────────────────────────────────────
  //  FAN SCROLL — efectos 3D + loop infinito + hover expand central
  // ─────────────────────────────────────────────────────────────────────
  private _initFanScroll(track: HTMLElement, noteCount: number): void {
    const CARD_W = 220 + 12; // card width + gap
    const setWidth = noteCount * CARD_W;

    // ── Parámetros del efecto de abanico/rueda ─────────────────────────
    // Cuanto mas lejos del centro, mas inclinada y pequeña la tarjeta
    const SPREAD_FACTOR = 16; // px de distancia → 1° de rotacion
    const SCALE_CENTER = 1.0; // escala de la tarjeta central
    const SCALE_SIDE = 0.72; // escala minima en los extremos visibles
    const OPACITY_CENTER = 1.0;
    const OPACITY_SIDE = 0.15;
    const ARC_DEPTH = 180; // px de translateZ en el centro (profundidad de rueda)
    const ARC_LIFT = 60; // px de translateY en los extremos (bajan en el arco)

    // ── Parámetros del expand por hover ───────────────────────────────
    // La tarjeta central se expande 50% más (255px desde 170px)
    // Las tarjetas adyacentes se expanden menos, proporcional a su escala
    const BASE_H = 170;
    const EXPAND_CENTER = BASE_H * 1.5; // 255px — 50% más
    const EXPAND_SIDE_MAX = BASE_H * 1.25; // 212px — 25% más para las adyacentes
    const HOVER_DELAY_MS = 800;

    // ── Inicio: copia B (el set del medio) ────────────────────────────
    track.style.scrollBehavior = "auto";
    track.scrollLeft = setWidth;
    track.style.scrollBehavior = "";

    const hoverTimers = new WeakMap<HTMLElement, number>();

    // ── applyFx: calcula y aplica transforms a todas las tarjetas ─────
    const applyFx = () => {
      const trackRect = track.getBoundingClientRect();
      const centerX = trackRect.left + trackRect.width / 2;

      track.querySelectorAll<HTMLElement>(".ldr-note-card").forEach((card) => {
        if (card.classList.contains("ldr-card-expanded")) return; // no sobreescribir

        const rect = card.getBoundingClientRect();
        const cardCenterX = rect.left + rect.width / 2;
        const dist = cardCenterX - centerX; // px desde el centro
        const absDist = Math.abs(dist);

        // Normalizado 0 (centro) → 1 (lejos)
        const t = Math.min(1, absDist / 700);

        const rotY = dist / SPREAD_FACTOR;
        const scale = SCALE_CENTER - t * (SCALE_CENTER - SCALE_SIDE);
        const opacity = OPACITY_CENTER - t * (OPACITY_CENTER - OPACITY_SIDE);
        // Efecto de rueda: centro sobresale hacia adelante, lados se alejan y bajan
        const transZ = ARC_DEPTH * (1 - t); // centro adelante, lados atrás
        const transY = ARC_LIFT * t * t; // lados bajan cuadraticamente

        card.style.transform = [
          `rotateY(${rotY.toFixed(2)}deg)`,
          `translateZ(${transZ.toFixed(1)}px)`,
          `translateY(${transY.toFixed(1)}px)`,
          `scale(${scale.toFixed(3)})`,
        ].join(" ");
        card.style.opacity = opacity.toFixed(3);
        card.style.zIndex = String(Math.round(100 - t * 80));

        // ── Hover expand ───────────────────────────────────────────────
        // Registrar listeners solo una vez por tarjeta
        if (!card.dataset.hoverBound) {
          card.dataset.hoverBound = "1";

          card.addEventListener("mouseenter", () => {
            const r = card.getBoundingClientRect();
            const dx = Math.abs(r.left + r.width / 2 - centerX);
            const tNow = Math.min(1, dx / 700);
            // La altura maxima de expand es proporcional a la proximidad al centro
            const targetH = Math.round(
              EXPAND_CENTER - tNow * (EXPAND_CENTER - EXPAND_SIDE_MAX),
            );

            const timer = window.setTimeout(() => {
              card.classList.add("ldr-card-expanded");
              card.style.setProperty("--expand-h", `${targetH}px`);
              card.style.zIndex = "200";
            }, HOVER_DELAY_MS);
            hoverTimers.set(card, timer);
          });

          card.addEventListener("mouseleave", () => {
            const t2 = hoverTimers.get(card);
            if (t2 !== undefined) {
              window.clearTimeout(t2);
              hoverTimers.delete(card);
            }
            if (card.classList.contains("ldr-card-expanded")) {
              card.classList.remove("ldr-card-expanded");
              applyFx();
            }
          });
        }
      });
    };

    applyFx();

    // ── Scroll: horizontal — desktop (wheel) + mobile (touch) ─────────

    // Desktop: convertir scroll vertical en horizontal
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        track.scrollLeft += e.deltaY;
      }
    };
    track.addEventListener("wheel", onWheel, { passive: false });

    // Mobile: touch horizontal con inercia
    let touchStartX = 0;
    let touchStartScrollLeft = 0;
    let touchLastX = 0;
    let touchVelocity = 0;
    let touchTimestamp = 0;
    let inertiaRAF: number | null = null;

    const onTouchStart = (e: TouchEvent) => {
      if (inertiaRAF) {
        cancelAnimationFrame(inertiaRAF);
        inertiaRAF = null;
      }
      touchStartX = e.touches[0].clientX;
      touchLastX = touchStartX;
      touchStartScrollLeft = track.scrollLeft;
      touchVelocity = 0;
      touchTimestamp = Date.now();
    };

    const onTouchMove = (e: TouchEvent) => {
      const x = e.touches[0].clientX;
      const dx = touchStartX - x;

      // Calcular velocidad para inercia
      const now = Date.now();
      const dt = now - touchTimestamp;
      if (dt > 0) {
        touchVelocity = ((touchLastX - x) / dt) * 16; // px por frame a 60fps
      }
      touchLastX = x;
      touchTimestamp = now;

      track.scrollLeft = touchStartScrollLeft + dx;
      // Prevenir scroll vertical de la página solo si el movimiento es horizontal
      if (Math.abs(dx) > 8) e.preventDefault();
    };

    const onTouchEnd = () => {
      // Inercia: continúa el scroll con fricción después de soltar
      const friction = 0.92;
      const runInertia = () => {
        if (Math.abs(touchVelocity) < 0.5) return;
        track.scrollLeft += touchVelocity;
        touchVelocity *= friction;
        inertiaRAF = requestAnimationFrame(runInertia);
      };
      inertiaRAF = requestAnimationFrame(runInertia);
    };

    track.addEventListener("touchstart", onTouchStart, { passive: true });
    track.addEventListener("touchmove", onTouchMove, { passive: false });
    track.addEventListener("touchend", onTouchEnd, { passive: true });

    const onScroll = () => {
      if (this._scrollRAF) cancelAnimationFrame(this._scrollRAF);
      this._scrollRAF = requestAnimationFrame(() => {
        applyFx();
        // Loop infinito: salto silencioso al set equivalente
        const sl = track.scrollLeft;
        if (sl < setWidth * 0.3) {
          track.style.scrollBehavior = "auto";
          track.scrollLeft = sl + setWidth;
          track.style.scrollBehavior = "";
        } else if (sl > setWidth * 1.7) {
          track.style.scrollBehavior = "auto";
          track.scrollLeft = sl - setWidth;
          track.style.scrollBehavior = "";
        }
      });
    };

    track.addEventListener("scroll", onScroll, { passive: true });

    this._cardScrollCleanup = () => {
      track.removeEventListener("scroll", onScroll);
      track.removeEventListener("wheel", onWheel);
      track.removeEventListener("touchstart", onTouchStart);
      track.removeEventListener("touchmove", onTouchMove);
      track.removeEventListener("touchend", onTouchEnd);
      if (inertiaRAF) {
        cancelAnimationFrame(inertiaRAF);
        inertiaRAF = null;
      }
      if (this._scrollRAF) {
        cancelAnimationFrame(this._scrollRAF);
        this._scrollRAF = null;
      }
    };
  }

  private _cleanupCardScroll(): void {
    if (this._cardScrollCleanup) {
      this._cardScrollCleanup();
      this._cardScrollCleanup = null;
    }
  }

  // ─────────────────────────────────────────
  //  NOTE PICKER MODAL
  // ─────────────────────────────────────────
  // ─────────────────────────────────────────
  //  MANAGE NOTES MODAL
  // ─────────────────────────────────────────
  private openManageNotesModal(s: LDRSettings): void {
    const { Modal } = require("obsidian");
    const self = this;

    class ManageNotesModal extends Modal {
      constructor() {
        super(self.app);
      }
      onOpen() {
        const { contentEl } = this;
        contentEl.addClass("ldr-picker-modal");
        contentEl.createEl("h3", {
          text: "Gestionar notas",
          cls: "ldr-picker-title",
        });

        const renderList = () => {
          listEl.empty();
          if (s.selectedNotes.length === 0) {
            listEl.createEl("p", {
              text: "No hay notas seleccionadas.",
              cls: "ldr-picker-item-path",
            });
            return;
          }
          s.selectedNotes.forEach((path) => {
            const file = self.app.vault.getAbstractFileByPath(path);
            const row = listEl.createDiv({ cls: "ldr-manage-note-row" });

            const info = row.createDiv({ cls: "ldr-manage-note-info" });
            info.createEl("span", {
              text: file instanceof TFile ? file.basename : path,
              cls: "ldr-picker-item-name",
            });
            info.createEl("span", {
              text: path,
              cls: "ldr-picker-item-path",
            });

            const removeBtn = row.createEl("button", {
              text: "eliminar",
              cls: "ldr-manage-remove-btn",
            });
            removeBtn.addEventListener("click", async () => {
              s.selectedNotes = s.selectedNotes.filter((p) => p !== path);
              await self.plugin.saveSettings();
              renderList();
              self.render();
            });
          });
        };

        const listEl = contentEl.createDiv({ cls: "ldr-picker-list" });
        renderList();
      }
      onClose() {
        this.contentEl.empty();
      }
    }

    new ManageNotesModal().open();
  }

  private openNotePicker(s: LDRSettings): void {
    const { Modal } = require("obsidian");
    class NotePickerModal extends Modal {
      private onSelect: (path: string) => void;
      private existing: string[];
      constructor(
        app: any,
        existing: string[],
        onSelect: (path: string) => void,
      ) {
        super(app);
        this.existing = existing;
        this.onSelect = onSelect;
      }
      onOpen() {
        const { contentEl } = this;
        contentEl.addClass("ldr-picker-modal");
        contentEl.createEl("h3", {
          text: "Seleccionar nota",
          cls: "ldr-picker-title",
        });
        const input = contentEl.createEl("input", {
          type: "text",
          placeholder: "Buscar nota...",
          cls: "ldr-picker-input",
        }) as HTMLInputElement;
        const list = contentEl.createDiv({ cls: "ldr-picker-list" });
        const allFiles = this.app.vault.getMarkdownFiles() as TFile[];
        const renderList = (query: string) => {
          list.empty();
          allFiles
            .filter(
              (f: TFile) =>
                f.basename.toLowerCase().includes(query.toLowerCase()) &&
                !this.existing.includes(f.path),
            )
            .slice(0, 40)
            .forEach((f: TFile) => {
              const item = list.createDiv({ cls: "ldr-picker-item" });
              item.createEl("span", {
                text: f.basename,
                cls: "ldr-picker-item-name",
              });
              item.createEl("span", {
                text: f.path,
                cls: "ldr-picker-item-path",
              });
              item.addEventListener("click", () => {
                this.onSelect(f.path);
                this.close();
              });
            });
        };
        renderList("");
        input.addEventListener("input", () => renderList(input.value));
        setTimeout(() => input.focus(), 50);
      }
      onClose() {
        this.contentEl.empty();
      }
    }
    new NotePickerModal(this.app, s.selectedNotes, async (path: string) => {
      if (s.selectedNotes.length >= 20) {
        new Notice("Maximo 20 notas.");
        return;
      }
      s.selectedNotes.push(path);
      await this.plugin.saveSettings();
      this.render();
    }).open();
  }

  // ─────────────────────────────────────────
  //  IMAGE PANEL
  // ─────────────────────────────────────────
  private buildImagePanel(
    container: HTMLElement,
    imagePath: string | null,
    innerCls: string,
    editMode: boolean,
    onPick: (path: string) => Promise<void>,
  ): void {
    const inner = container.createDiv({ cls: innerCls });
    if (imagePath) {
      const file = this.app.vault.getAbstractFileByPath(imagePath);
      if (file) {
        const url = (this.app.vault as any).getResourcePath(file);
        inner.style.backgroundImage = `url("${url}")`;
        inner.style.backgroundSize = "cover";
        inner.style.backgroundPosition = "center";
      }
    } else {
      inner
        .createDiv({ cls: "ldr-panel-placeholder" })
        .createEl("span", { text: "imagen", cls: "ldr-panel-label" });
    }
    if (editMode) {
      inner.addClass("ldr-edit-mode-panel");
      inner.addEventListener("click", () => this.openImagePicker(onPick));
    }
  }

  // ─────────────────────────────────────────
  //  IMAGE PICKER MODAL
  // ─────────────────────────────────────────
  private openImagePicker(onPick: (path: string) => Promise<void>): void {
    const { Modal } = require("obsidian");
    const IMAGE_EXTS = ["png", "jpg", "jpeg", "gif", "webp", "svg", "avif"];
    class ImagePickerModal extends Modal {
      private onSelect: (path: string) => Promise<void>;
      constructor(app: any, onSelect: (path: string) => Promise<void>) {
        super(app);
        this.onSelect = onSelect;
      }
      onOpen() {
        const { contentEl } = this;
        contentEl.addClass("ldr-picker-modal");
        contentEl.createEl("h3", {
          text: "Seleccionar imagen",
          cls: "ldr-picker-title",
        });
        const input = contentEl.createEl("input", {
          type: "text",
          placeholder: "Buscar imagen...",
          cls: "ldr-picker-input",
        }) as HTMLInputElement;
        const list = contentEl.createDiv({
          cls: "ldr-picker-list ldr-image-picker-list",
        });
        const allImages = (this.app.vault.getFiles() as TFile[]).filter(
          (f: TFile) => IMAGE_EXTS.includes(f.extension.toLowerCase()),
        );
        const renderList = (query: string) => {
          list.empty();
          allImages
            .filter((f: TFile) =>
              f.basename.toLowerCase().includes(query.toLowerCase()),
            )
            .slice(0, 30)
            .forEach((f: TFile) => {
              const item = list.createDiv({
                cls: "ldr-picker-item ldr-image-picker-item",
              });
              const url = (this.app.vault as any).getResourcePath(f);
              const thumb = item.createEl("img", {
                cls: "ldr-picker-thumb",
              }) as HTMLImageElement;
              thumb.src = url;
              item.createEl("span", {
                text: f.basename,
                cls: "ldr-picker-item-name",
              });
              item.addEventListener("click", async () => {
                await this.onSelect(f.path);
                this.close();
              });
            });
        };
        renderList("");
        input.addEventListener("input", () => renderList(input.value));
        setTimeout(() => input.focus(), 50);
      }
      onClose() {
        this.contentEl.empty();
      }
    }
    new ImagePickerModal(this.app, onPick).open();
  }

  // ─────────────────────────────────────────
  //  SCROLL OBSERVER
  // ─────────────────────────────────────────
  // ─────────────────────────────────────────
  //  ANIMATION SYSTEM
  // ─────────────────────────────────────────
  private _cleanupAnimations(): void {
    if (this._animCleanup) {
      this._animCleanup();
      this._animCleanup = null;
    }
    if (this._visibilityHandler) {
      document.removeEventListener("visibilitychange", this._visibilityHandler);
      this._visibilityHandler = null;
    }
  }

  private initScrollObserver(root: HTMLElement): void {
    const cleanupFns: (() => void)[] = [];

    // ── Track ratio previo por elemento para detectar direccion ────────
    const prevRatios = new WeakMap<Element, number>();

    // ── IntersectionObserver bidireccional ─────────────────────────────
    // Observa tanto los bloques padre como los hijos con clases de slide
    const allAnimEls = new Set<Element>();

    // Bloques padre (fade, divider, cards)
    root.querySelectorAll(".ldr-anim-block").forEach((el) => {
      // Solo añadir el padre si tiene una clase de animacion propia
      if (
        el.classList.contains("ldr-anim-fade") ||
        el.classList.contains("ldr-anim-slide-left") ||
        el.classList.contains("ldr-anim-slide-right") ||
        el.classList.contains("ldr-anim-slide-up")
      ) {
        allAnimEls.add(el);
      }
      // Añadir hijos directos con clases de slide (mid-left, mid-right, panel-trio)
      el.querySelectorAll<HTMLElement>(
        ".ldr-anim-slide-left, .ldr-anim-slide-right, .ldr-anim-slide-up",
      ).forEach((child) => allAnimEls.add(child));
    });

    // Observer que actua sobre cada elemento individual
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const el = entry.target as HTMLElement;
          const prev = prevRatios.get(el) ?? 0;
          const curr = entry.intersectionRatio;
          const entering = curr > prev;
          prevRatios.set(el, curr);

          if (entering && curr > 0.01) {
            el.classList.remove("ldr-anim-exit");
            el.classList.add("ldr-anim-enter");

            el.querySelectorAll<HTMLElement>(".ldr-glitch-text").forEach(
              (g) => {
                this._runGlitch(g);
              },
            );
            if (el.classList.contains("ldr-glitch-text")) {
              this._runGlitch(el);
            }
          } else if (
            !entering &&
            curr < 0.01 &&
            el.classList.contains("ldr-anim-enter")
          ) {
            el.classList.remove("ldr-anim-enter");
            el.classList.add("ldr-anim-exit");
          }
        });
      },
      {
        // rootMargin: el bloque se activa cuando llega al 30% inferior de la pantalla
        // y se desactiva cuando sale completamente
        rootMargin: "-0% 0px -30% 0px",
        threshold: [0, 0.01, 0.5, 1.0],
      },
    );

    allAnimEls.forEach((el) => {
      prevRatios.set(el, 0);
      observer.observe(el);
    });
    cleanupFns.push(() => observer.disconnect());

    // ── Loop animations: pausa cuando la pestaña no es activa ──────────
    const loopEls = root.querySelectorAll<HTMLElement>(".ldr-loop-anim");

    const pauseLoops = () => {
      loopEls.forEach((el) => el.classList.add("ldr-anim-paused"));
    };
    const resumeLoops = () => {
      loopEls.forEach((el) => el.classList.remove("ldr-anim-paused"));
    };

    // Usar el workspace de Obsidian para detectar si esta tab es activa
    const checkActive = () => {
      const isActive = this.leaf === this.app.workspace.activeLeaf;
      isActive ? resumeLoops() : pauseLoops();
    };

    // Tambien escuchar visibilitychange del documento
    this._visibilityHandler = () => {
      document.hidden ? pauseLoops() : checkActive();
    };
    document.addEventListener("visibilitychange", this._visibilityHandler);

    const layoutEvent = this.app.workspace.on("active-leaf-change", () => {
      checkActive();
    });
    this.registerEvent(layoutEvent);

    // Iniciar en estado correcto
    checkActive();

    this._animCleanup = () => {
      cleanupFns.forEach((fn) => fn());
    };
  }

  // ─────────────────────────────────────────
  //  GLITCH TEXT EFFECT
  // ─────────────────────────────────────────
  private _runGlitch(el: HTMLElement): void {
    const original = el.dataset.text ?? el.textContent ?? "";
    // Caracteres ASCII glitch: solo símbolos de shell/terminal
    const glitchChars = "▓░█▄▀■□▪▫◆◇○●@#$%&*+=~^<>|\\/{};:!?";
    const DURATION = 900; // ms total del efecto
    const FRAME_MS = 40; // ms por frame
    const REVEAL_SPEED = 0.7; // proporcion de frames que revelan un caracter mas

    let frame = 0;
    const totalFrames = Math.round(DURATION / FRAME_MS);
    const charsToReveal = original.length;

    const interval = window.setInterval(() => {
      frame++;
      const revealed = Math.floor(
        (frame / totalFrames) * charsToReveal * REVEAL_SPEED,
      );
      let result = "";

      for (let i = 0; i < original.length; i++) {
        if (original[i] === " ") {
          result += " ";
        } else if (i < revealed) {
          result += original[i];
        } else {
          // Algunos caracteres mantienen el original para dar efecto partial
          result +=
            Math.random() > 0.4
              ? glitchChars[Math.floor(Math.random() * glitchChars.length)]
              : original[i];
        }
      }

      el.textContent = result;

      if (frame >= totalFrames) {
        window.clearInterval(interval);
        el.textContent = original;
      }
    }, FRAME_MS);
  }
}
