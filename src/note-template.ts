import { DefinitionEntry } from "./types";

export interface NoteTemplateData {
  term: string;
  definitions: DefinitionEntry[];
  aliases?: string[];
  tags?: string[];
}

export function generateDefinitionNote(data: NoteTemplateData): string {
  let yaml = "---\n";
  yaml += "type: definition\n";
  yaml += `term: ${yamlString(data.term)}\n`;

  if (data.aliases && data.aliases.length > 0) {
    yaml += "aliases:\n";
    for (const alias of data.aliases) {
      yaml += `  - ${yamlString(alias)}\n`;
    }
  }

  if (data.tags && data.tags.length > 0) {
    yaml += "tags:\n";
    for (const tag of data.tags) {
      yaml += `  - ${yamlString(tag)}\n`;
    }
  }

  yaml += "definitions:\n";
  for (const def of data.definitions) {
    yaml += `  - definition: ${yamlString(def.definition)}\n`;
    yaml += `    source: ${yamlString(def.source)}\n`;
    if (def.sourceNote) {
      yaml += `    source_note: ${yamlString(def.sourceNote)}\n`;
    }
    if (def.page) {
      yaml += `    page: ${yamlString(def.page)}\n`;
    }
  }

  yaml += `date_added: ${new Date().toISOString().split("T")[0]}\n`;
  yaml += "---\n\n";

  let body = `## Definitions\n\n`;
  body += formatDefinitionsBody(data.definitions);
  body += "\n## Notes\n\n\n\n## Related Terms\n\n- \n";

  return yaml + body;
}

export function formatDefinitionsBody(definitions: DefinitionEntry[]): string {
  let body = "";
  const numbered = definitions.length > 1;

  for (let i = 0; i < definitions.length; i++) {
    const def = definitions[i];
    const prefix = numbered ? `**${i + 1}.** ` : "";
    // Wrap definition lines so they all stay inside the blockquote
    const defLines = def.definition.split("\n");
    body += `> ${prefix}${defLines[0]}\n`;
    for (let j = 1; j < defLines.length; j++) {
      body += `> ${defLines[j]}\n`;
    }
    body += ">\n";
    let attribution = `> — ${def.source}`;
    if (def.page) {
      attribution += `, p. ${def.page}`;
    }
    if (def.sourceNote) {
      attribution += ` · [[${def.sourceNote}]]`;
    }
    body += attribution + "\n\n";
  }

  return body;
}

function yamlString(str: string): string {
  // Always use double-quoted YAML strings — escape special characters inline.
  // Block scalars (|) break inside array items in Obsidian's YAML parser.
  const escaped = str
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\n/g, "\\n");
  return `"${escaped}"`;
}
