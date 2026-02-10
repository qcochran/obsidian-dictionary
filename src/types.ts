export interface DefinitionEntry {
  definition: string;
  source: string;
  sourceNote?: string;
  page?: string;
}

export interface DictionaryTerm {
  term: string;
  definitions: DefinitionEntry[];
  aliases: string[];
  tags: string[];
  dateAdded: string;
  filePath: string;
}

export interface ScholarDictionarySettings {
  dictionaryFolder: string;
  triggerString: string;
  insertAsLink: boolean;
}

export const DEFAULT_SETTINGS: ScholarDictionarySettings = {
  dictionaryFolder: "Dictionary",
  triggerString: ";;",
  insertAsLink: true,
};
