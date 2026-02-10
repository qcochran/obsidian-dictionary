import {
  Editor,
  EditorPosition,
  EditorSuggest,
  EditorSuggestContext,
  EditorSuggestTriggerInfo,
  TFile,
} from "obsidian";
import type ScholarDictionaryPlugin from "./main";
import { DictionaryTerm } from "./types";

export class DefinitionSuggest extends EditorSuggest<DictionaryTerm> {
  private plugin: ScholarDictionaryPlugin;

  constructor(plugin: ScholarDictionaryPlugin) {
    super(plugin.app);
    this.plugin = plugin;
  }

  onTrigger(
    cursor: EditorPosition,
    editor: Editor,
    _file: TFile | null
  ): EditorSuggestTriggerInfo | null {
    const line = editor.getLine(cursor.line);
    const textBeforeCursor = line.substring(0, cursor.ch);
    const trigger = this.plugin.settings.triggerString;

    const triggerIndex = textBeforeCursor.lastIndexOf(trigger);
    if (triggerIndex === -1) return null;

    const query = textBeforeCursor.substring(triggerIndex + trigger.length);

    // Don't trigger if the query is unreasonably long
    if (query.length > 60) return null;

    // Don't trigger if there's another trigger string between triggerIndex and cursor
    // (avoid nested triggers)
    const afterTrigger = textBeforeCursor.substring(
      triggerIndex + trigger.length
    );
    if (afterTrigger.includes(trigger)) return null;

    return {
      start: { line: cursor.line, ch: triggerIndex },
      end: cursor,
      query,
    };
  }

  getSuggestions(context: EditorSuggestContext): DictionaryTerm[] {
    return this.plugin.index.search(context.query).slice(0, 10);
  }

  renderSuggestion(item: DictionaryTerm, el: HTMLElement): void {
    const container = el.createDiv({ cls: "scholar-dict-suggestion" });

    const header = container.createDiv({ cls: "scholar-dict-suggestion-header" });
    header.createEl("span", {
      text: item.term,
      cls: "scholar-dict-suggestion-term",
    });

    const sources = item.definitions.map((d) => d.source).join("; ");
    header.createEl("span", {
      text: sources,
      cls: "scholar-dict-suggestion-source",
    });

    const preview = item.definitions[0].definition;
    const truncated =
      preview.length > 80 ? preview.substring(0, 80) + "..." : preview;
    container.createEl("div", {
      text: truncated,
      cls: "scholar-dict-suggestion-preview",
    });
  }

  selectSuggestion(
    item: DictionaryTerm,
    _evt: MouseEvent | KeyboardEvent
  ): void {
    if (!this.context) return;

    const editor = this.context.editor;
    const replacement = this.plugin.settings.insertAsLink
      ? `[[${item.term}]]`
      : item.term;

    editor.replaceRange(replacement, this.context.start, this.context.end);
  }
}
