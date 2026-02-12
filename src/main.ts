import { Menu, Notice, Plugin, TFile, TAbstractFile, WorkspaceLeaf } from "obsidian";
import { ScholarDictionarySettings, DEFAULT_SETTINGS } from "./types";
import { DictionaryIndex } from "./dictionary-index";
import { DefinitionModal } from "./definition-modal";
import { DefinitionSuggest } from "./definition-suggest";
import { DictionarySearchModal } from "./dictionary-search-modal";
import { DictionaryView, VIEW_TYPE_DICTIONARY } from "./dictionary-view";
import { ScholarDictionarySettingTab } from "./settings";
import { registerDefinitionRenderer } from "./definition-renderer";

export default class ScholarDictionaryPlugin extends Plugin {
  settings: ScholarDictionarySettings;
  index: DictionaryIndex;
  lastSource: { source: string; sourceNote?: string } | null = null;

  async onload(): Promise<void> {
    await this.loadSettings();

    this.index = new DictionaryIndex(this.app, this.settings);

    // Build index once the vault layout is ready
    this.app.workspace.onLayoutReady(async () => {
      try {
        await this.ensureFolderExists();
      } catch (e) {
        console.error("Personal Dictionary: failed to create folder", e);
      }
      this.index.initialize();
      this.refreshDictionaryView();
    });

    // Keep index in sync with file changes
    this.registerEvent(
      this.app.metadataCache.on("changed", (file: TFile) => {
        this.index.onFileChanged(file);
        this.refreshDictionaryView();
      })
    );

    this.registerEvent(
      this.app.vault.on("create", (file: TAbstractFile) => {
        if (file instanceof TFile) {
          this.index.onFileCreated(file);
          this.refreshDictionaryView();
        }
      })
    );

    this.registerEvent(
      this.app.vault.on("delete", (file: TAbstractFile) => {
        if (file instanceof TFile) {
          this.index.onFileDeleted(file.path);
          this.refreshDictionaryView();
        }
      })
    );

    this.registerEvent(
      this.app.vault.on("rename", (file: TAbstractFile, oldPath: string) => {
        if (file instanceof TFile) {
          this.index.onFileRenamed(file, oldPath);
          this.refreshDictionaryView();
        }
      })
    );

    // Right-click menu on files
    this.registerEvent(
      this.app.workspace.on("file-menu", (menu: Menu, file: TAbstractFile) => {
        if (!(file instanceof TFile)) return;

        const cache = this.app.metadataCache.getFileCache(file);
        const fm = cache?.frontmatter;

        // Book notes: add "Add definition from this book"
        if (fm && String(fm.type || "").toLowerCase() === "book") {
          const bookSource = this.buildBookSource(fm, file.basename);
          if (bookSource) {
            menu.addItem((item) => {
              item
                .setTitle("Add definition from this book")
                .setIcon("book-a")
                .onClick(() => {
                  new DefinitionModal(this.app, this, bookSource).open();
                });
            });
          }
        }

        // Dictionary notes: add edit / same-source options
        if (!file.path.startsWith(this.settings.dictionaryFolder + "/")) return;

        const term = this.index.getByTerm(file.basename);
        if (!term) return;

        menu.addSeparator();

        menu.addItem((item) => {
          item
            .setTitle("Add definition to this term")
            .setIcon("plus")
            .onClick(() => {
              new DefinitionModal(this.app, this, { editTerm: term }).open();
            });
        });

        const firstSource = term.definitions[0];
        if (firstSource) {
          menu.addItem((item) => {
            item
              .setTitle(`New definition from ${firstSource.source}`)
              .setIcon("copy-plus")
              .onClick(() => {
                new DefinitionModal(this.app, this, {
                  source: firstSource.source,
                  sourceNote: firstSource.sourceNote,
                }).open();
              });
          });
        }
      })
    );

    // Register sidebar view
    this.registerView(
      VIEW_TYPE_DICTIONARY,
      (leaf: WorkspaceLeaf) => new DictionaryView(leaf, this)
    );

    // Register inline definition suggester
    this.registerEditorSuggest(new DefinitionSuggest(this));

    // Register code block renderer
    registerDefinitionRenderer(this);

    // Commands
    this.addCommand({
      id: "add-definition",
      name: "Add new definition",
      callback: () => new DefinitionModal(this.app, this).open(),
    });

    this.addCommand({
      id: "add-definition-same-source",
      name: "Add new definition (same source as last)",
      callback: () => {
        if (this.lastSource) {
          new DefinitionModal(this.app, this, {
            source: this.lastSource.source,
            sourceNote: this.lastSource.sourceNote,
          }).open();
        } else {
          new DefinitionModal(this.app, this).open();
        }
      },
    });

    this.addCommand({
      id: "search-dictionary",
      name: "Search dictionary",
      callback: () =>
        new DictionarySearchModal(this.app, this, "navigate").open(),
    });

    this.addCommand({
      id: "insert-definition-link",
      name: "Insert link to definition",
      editorCallback: (editor) => {
        new DictionarySearchModal(this.app, this, "link", editor).open();
      },
    });

    this.addCommand({
      id: "define-selection",
      name: "Add selected text as new definition term",
      editorCallback: (editor) => {
        const selectedText = editor.getSelection().trim();
        if (selectedText) {
          new DefinitionModal(this.app, this, { term: selectedText }).open();
        } else {
          new DefinitionModal(this.app, this).open();
        }
      },
    });

    this.addCommand({
      id: "add-definition-from-book",
      name: "Add definition from this book",
      editorCallback: (editor, ctx) => {
        const file = ctx.file;
        if (!file) return;
        const cache = this.app.metadataCache.getFileCache(file);
        const fm = cache?.frontmatter;
        if (!fm || String(fm.type || "").toLowerCase() !== "book") {
          new Notice("This note doesn't have type: book");
          return;
        }
        const bookSource = this.buildBookSource(fm, file.basename);
        if (!bookSource) {
          new Notice("Could not read author/year from this book note");
          return;
        }
        const selectedText = editor.getSelection().trim();
        if (selectedText) {
          bookSource.term = selectedText;
        }
        new DefinitionModal(this.app, this, bookSource).open();
      },
    });

    this.addCommand({
      id: "open-dictionary-panel",
      name: "Open dictionary panel",
      callback: () => this.activateDictionaryView(),
    });

    // Ribbon icon
    this.addRibbonIcon("book-a", "Personal dictionary", () => {
      void this.activateDictionaryView();
    });

    // Settings tab
    this.addSettingTab(new ScholarDictionarySettingTab(this.app, this));
  }

