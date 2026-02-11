import { App, Editor, FuzzySuggestModal, FuzzyMatch } from "obsidian";
import type ScholarDictionaryPlugin from "./main";
import { DictionaryTerm } from "./types";

export class DictionarySearchModal extends FuzzySuggestModal<DictionaryTerm> {
  private plugin: ScholarDictionaryPlugin;
  private mode: "navigate" | "link";
  private editor?: Editor;

  constructor(
    app: App,
    plugin: ScholarDictionaryPlugin,
    mode: "navigate" | "link" = "navigate",
    editor?: Editor
  ) {
    super(app);
    this.plugin = plugin;
    this.mode = mode;
    this.editor = editor;
    this.setPlaceholder("Search definitions...");
  }

  getItems(): DictionaryTerm[] {
    return this.plugin.index.getAllTerms();
  }

  getItemText(item: DictionaryTerm): string {
    return item.term;
  }

  renderSuggestion(match: FuzzyMatch<DictionaryTerm>, el: HTMLElement): void {
    const term = match.item;
    const container = el.createDiv({ cls: "scholar-dict-suggestion" });

    const header = container.createDiv({ cls: "scholar-dict-suggestion-header" });
    header.createEl("span", {
      text: term.term,
      cls: "scholar-dict-suggestion-term",
    });

    const sources = term.definitions.map((d) => d.source).join("; ");
    header.createEl("span", {
      text: sources,
      cls: "scholar-dict-suggestion-source",
    });

    const preview = term.definitions[0].definition;
    const truncated =
      preview.length > 100 ? preview.substring(0, 100) + "..." : preview;
    container.createEl("div", {
      text: truncated,
      cls: "scholar-dict-suggestion-preview",
    });

    if (term.definitions.length > 1) {
      container.createEl("div", {
        text: `+ ${term.definitions.length - 1} more definition${term.definitions.length > 2 ? "s" : ""}`,
        cls: "scholar-dict-suggestion-more",
      });
    }
  }

  onChooseItem(item: DictionaryTerm, evt: MouseEvent | KeyboardEvent): void {
    if (this.mode === "link" && this.editor) {
      this.editor.replaceSelection(`[[${item.term}]]`);
    } else {
      void this.app.workspace.openLinkText(item.filePath, "");
    }
  }
}
