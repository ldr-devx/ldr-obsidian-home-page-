// ─────────────────────────────────────────────
//  LDR | Home Page — main.ts
// ─────────────────────────────────────────────

import { Plugin, WorkspaceLeaf } from "obsidian";
import { DashboardView, VIEW_TYPE_LDR_DASHBOARD } from "./DashboardView";
import { LDRSettingsTab } from "./settings/SettingsTab";
import { DEFAULT_SETTINGS, LDRSettings } from "./types";

export default class LDRHomePagePlugin extends Plugin {
  settings: LDRSettings;

  async onload() {
    console.log("LDR | Home Page — loading");

    // 1. Load settings
    await this.loadSettings();

    // 2. Register the view
    this.registerView(
      VIEW_TYPE_LDR_DASHBOARD,
      (leaf) => new DashboardView(leaf, this),
    );

    // 3. Ribbon icon
    this.addRibbonIcon("home", "LDR | Home Page", () => {
      this.activateView();
    });

    // 4. Settings tab
    this.addSettingTab(new LDRSettingsTab(this.app, this));

    // 5. Open on startup — cerrar todo lo demás, dejar solo el dashboard
    this.app.workspace.onLayoutReady(() => {
      this.activateViewExclusive();
    });

    // 6. Re-open when all leaves are closed
    this.registerEvent(
      this.app.workspace.on("layout-change", () => {
        this.handleLayoutChange();
      }),
    );
  }

  onunload() {
    console.log("LDR | Home Page — unloading");
  }

  // ── Settings ──────────────────────────────
  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }

  // ── View management ───────────────────────

  // Abre el dashboard y cierra todas las demás pestañas (solo en startup)
  async activateViewExclusive() {
    const { workspace } = this.app;

    // Recoger todas las hojas raíz que NO son el dashboard
    const toClose: WorkspaceLeaf[] = [];
    workspace.iterateRootLeaves((leaf) => {
      if (leaf.view.getViewType() !== VIEW_TYPE_LDR_DASHBOARD) {
        toClose.push(leaf);
      }
    });

    // Cerrarlas — detachLeaf es seguro incluso si la hoja ya estaba vacía
    for (const leaf of toClose) {
      leaf.detach();
    }

    // Ahora abrir (o revelar) el dashboard
    await this.activateView();
  }

  async activateView() {
    const { workspace } = this.app;

    const existing = workspace.getLeavesOfType(VIEW_TYPE_LDR_DASHBOARD);
    if (existing.length > 0) {
      workspace.revealLeaf(existing[0]);
      return;
    }

    const leaf = workspace.getLeaf(false);
    await leaf.setViewState({
      type: VIEW_TYPE_LDR_DASHBOARD,
      active: true,
    });
    workspace.revealLeaf(leaf);
  }

  private handleLayoutChange() {
    const { workspace } = this.app;

    const mainLeaves: WorkspaceLeaf[] = [];
    workspace.iterateRootLeaves((leaf) => {
      mainLeaves.push(leaf);
    });

    const hasContent = mainLeaves.some(
      (leaf) =>
        leaf.view.getViewType() !== "empty" &&
        leaf.view.getViewType() !== VIEW_TYPE_LDR_DASHBOARD,
    );

    const dashboardOpen =
      workspace.getLeavesOfType(VIEW_TYPE_LDR_DASHBOARD).length > 0;

    if (!hasContent && !dashboardOpen) {
      setTimeout(() => this.activateView(), 50);
    }
  }

  refreshView() {
    const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_LDR_DASHBOARD);
    for (const leaf of leaves) {
      if (leaf.view instanceof DashboardView) {
        (leaf.view as DashboardView).refresh();
      }
    }
  }
}