  onunload(): void {
    // Views are automatically cleaned up by Obsidian
  }

  async loadSettings(): Promise<void> {
    this.settings = Object.assign(
      {},
      DEFAULT_SETTINGS,
      await this.loadData()
    );
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  private buildBookSource(
    fm: Record<string, unknown>,
    basename: string
  ): { source: string; sourceNote: string; term?: string } | null {
    const rawAuthor = fm.Author ?? fm.author;
    const rawYear = fm.Year ?? fm.year;
    if (!rawAuthor) return null;
    const author = this.coerceToString(rawAuthor);
    const year = rawYear ? this.coerceToString(rawYear) : null;
    const source = year ? `${author} (${year})` : author;
    return { source, sourceNote: basename };
  }

  private coerceToString(value: unknown): string {
    if (typeof value === "string") return value;
    if (typeof value === "number") return String(value);
    if (Array.isArray(value)) return value.map((v: unknown) => this.coerceToString(v)).join(", ");
    return "";
  }

  private async ensureFolderExists(): Promise<void> {
    const folder = this.app.vault.getAbstractFileByPath(
      this.settings.dictionaryFolder
    );
    if (!folder) {
      await this.app.vault.createFolder(this.settings.dictionaryFolder);
    }
  }

  private async activateDictionaryView(): Promise<void> {
    const existing = this.app.workspace.getLeavesOfType(VIEW_TYPE_DICTIONARY);
    if (existing.length > 0) {
      void this.app.workspace.revealLeaf(existing[0]);
      return;
    }

    const leaf = this.app.workspace.getRightLeaf(false);
    if (leaf) {
      await leaf.setViewState({
        type: VIEW_TYPE_DICTIONARY,
        active: true,
      });
    }
  }

  private refreshDictionaryView(): void {
    const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE_DICTIONARY);
    for (const leaf of leaves) {
      const view = leaf.view;
      if (view instanceof DictionaryView) {
        view.refresh();
      }
    }
  }
}
