/** What the analyzer's findings do in the Log: a run of the analysis, and noticing a warning. */
import type { Ref } from 'vue';
import type { AnalyzerWarning } from './useStaticAnalyzer';
import { useWarningLog, type LogChildEntry } from './useWarningLog';

export interface UseAnalysisLogOptions {
  analyzerWarnings: Ref<Map<number, AnalyzerWarning[]>>;
  analyzeDocument: () => void;
  /** Takes a warning off its row; returns it. */
  noticeWarning: (id: string) => AnalyzerWarning | null | undefined;
  unnoticeWarning: (id: string) => void;
}

const logType = (severity: string): 'error' | 'warning' | 'info' =>
  (severity === 'error' ? 'error' : severity === 'warning' ? 'warning' : 'info');

export function useAnalysisLog({ analyzerWarnings, analyzeDocument, noticeWarning, unnoticeWarning }: UseAnalysisLogOptions) {
  const { addEntry, addInfo } = useWarningLog();

  /** Runs the analysis and logs what it found as one entry with its warnings as children. */
  function runAnalysis(): void {
    analyzeDocument();
    const children: LogChildEntry[] = [];
    for (const rowWarnings of analyzerWarnings.value.values()) {
      for (const warning of rowWarnings) {
        children.push({ type: logType(warning.severity), message: warning.message, rowIndex: warning.rowIndex, details: warning.details });
      }
    }
    if (children.length === 0) {
      addInfo('analyzer', 'Analysis complete — no issues found');
      return;
    }
    addEntry({
      type: children.some((c) => c.type === 'error') ? 'error' : 'warning',
      source: 'analyzer',
      message: `Analysis: ${children.length} issue${children.length !== 1 ? 's' : ''} found`,
      children,
    });
  }

  /** "Noticing" a warning moves it from its row to the Log, already marked as noticed. */
  function notice(warningId: string): void {
    const warning = noticeWarning(warningId);
    if (!warning) return;
    addEntry({
      type: logType(warning.severity), source: 'analyzer', message: warning.message, rowIndex: warning.rowIndex,
      details: warning.details, noticed: true, analyzerWarningId: warningId,
    });
  }

  return { runAnalysis, notice, unnotice: unnoticeWarning };
}
