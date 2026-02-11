import { App, Modal, Notice, Setting, TFile } from "obsidian";
import type ScholarDictionaryPlugin from "./main";
import { DefinitionEntry, DictionaryTerm } from "./types";
import { generateDefinitionNote } from "./note-template";
import { sanitizeFilename } from "./utils";

export interface ModalOptions {
  /** Pre-fill the term field */
  term?: string;
  /** Pre-fill source fields (for "add from same source") */
  source?: string;
  sourceNote?: string;
  page?: string;
  /** Edit an existing term — opens modal with all data pre-filled */
  editTerm?: DictionaryTerm;
}

interface DefInputGroup {
  definition: HTMLTextAreaElement;
  source: HTMLInputElement;
  sourceNote: HTMLInputElement;
  page: HTMLInputElement;
}

export class DefinitionModal extends Modal {
  private plugin: ScholarDictionaryPlugin;
  private options: ModalOptions;

  private termInput: HTMLInputElement;
  private aliasesInput: HTMLInputElement;
  private tagsInput: HTMLInputElement;

  // New definition fields (always shown)
  private newDefInput: HTMLTextAreaElement;
  private newSourceInput: HTMLInputElement;
  private newSourceNoteInput: HTMLInputElement;
  private newPageInput: HTMLInputElement;

  // Editable existing definition fields (edit mode only)
  private existingDefInputs: DefInputGroup[] = [];

  private isEditMode: boolean;

  constructor(app: App, plugin: ScholarDictionaryPlugin, options?: ModalOptions) {
    super(app);
    this.plugin = plugin;
    this.options = options || {};
    this.isEditMode = !!this.options.editTerm;
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.addClass("scholar-dict-modal");

    const title = this.isEditMode
      ? `Edit: ${this.options.editTerm!.term}`
      : "Add definition";
    contentEl.createEl("h2", { text: title });

    const form = contentEl.createDiv({ cls: "scholar-dict-form" });

    // Term
    new Setting(form).setName("Term").setClass("scholar-dict-setting").addText((text) => {
      this.termInput = text.inputEl;
      text.setPlaceholder("e.g. consideration");
      if (this.options.term) text.setValue(this.options.term);
      if (this.isEditMode) {
        text.setValue(this.options.editTerm!.term);
        text.setDisabled(true);
      }
      return text;
    });

    // Aliases
    new Setting(form)
      .setName("Aliases")
      .setDesc("Comma-separated alternate names")
      .setClass("scholar-dict-setting")
      .addText((text) => {
        this.aliasesInput = text.inputEl;
        text.setPlaceholder("e.g. considerations, political consideration");
        if (this.isEditMode) {
          text.setValue(this.options.editTerm!.aliases.join(", "));
        }
        return text;
      });

    // Tags
    new Setting(form)
      .setName("Tags")
      .setDesc("Comma-separated tags")
      .setClass("scholar-dict-setting")
      .addText((text) => {
        this.tagsInput = text.inputEl;
        text.setPlaceholder("e.g. behavior, political-science");
        if (this.isEditMode) {
          text.setValue(this.options.editTerm!.tags.join(", "));
        }
        return text;
      });

    // --- Existing definitions (editable, edit mode only) ---
    if (this.isEditMode) {
      const existing = this.options.editTerm!;
      if (existing.definitions.length > 0) {
        const section = form.createDiv({ cls: "scholar-dict-existing-defs" });
        section.createEl("h4", { text: "Existing definitions" });
        section.createEl("p", {
          text: "Edit fields below, or add a new definition at the bottom.",
          cls: "scholar-dict-existing-def-hint",
        });

        for (let i = 0; i < existing.definitions.length; i++) {
          const def = existing.definitions[i];
          const group = section.createDiv({ cls: "scholar-dict-def-group" });
          const label = existing.definitions.length > 1
            ? `Definition ${i + 1} — ${def.source}`
            : def.source;
          group.createEl("div", {
            text: label,
            cls: "scholar-dict-def-group-header",
          });

          const inputs: DefInputGroup = {} as DefInputGroup;

          new Setting(group).setName("Definition").setClass("scholar-dict-setting-compact").addTextArea((area) => {
            inputs.definition = area.inputEl;
            area.setValue(def.definition);
            area.inputEl.rows = 3;
            return area;
          });

          new Setting(group).setName("Source").setClass("scholar-dict-setting-compact").addText((text) => {
            inputs.source = text.inputEl;
            text.setValue(def.source);
            return text;
          });

          new Setting(group).setName("Source note").setClass("scholar-dict-setting-compact").addText((text) => {
            inputs.sourceNote = text.inputEl;
            text.setValue(def.sourceNote || "");
            return text;
          });

          new Setting(group).setName("Page").setClass("scholar-dict-setting-compact").addText((text) => {
            inputs.page = text.inputEl;
            text.setValue(def.page || "");
            return text;
          });

          this.existingDefInputs.push(inputs);
        }
      }
    }

    // --- New definition fields ---
    const newSection = form.createDiv({ cls: "scholar-dict-new-def-section" });
    if (this.isEditMode) {
      newSection.createEl("h4", { text: "Add new definition (optional)" });
    }

    new Setting(newSection).setName("Definition").setClass("scholar-dict-setting").addTextArea((area) => {
      this.newDefInput = area.inputEl;
      area.setPlaceholder("The definition text...");
      area.inputEl.rows = 4;
      return area;
    });

    new Setting(newSection)
      .setName("Source")
      .setDesc("Author (year) format")
      .setClass("scholar-dict-setting")
      .addText((text) => {
        this.newSourceInput = text.inputEl;
        text.setPlaceholder("e.g. Zaller (1992)");
        if (this.options.source) text.setValue(this.options.source);
        return text;
      });

    new Setting(newSection)
      .setName("Source note")
      .setDesc("Name of the literature note in your vault")
      .setClass("scholar-dict-setting")
      .addText((text) => {
        this.newSourceNoteInput = text.inputEl;
        text.setPlaceholder("e.g. The Nature and Origins of Mass Opinion");
        if (this.options.sourceNote) text.setValue(this.options.sourceNote);
        return text;
      });

    new Setting(newSection)
      .setName("Page")
      .setDesc("Page number or range")
      .setClass("scholar-dict-setting")
      .addText((text) => {
        this.newPageInput = text.inputEl;
        text.setPlaceholder("e.g. 40 or 40-42");
        if (this.options.page) text.setValue(this.options.page);
        return text;
      });

    // Buttons
    const buttonContainer = form.createDiv({ cls: "scholar-dict-buttons" });

    const saveBtn = buttonContainer.createEl("button", {
      text: "Save",
      cls: "mod-cta",
    });
    saveBtn.addEventListener("click", () => { void this.save(); });

    const cancelBtn = buttonContainer.createEl("button", { text: "Cancel" });
    cancelBtn.addEventListener("click", () => this.close());
  }

