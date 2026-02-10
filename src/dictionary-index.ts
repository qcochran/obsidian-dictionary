import { App, TFile, TFolder, CachedMetadata } from "obsidian";
import { DictionaryTerm, DefinitionEntry, ScholarDictionarySettings } from "./types";
import { fuzzyScore } from "./utils";

export class DictionaryIndex {
  private app: App;
  private settings: ScholarDictionarySettings;
  private terms: Map<string, DictionaryTerm> = new Map();

  constructor(app: App, settings: ScholarDictionarySettings) {
    this.app = app;
    this.settings = settings;
  }

  async initialize(): Promise<void> {
    this.terms.clear();
    const folder = this.app.vault.getAbstractFileByPath(
      this.settings.dictionaryFolder
    );
    if (!(folder instanceof TFolder)) return;

    for (const child of folder.children) {
      if (child instanceof TFile && child.extension === "md") {
        this.indexFile(child);
      }
    }
  }

  private indexFile(file: TFile): void {
    const cache = this.app.metadataCache.getFileCache(file);
    if (!cache?.frontmatter) return;
    const fm = cache.frontmatter;

    if (String(fm.type || "").toLowerCase() !== "definition") return;

    const term = fm.term as string;
    if (!term) return;

    const definitions: DefinitionEntry[] = [];
    const rawDefs = fm.definitions;

    if (Array.isArray(rawDefs)) {
      for (const d of rawDefs) {
        if (d && typeof d === "object" && d.definition) {
          definitions.push({
            definition: String(d.definition),
            source: String(d.source || "Unknown"),
            sourceNote: d.source_note ? String(d.source_note) : undefined,
            page: d.page ? String(d.page) : undefined,
          });
        }
      }
    }

    if (definitions.length === 0) return;

    const entry: DictionaryTerm = {
      term,
      definitions,
      aliases: Array.isArray(fm.aliases)
        ? fm.aliases.map(String)
        : [],
      tags: Array.isArray(fm.tags) ? fm.tags.map(String) : [],
      dateAdded: fm.date_added ? String(fm.date_added) : "",
      filePath: file.path,
    };

    this.terms.set(term.toLowerCase(), entry);
  }

  onFileChanged(file: TFile): void {
    if (!file.path.startsWith(this.settings.dictionaryFolder + "/")) return;
    this.removeByPath(file.path);
    this.indexFile(file);
  }

  onFileCreated(file: TFile): void {
    if (!file.path.startsWith(this.settings.dictionaryFolder + "/")) return;
    this.indexFile(file);
  }

  onFileDeleted(filePath: string): void {
    this.removeByPath(filePath);
  }

  onFileRenamed(file: TFile, oldPath: string): void {
    this.removeByPath(oldPath);
    if (file.path.startsWith(this.settings.dictionaryFolder + "/")) {
      this.indexFile(file);
    }
  }

  private removeByPath(filePath: string): void {
    for (const [key, entry] of this.terms) {
      if (entry.filePath === filePath) {
        this.terms.delete(key);
        break;
      }
    }
  }

  getByTerm(term: string): DictionaryTerm | undefined {
    return this.terms.get(term.toLowerCase());
  }

  getAllTerms(): DictionaryTerm[] {
    return Array.from(this.terms.values()).sort((a, b) =>
      a.term.localeCompare(b.term)
    );
  }

  getAllSources(): string[] {
    const sources = new Set<string>();
    for (const entry of this.terms.values()) {
      for (const def of entry.definitions) {
        sources.add(def.source);
      }
    }
    return Array.from(sources).sort();
  }

  search(query: string): DictionaryTerm[] {
    if (!query) return this.getAllTerms();

    const scored: { term: DictionaryTerm; score: number }[] = [];

    for (const entry of this.terms.values()) {
      let bestScore = fuzzyScore(query, entry.term);

      for (const alias of entry.aliases) {
        const aliasScore = fuzzyScore(query, alias);
        if (aliasScore > bestScore) bestScore = aliasScore;
      }

      for (const def of entry.definitions) {
        if (def.definition.toLowerCase().includes(query.toLowerCase())) {
          bestScore = Math.max(bestScore, 50);
        }
      }

      if (bestScore > 0) {
        scored.push({ term: entry, score: bestScore });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.map((s) => s.term);
  }

  termExists(term: string): boolean {
    return this.terms.has(term.toLowerCase());
  }

  getSize(): number {
    return this.terms.size;
  }
}
