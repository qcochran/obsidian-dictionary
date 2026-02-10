import { ItemView, WorkspaceLeaf } from "obsidian";
import type ScholarDictionaryPlugin from "./main";
import { DefinitionModal } from "./definition-modal";
import { DictionaryTerm } from "./types";

export const VIEW_TYPE_DICTIONARY = "scholar-dictionary-view";

export class DictionaryView extends ItemView {
  private plugin: ScholarDictionaryPlugin;
  private searchInput: HTMLInputElement;
  private sourceFilter: HTMLSelectElement;
  private listContainer: HTMLElement;
  private countEl: HTMLElement;

  constructor(leaf: WorkspaceLeaf, plugin: ScholarDictionaryPlugin) {
    super(leaf);
    this.plugin = plugin;
  }

  getViewType(): string {
    return VIEW_TYPE_DICTIONARY;
  }

  getDisplayText(): string {
    return "Personal Dictionary";
  }

  getIcon(): string {
    return "book-a";
  }

  async onOpen(): Promise<void> {
    const container = this.contentEl;
    container.empty();
    container.addClass("scholar-dict-view");

    // Header
    const header = container.createDiv({ cls: "scholar-dict-view-header" });

    // Search
    this.searchInput = header.createEl("input", {
      type: "text",
      placeholder: "Search definitions...",
      cls: "scholar-dict-view-search",
    });
    this.searchInput.addEventListener("input", () => this.refresh());

    // Source filter
    this.sourceFilter = header.createEl("select", {
      cls: "scholar-dict-view-source-filter",
    });
    this.sourceFilter.addEventListener("change", () => this.refresh());

    // Actions row
    const actions = header.createDiv({ cls: "scholar-dict-view-actions" });

    this.countEl = actions.createEl("span", {
      cls: "scholar-dict-view-count",
    });

    const addBtn = actions.createEl("button", {
      text: "+ Add",
      cls: "scholar-dict-view-add-btn",
    });
    addBtn.addEventListener("click", () => {
      new DefinitionModal(this.app, this.plugin).open();
    });

    // List
    this.listContainer = container.createDiv({ cls: "scholar-dict-view-list" });

    this.refresh();
  }

  refresh(): void {
    this.refreshSourceFilter();
    this.listContainer.empty();

    const query = this.searchInput?.value || "";
    const sourceFilterValue = this.sourceFilter?.value || "";

    let terms = query
      ? this.plugin.index.search(query)
      : this.plugin.index.getAllTerms();

    if (sourceFilterValue) {
      terms = terms.filter((t) =>
        t.definitions.some((d) => d.source === sourceFilterValue)
      );
    }

    this.countEl.setText(`${terms.length} term${terms.length !== 1 ? "s" : ""}`);

    for (const term of terms) {
      this.renderTermItem(term);
    }
  }

  private refreshSourceFilter(): void {
    const currentValue = this.sourceFilter?.value || "";
    const sources = this.plugin.index.getAllSources();

    this.sourceFilter.empty();
    this.sourceFilter.createEl("option", { text: "All sources", value: "" });
    for (const source of sources) {
      const opt = this.sourceFilter.createEl("option", {
        text: source,
        value: source,
      });
      if (source === currentValue) opt.selected = true;
    }
  }

  private renderTermItem(term: DictionaryTerm): void {
    const item = this.listContainer.createDiv({ cls: "scholar-dict-view-item" });

    const header = item.createDiv({ cls: "scholar-dict-view-item-header" });
    header.createEl("div", {
      text: term.term,
      cls: "scholar-dict-view-item-term",
    });

    const actions = header.createDiv({ cls: "scholar-dict-view-item-actions" });

    // Edit button (add definition to this term)
    const editBtn = actions.createEl("button", {
      cls: "scholar-dict-view-item-btn",
      attr: { "aria-label": "Add definition to this term" },
    });
    editBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>`;
    editBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      new DefinitionModal(this.app, this.plugin, { editTerm: term }).open();
    });

    // Same source button
    const firstSource = term.definitions[0];
    if (firstSource) {
      const sameSourceBtn = actions.createEl("button", {
        cls: "scholar-dict-view-item-btn",
        attr: { "aria-label": `New definition from ${firstSource.source}` },
      });
      sameSourceBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>`;
      sameSourceBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        new DefinitionModal(this.app, this.plugin, {
          source: firstSource.source,
          sourceNote: firstSource.sourceNote,
        }).open();
      });
    }

    for (const def of term.definitions) {
      const defEl = item.createDiv({ cls: "scholar-dict-view-item-def" });
      const preview =
        def.definition.length > 120
          ? def.definition.substring(0, 120) + "..."
          : def.definition;
      defEl.createEl("div", {
        text: preview,
        cls: "scholar-dict-view-item-text",
      });
      let sourceText = def.source;
      if (def.page) sourceText += `, p. ${def.page}`;
      defEl.createEl("div", {
        text: sourceText,
        cls: "scholar-dict-view-item-source",
      });
    }

    if (term.tags.length > 0) {
      const tagsEl = item.createDiv({ cls: "scholar-dict-view-item-tags" });
      for (const tag of term.tags) {
        tagsEl.createEl("span", {
          text: tag,
          cls: "scholar-dict-view-item-tag",
        });
      }
    }

    item.addEventListener("click", () => {
      this.app.workspace.openLinkText(term.filePath, "");
    });
  }

  async onClose(): Promise<void> {
    this.contentEl.empty();
  }
}
