// ─────────────────────────────────────────────
//  LDR | Home Page — Settings Tab
// ─────────────────────────────────────────────

import { App, PluginSettingTab, Setting } from "obsidian";
import type LDRHomePagePlugin from "../main";
import type { TrioActionType } from "../types";

export class LDRSettingsTab extends PluginSettingTab {
  plugin: LDRHomePagePlugin;

  constructor(app: App, plugin: LDRHomePagePlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    containerEl.createEl("h2", { text: "LDR | Home Page" });

    // ── Identity ──────────────────────────────
    containerEl.createEl("h3", { text: "Identidad" });

    new Setting(containerEl)
      .setName("Título del vault")
      .setDesc("Nombre que aparece en la esquina superior del navbar.")
      .addText((text) =>
        text
          .setPlaceholder("LeoneDeRic")
          .setValue(this.plugin.settings.vaultTitle)
          .onChange(async (value) => {
            this.plugin.settings.vaultTitle = value;
            await this.plugin.saveSettings();
            this.plugin.refreshView();
          }),
      );

    // ── Content ───────────────────────────────
    containerEl.createEl("h3", { text: "Contenido" });

    new Setting(containerEl)
      .setName("Título principal")
      .setDesc("El gran titular del dashboard.")
      .addText((text) =>
        text
          .setPlaceholder("ARS LONGA VITA BREVIS")
          .setValue(this.plugin.settings.heroTitle)
          .onChange(async (value) => {
            this.plugin.settings.heroTitle = value;
            await this.plugin.saveSettings();
            this.plugin.refreshView();
          }),
      );

    new Setting(containerEl)
      .setName("Cita")
      .setDesc("Texto de la cita que aparece junto al símbolo.")
      .addTextArea((text) =>
        text
          .setValue(this.plugin.settings.quoteText)
          .onChange(async (value) => {
            this.plugin.settings.quoteText = value;
            await this.plugin.saveSettings();
            this.plugin.refreshView();
          }),
      );

    new Setting(containerEl).setName("Autor de la cita").addText((text) =>
      text
        .setPlaceholder("— Nothing")
        .setValue(this.plugin.settings.quoteAuthor)
        .onChange(async (value) => {
          this.plugin.settings.quoteAuthor = value;
          await this.plugin.saveSettings();
          this.plugin.refreshView();
        }),
    );

    // ── Trio Panels ───────────────────────────
    containerEl.createEl("h3", { text: "Paneles de acceso rápido (Bloque 3)" });
    containerEl.createEl("p", {
      text: "Configura la acción de cada uno de los 3 paneles del bloque central.",
      cls: "setting-item-description",
    });

    const panelNames = ["Panel izquierdo", "Panel central", "Panel derecho"];

    this.plugin.settings.trioPanels.forEach((panel, i) => {
      const details = containerEl.createEl("details", {
        cls: "ldr-settings-panel-group",
      });
      details.createEl("summary", {
        text: `${panelNames[i]} — "${panel.label}"`,
      });
      const inner = details.createDiv({ cls: "ldr-settings-panel-inner" });

      new Setting(inner)
        .setName("Etiqueta")
        .setDesc("Texto que aparece sobre la imagen al hacer hover.")
        .addText((text) =>
          text.setValue(panel.label).onChange(async (value) => {
            this.plugin.settings.trioPanels[i].label = value;
            await this.plugin.saveSettings();
            this.plugin.refreshView();
          }),
        );

      new Setting(inner)
        .setName("Tipo de acción")
        .setDesc("¿Qué hace el panel al ser clickeado?")
        .addDropdown((drop) =>
          drop
            .addOption("command", "Comando de plugin")
            .addOption("note", "Abrir nota o carpeta")
            .addOption("url", "Abrir URL externa")
            .setValue(panel.actionType)
            .onChange(async (value) => {
              this.plugin.settings.trioPanels[i].actionType =
                value as TrioActionType;
              await this.plugin.saveSettings();
              this.display();
            }),
        );

      const placeholders: Record<TrioActionType, string> = {
        command: "plugin-id:nombre-del-comando",
        note: "Mi carpeta/Nota.md",
        url: "https://...",
      };
      const descs: Record<TrioActionType, string> = {
        command:
          "ID del comando. Puedes encontrarlo en Configuración → Atajos de teclado.",
        note: "Ruta de la nota o carpeta dentro del vault.",
        url: "URL completa incluyendo https://",
      };

      new Setting(inner)
        .setName("Valor")
        .setDesc(descs[panel.actionType])
        .addText((text) =>
          text
            .setPlaceholder(placeholders[panel.actionType])
            .setValue(panel.actionValue)
            .onChange(async (value) => {
              this.plugin.settings.trioPanels[i].actionValue = value;
              await this.plugin.saveSettings();
            }),
        );

      if (panel.actionType === "command") {
        const helper = inner.createDiv({ cls: "ldr-settings-cmd-helper" });
        helper.createEl("p", {
          text: "Comandos instalados detectados:",
          cls: "setting-item-description",
        });
        const allCmds: Record<string, { name: string }> =
          (this.app as any).commands?.commands ?? {};
        const pluginCmds = Object.entries(allCmds)
          .filter(([id]) => id.includes(":"))
          .sort(([a], [b]) => a.localeCompare(b));

        if (pluginCmds.length === 0) {
          helper.createEl("p", {
            text: "No se encontraron comandos.",
            cls: "setting-item-description",
          });
        } else {
          const select = helper.createEl("select", {
            cls: "ldr-settings-cmd-select",
          });
          select.createEl("option", {
            text: "— seleccionar para copiar ID —",
            value: "",
          });
          pluginCmds.forEach(([id, cmd]) => {
            select.createEl("option", {
              text: `${cmd.name}  (${id})`,
              value: id,
            });
          });
          select.addEventListener("change", async () => {
            if (!select.value) return;
            this.plugin.settings.trioPanels[i].actionValue = select.value;
            await this.plugin.saveSettings();
            this.display();
          });
        }
      }
    });

    // ── Todo ──────────────────────────────────
    containerEl.createEl("h3", { text: "Todo List" });

    new Setting(containerEl)
      .setName("Archivo de tareas")
      .setDesc(
        "Ruta dentro del vault donde se guardan las tareas. Se crea automáticamente si no existe.",
      )
      .addText((text) =>
        text
          .setPlaceholder("_dashboard/todo.md")
          .setValue(this.plugin.settings.todoFile)
          .onChange(async (value) => {
            this.plugin.settings.todoFile = value;
            await this.plugin.saveSettings();
          }),
      );

    // ── Navigation ────────────────────────────
    containerEl.createEl("h3", { text: "Navegación" });

    new Setting(containerEl)
      .setName("Destino de Tracker")
      .setDesc("Ruta de nota o carpeta a la que redirige el botón Tracker.")
      .addText((text) =>
        text
          .setPlaceholder("Mi carpeta/Tracker.md")
          .setValue(this.plugin.settings.trackerPath)
          .onChange(async (value) => {
            this.plugin.settings.trackerPath = value;
            await this.plugin.saveSettings();
          }),
      );
  }
}
