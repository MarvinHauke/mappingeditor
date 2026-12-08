// HTML and Markdown export of a mapping (plan 0001, step 4): plain strings, the app does the download.

import type { MappingDocument, Row } from './documentModel.js'
import type { Annotations } from './annotations.js'
import { hexRow } from './rowName.js'

type Cell = { abbr: string; description: string }
const cells = (row: Row): Cell[] => [
  row.source.type, row.source.function, row.source.extra,
  row.destination.type, row.destination.function, row.destination.extra,
]

/** The mapping as an HTML table: header fields, the 70 rows (labels, abbreviations as titles), the variables. */
export function toHtml(document: MappingDocument, useBsStyles = false): string {
  const table = `<table ${useBsStyles ? "class='table table-dark'" : ''}>`
  const header = document.header
  let output = `${table}<tbody>`
  output += `<tr><td>Header Text: </td><td>${escapeHtml(header.headerText)}</td></tr>`
  output += `<tr><td>Major Version: </td><td>${header.majorVersion}</td></tr>`
  output += `<tr><td>Minor Version: </td><td>${header.minorVersion}</td></tr>`
  output += `<tr><td>FileName: </td><td>${escapeHtml(header.fileName)}</td></tr>`
  output += `<tr>${table}`
  output += `<thead ${useBsStyles ? "class='thead-dark'" : ''}><tr><th>Index </th><th>Source Base </th><th>Source Function </th><th>Source Extra </th><th>Destination Base </th><th>Destination Function </th><th>Destination Extra </th></tr></thead>`
  output += '<tbody>'
  for (const row of document.rows) {
    output += `<tr><td>${row.index}</td>`
    for (const cell of cells(row)) {
      output += `<td title="${escapeHtml(cell.abbr)}">${escapeHtml(cell.description)}</td>`
    }
    output += '</tr>'
  }
  output += `</tbody></table></tr>${table}`
  for (const variable of document.variables) {
    output += `<tr><td>${escapeHtml(variable.name)}: </td><td>${variable.value}</td></tr>`
  }
  output += '</tbody></table>'
  return output
}

/**
 * The mapping as Markdown: header, the global comment as "## Description" (when there is one),
 * the 70 rows with their row comments, the variables. With abbreviations the rows show the
 * 4-character labels and the row number in hex.
 */
export function toMarkdown(document: MappingDocument, annotations: Annotations, useAbbreviations = false): string {
  const header = document.header
  let output = '# NerdSeq Mapping File\n\n'
  output += '## Header\n\n'
  output += '| Property | Value |\n'
  output += '| --- | --- |\n'
  output += `| Header Text | ${header.headerText} |\n`
  output += `| Major Version | ${header.majorVersion} |\n`
  output += `| Minor Version | ${header.minorVersion} |\n`
  output += `| FileName | ${header.fileName} |\n\n`
  const globalComment = annotations.globalComment.trim()
  if (globalComment) {
    output += `## Description\n\n${globalComment}\n\n`
  }
  output += '## Rows\n\n'
  output += '| Index | Source Base | Source Function | Source Extra | Destination Base | Destination Function | Destination Extra | Row Comment |\n'
  output += '| --- | --- | --- | --- | --- | --- | --- | --- |\n'
  for (const row of document.rows) {
    const comment = annotations.rowComments[row.index]?.trim() || '----'
    const index = useAbbreviations ? hexRow(row.index) : String(row.index)
    const labels = cells(row).map((cell) => (useAbbreviations ? cell.abbr : cell.description))
    output += `| ${[index, ...labels, comment].join(' | ')} |\n`
  }
  output += '\n## Variables\n\n'
  output += '| Name | Value |\n'
  output += '| --- | --- |\n'
  for (const variable of document.variables) {
    output += `| ${variable.name} | ${variable.value} |\n`
  }
  return output
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}
