import { MappingDocument } from "@/core";

export function toHtml(document: MappingDocument, useBsStyles: boolean = false): string {
    let output = `<table ${useBsStyles ? "class='table table-dark'" : ''}><tbody>`;
    output += `<tr><td>Header Text: </td><td>${document.header.headerText}</td></tr>`;
    output += `<tr><td>Major Version: </td><td>${document.header.majorVersion}</td></tr>`;
    output += `<tr><td>Minor Version: </td><td>${document.header.minorVersion}</td></tr>`;
    output += `<tr><td>FileName: </td><td>${document.header.fileName}</td></tr>`;
    output += `<tr>`;
    output += `<table ${useBsStyles ? "class='table table-dark'" : ''}>`;
    output += `<thead ${useBsStyles ? "class='thead-dark'" : ''}><tr><th>Index </th><th>Source Type </th><th>Source Function </th><th>Source Extra </th><th>Destination Type </th><th>Destination Function </th><th>Destination Extra </th></tr></thead>`;
    output += `<tbody>`;
    document.rows.forEach(row => {
        output += `<tr>`;
        output += `<td>${row.index}</td>`;
        output += `<td title="${row.source.type.abbr}">${row.source.type.description}</td>`;
        output += `<td title="${row.source.function.abbr}>${row.source.function.description}</td>`;
        output += `<td title="${row.source.extra.abbr}">${row.source.extra.description}</td>`;
        output += `<td title="${row.destination.type.abbr}">${row.destination.type.description}</td>`;
        output += `<td title="${row.destination.function.abbr}">${row.destination.function.description}</td>`;
        output += `<td title="${row.destination.extra.abbr}">${row.destination.extra.description}</td>`;
        output += `</tr>`;
    });
    output += `</tbody></table></tr><table ${useBsStyles ? "class='table table-dark'" : ''}>`;
    document.variables.forEach(variable => {
        output += `<tr><td>${variable.name}: </td><td>${variable.value}</td></tr>`;
    });
    output += "</tbody></table>";
    return output;
}

export function toMarkdown(document: MappingDocument, useAbbrivations: boolean = false, rowComments: Record<number, string> = {}): string {
    let output = `# NerdSeq Mapping File\n\n`;
    output += `## Header\n\n`;
    output += `| Property | Value |\n`;
    output += `| --- | --- |\n`;
    output += `| Header Text | ${document.header.headerText} |\n`;
    output += `| Major Version | ${document.header.majorVersion} |\n`;
    output += `| Minor Version | ${document.header.minorVersion} |\n`;
    output += `| FileName | ${document.header.fileName} |\n\n`;
    if (document.globalComment?.trim()) {
        output += `## Description\n\n${document.globalComment.trim()}\n\n`;
    }
    output += `## Rows\n\n`;
    output += `| Index | Source Type | Source Function | Source Extra | Destination Type | Destination Function | Destination Extra | Row Comment |\n`;
    output += `| --- | --- | --- | --- | --- | --- | --- | --- |\n`;
    document.rows.forEach(row => {
        const comment = rowComments[row.index]?.trim() || '----';
        if (useAbbrivations) {
            output += `| ${row.index.toString(16).toUpperCase().padStart(2, '0')} | ${row.source.type.abbr} | ${row.source.function.abbr} | ${row.source.extra.abbr} | ${row.destination.type.abbr} | ${row.destination.function.abbr} | ${row.destination.extra.abbr} | ${comment} |\n`;
            return;
        }
        output += `| ${row.index} | ${row.source.type.description} | ${row.source.function.description} | ${row.source.extra.description} | ${row.destination.type.description} | ${row.destination.function.description} | ${row.destination.extra.description} | ${comment} |\n`;
    });
    output += `\n## Variables\n\n`;
    output += `| Name | Value |\n`;
    output += `| --- | --- |\n`;
    document.variables.forEach(variable => {
        output += `| ${variable.name} | ${variable.value} |\n`;
    });
    return output;
}

// Metadata interface for editor-specific data
export interface EditorMetadata {
    rowColors?: Record<number, string>;
    rowComments?: Record<number, string>;
    globalComment?: string;
}

export function toJson(document: MappingDocument, metadata?: EditorMetadata): string {
    const jsonData: Record<string, unknown> = {
        header: document.header.headerText,
        versionMajor: document.header.majorVersion,
        versionMinor: document.header.minorVersion,
        filename: document.header.fileName,
        placeholderBytes: document.header.reserved ? Array.from(document.header.reserved) : new Array(40).fill(255),
        mappings: document.rows.map(row => ({
            sourceType: row.source.type.key,
            sourceFunction: row.source.function.key,
            sourceFunctionExtra: row.source.extra.keyOrValue,
            destinationType: row.destination.type.key,
            destinationFunction: row.destination.function.key,
            destinationFunctionExtra: row.destination.extra.keyOrValue,
            unused1: row.unused1,
            unused2: row.unused2,
            unused3: row.unused3,
            unused4: row.unused4
        })),
        variables: document.variables.map(variable => variable.value)
    };

    // Add editor metadata if provided (rowColors, rowComments, etc.)
    // Also include global documentation field from the document
    const hasMetadata = metadata && (
        Object.keys(metadata.rowColors || {}).length > 0 ||
        Object.keys(metadata.rowComments || {}).length > 0
    );
    const hasGlobalComment = document.globalComment;

    if (hasMetadata || hasGlobalComment) {
        jsonData.editorMetadata = {
            ...(metadata || {}),
            globalComment: document.globalComment
        };
    }

    return JSON.stringify(jsonData, null, 2);
}
