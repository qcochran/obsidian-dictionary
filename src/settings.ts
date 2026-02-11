import { App, PluginSettingTab, Setting } from "obsidian";
import type ScholarDictionaryPlugin from "./main";

export class ScholarDictionarySettingTab extends PluginSettingTab {
  plugin: ScholarDictionaryPlugin;

  constructor(app: App, plugin: ScholarDictionaryPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    new Setting(containerEl).setName("Personal dictionary").setHeading();

    new Setting(containerEl)
      .setName("Dictionary folder")
      .setDesc("Folder where definition notes are stored")
      .addText((text) =>
        text
          .setPlaceholder("Dictionary")
          .setValue(this.plugin.settings.dictionaryFolder)
          .onChange(async (value) => {
            this.plugin.settings.dictionaryFolder = value || "Dictionary";
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Trigger string")
      .setDesc(
        "Type this in the editor to trigger definition suggestions (e.g. ;; or :def:)"
      )
      .addText((text) =>
        text
          .setPlaceholder(";;")
          .setValue(this.plugin.settings.triggerString)
          .onChange(async (value) => {
            this.plugin.settings.triggerString = value || ";;";
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Insert as wiki-link")
      .setDesc("When selecting a definition, insert it as a [[wiki-link]]")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.insertAsLink)
          .onChange(async (value) => {
            this.plugin.settings.insertAsLink = value;
            await this.plugin.saveSettings();
          })
      );

    // --- Definition Cards how-to ---
    const card = containerEl.createDiv({ cls: "scholar-dict-settings-card" });
    new Setting(card).setName("Definition cards").setHeading();
    card.createEl("p", {
      text: "Embed a definition card in any note using a code block:",
    });
    const pre = card.createEl("pre");
    pre.createEl("code", {
      text: "```definition\nYourTerm\n```",
    });
    card.createEl("p", {
      text: "This renders as a styled card showing the term, definitions, and sources.",
      cls: "scholar-dict-settings-card-note",
    });

    // --- Support ---
    new Setting(containerEl).setName("Support").setHeading();
    new Setting(containerEl)
      .setName("If you find this plugin useful, consider supporting its development!")
      .addButton((btn) =>
        btn
          .setButtonText("GitHub sponsors")
          .setCta()
          .onClick(() => {
            window.open("https://github.com/sponsors/qcochran");
          })
      )
      .addButton((btn) =>
        btn
          .setButtonText("Ko-fi")
          .onClick(() => {
            window.open("https://ko-fi.com/quentinc");
          })
      );
  }
}
