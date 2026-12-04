// Moved to the core (plan 0001, step 4): toHtml / toMarkdown from '@/core'. This file only keeps
// the old call shape for useRowEditing.ts until nerd-ui switches it to '@/core'; then it goes.
import { toHtml, toMarkdown as coreToMarkdown, type MappingDocument } from "@/core";

export { toHtml };

export function toMarkdown(document: MappingDocument, useAbbrivations: boolean = false, rowComments: Record<number, string> = {}, globalComment: string = ''): string {
    return coreToMarkdown(document, { rowComments, rowColors: {}, globalComment }, useAbbrivations);
}
