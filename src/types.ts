// ─────────────────────────────────────────────
//  LDR | Home Page — Types
// ─────────────────────────────────────────────

export type TrioActionType = "command" | "note" | "url";

export interface TrioPanelConfig {
  label: string;
  actionType: TrioActionType;
  actionValue: string;
}

export interface LDRSettings {
  vaultTitle: string;
  heroTitle: string;
  heroSubtitle: string;
  quoteText: string;
  quoteAuthor: string;
  bodyText: string;
  heroImage: string | null;
  imagePanelTop: string | null;
  imagePanelLeft: string | null;
  imageTrioLeft: string | null;
  imageTrioCenter: string | null;
  imageTrioRight: string | null;
  trioPanels: [TrioPanelConfig, TrioPanelConfig, TrioPanelConfig];
  todoFile: string;
  todoTabNames: string[];
  selectedNotes: string[];
  trackerPath: string;
  editMode: boolean;
}

export const DEFAULT_SETTINGS: LDRSettings = {
  vaultTitle: "LeoneDeRic",
  heroTitle: "ARS LONGA VITA BREVIS",
  heroSubtitle: "",
  quoteText:
    "Art endures where flesh fades. In every stroke, every note, every word, a work is carved that defies time.",
  quoteAuthor: "— Nothing",
  bodyText:
    "Texto de ejemplo. Edita este bloque desde el modo edición del dashboard.",
  heroImage: null,
  imagePanelTop: null,
  imagePanelLeft: null,
  imageTrioLeft: null,
  imageTrioCenter: null,
  imageTrioRight: null,
  trioPanels: [
    {
      label: "excalidraw",
      actionType: "command",
      actionValue: "obsidian-excalidraw-plugin:excalidraw-autocreate-newtab",
    },
    {
      label: "tracker",
      actionType: "command",
      actionValue: "ldr-grid-tracker:open-habit-grid-view",
    },
    { label: "canvas", actionType: "command", actionValue: "canvas:new-file" },
  ],
  todoFile: "_dashboard/todo.md",
  todoTabNames: ["Sección 1", "Sección 2", "Sección 3", "Sección 4"],
  selectedNotes: [],
  trackerPath: "",
  editMode: false,
};