  private async save(): Promise<void> {
    const term = this.termInput.value.trim();

    if (!term) {
      new Notice("Term is required");
      return;
    }

    // Collect edited existing definitions
    const definitions: DefinitionEntry[] = [];
    for (const inputs of this.existingDefInputs) {
      const def = inputs.definition.value.trim();
      const source = inputs.source.value.trim();
      if (def && source) {
        definitions.push({
          definition: def,
          source,
          sourceNote: inputs.sourceNote.value.trim() || undefined,
          page: inputs.page.value.trim() || undefined,
        });
      }
    }

    // Collect new definition (if filled in)
    const newDef = this.newDefInput.value.trim();
    const newSource = this.newSourceInput.value.trim();
    if (newDef && newSource) {
      definitions.push({
        definition: newDef,
        source: newSource,
        sourceNote: this.newSourceNoteInput.value.trim() || undefined,
        page: this.newPageInput.value.trim() || undefined,
      });

      // Track last used source
      this.plugin.lastSource = {
        source: newSource,
        sourceNote: this.newSourceNoteInput.value.trim() || undefined,
      };
    } else if (!this.isEditMode) {
      // For new terms, definition and source are required
      if (!newDef) {
        new Notice("Definition is required");
        return;
      }
      if (!newSource) {
        new Notice("Source is required");
        return;
      }
    }

    if (definitions.length === 0) {
      new Notice("At least one definition is required");
      return;
    }

    const aliases = this.aliasesInput.value
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const tags = this.tagsInput.value
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const folder = this.plugin.settings.dictionaryFolder;
    const filename = sanitizeFilename(term);
    if (!filename) {
      new Notice("Term contains no valid characters for a filename");
      return;
    }
    const filePath = `${folder}/${filename}.md`;

    try {
      // Ensure dictionary folder exists
      const folderExists = this.app.vault.getAbstractFileByPath(folder);
      if (!folderExists) {
        await this.app.vault.createFolder(folder);
      }

      const content = generateDefinitionNote({
        term,
        definitions,
        aliases: aliases.length > 0 ? aliases : undefined,
        tags: tags.length > 0 ? tags : undefined,
      });

      const existingFile = this.app.vault.getAbstractFileByPath(filePath);
      if (existingFile instanceof TFile) {
        await this.app.vault.modify(existingFile, content);
        new Notice(`Updated "${term}"`);
      } else {
        await this.app.vault.create(filePath, content);
        new Notice(`Definition added: ${term}`);
      }
    } catch (e) {
      new Notice(`Error saving definition: ${e}`);
      return;
    }

    this.close();
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
