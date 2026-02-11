import { MarkdownPostProcessorContext } from "obsidian";
import type ScholarDictionaryPlugin from "./main";

export function registerDefinitionRenderer(plugin: ScholarDictionaryPlugin): void {
  plugin.registerMarkdownCodeBlockProcessor(
    "definition",
    (source: string, el: HTMLElement, ctx: MarkdownPostProcessorContext) => {
      const termName = source.trim();

      if (!termName) {
        el.createEl("div", {
          text: "No term specified",
          cls: "scholar-dict-card-error",
        });
        return;
      }

      const term = plugin.index.getByTerm(termName);

      if (!term) {
        el.createEl("div", {
          text: `Definition not found: ${termName}`,
          cls: "scholar-dict-card-error",
        });
        return;
      }

      const card = el.createDiv({ cls: "scholar-dict-card" });

      card.createEl("div", {
        text: term.term,
        cls: "scholar-dict-card-term",
      });

      for (let i = 0; i < term.definitions.length; i++) {
        const def = term.definitions[i];
        const defEl = card.createDiv({ cls: "scholar-dict-card-def" });

        const numbered = term.definitions.length > 1;
        const prefix = numbered ? `${i + 1}. ` : "";

        const blockquote = defEl.createEl("blockquote");
        blockquote.createEl("p", { text: prefix + def.definition });

        let attribution = `— ${def.source}`;
        if (def.page) attribution += `, p. ${def.page}`;
        defEl.createEl("div", {
          text: attribution,
          cls: "scholar-dict-card-source",
        });
      }

      const link = card.createEl("a", {
        text: "Open full definition",
        cls: "scholar-dict-card-link",
      });
      link.addEventListener("click", (e) => {
        e.preventDefault();
        void plugin.app.workspace.openLinkText(term.filePath, "");
      });
    }
  );
}
