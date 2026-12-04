import type { Ref } from 'vue';
import { useWarningLog } from './useWarningLog';
import { readMap, readJson } from '@/core';

interface MappingDocumentLike {
  header: {
    headerText: string;
    majorVersion: number;
    minorVersion: number;
    fileName: string;
  };
  rows: Array<{
    source: { type: { key: number }; function: { key: number }; extra: { keyOrValue: number } };
    destination: { type: { key: number }; function: { key: number }; extra: { keyOrValue: number } };
  }>;
  variables: Array<{ value: number }>;
}

export interface UseFileHandlingOptions {
  mappingDocument: Ref<MappingDocumentLike>;
  rowColors: Ref<Map<number, string>>;
  rowComments: Ref<Record<number, string>>;
  globalComment: Ref<string>;
  fileInput: Ref<HTMLInputElement | null>;
  init: () => void;
  clearCurrentHistory: () => void;
  showToast: (...args: any[]) => void;
}

export function useFileHandling(options: UseFileHandlingOptions) {
  const {
    mappingDocument,
    rowColors,
    rowComments,
    globalComment,
    fileInput,
    init,
    clearCurrentHistory,
    showToast
  } = options;

  const { addDebug, addError } = useWarningLog();

  function readFile(fileParam?: File) {
    const file = fileParam ?? fileInput.value?.files?.[0];

    if (!file) {
      alert('No file uploaded!');
      return;
    }

    const reader = new FileReader();
    const fileExtension = file.name.split('.').pop()?.toLowerCase();

    switch (fileExtension) {

      case 'map':
        reader.readAsArrayBuffer(file);
        reader.onload = async function (e: any) {
          try {
            const fileData = new Uint8Array(e.target.result);
            addDebug('system', `Loading .map file: ${file.name} (${fileData.length} bytes)`);
            const { document, warnings } = readMap(fileData);
            warnings.forEach((w) => addDebug('system', w));
            mappingDocument.value = document;
            // A .MAP has no global comment; the old one belonged to the mapping it replaces
            globalComment.value = '';
            init();
            clearCurrentHistory(); // Clear undo history after loading new file
            addDebug('system', '.map file loaded successfully');
            showToast(`Loaded ${file.name} successfully`, 'success', 3000);
            // Clear file input to allow reloading the same file
            if (fileInput.value) {
              fileInput.value.value = '';
            }
          } catch (error) {
            const errorMsg = error instanceof Error ? error.message : String(error);
            addError('system', `Failed to parse .map file: ${errorMsg}`);
            alert(`Error loading .map file: ${errorMsg}\n\nFile: ${file.name}\nSize: ${e.target.result.byteLength} bytes`);
          }
        };
        break;

      case 'json':
        reader.readAsText(file);
        reader.onload = function (e: any) {
          try {
            const fileData = e.target.result;
            addDebug('system', `Loading .json file: ${file.name} (${fileData.length} chars)`);
            const { document, annotations, warnings } = readJson(fileData);
            warnings.forEach((w) => addDebug('system', w));

            // The file's Annotations replace the current ones (Map reference kept for undo commands)
            rowColors.value.clear();
            for (const [index, color] of Object.entries(annotations.rowColors)) {
              rowColors.value.set(Number(index), color);
            }
            rowComments.value = annotations.rowComments;
            globalComment.value = annotations.globalComment;

            mappingDocument.value = document;
            init();
            clearCurrentHistory(); // Clear undo history after loading new file
            addDebug('system', '.json file loaded successfully');
            showToast(`Loaded ${file.name} successfully`, 'success', 3000);
            // Clear file input to allow reloading the same file
            if (fileInput.value) {
              fileInput.value.value = '';
            }
          } catch (error) {
            const errorMsg = error instanceof Error ? error.message : String(error);
            addError('system', `Failed to parse .json file: ${errorMsg}`);
            alert(`Error loading .json file: ${errorMsg}\n\nFile: ${file.name}`);
          }
        };
        break;

      default:
        alert(`Invalid file type: "${fileExtension}"\n\nSupported formats: .map (binary) or .json (text)`);
    }

    reader.onerror = function (e: any) {
      addError('system', 'FileReader error reading file');
      alert(`File reading error: ${e.target.error.name}\n\nFile: ${file.name}`);
    }
  }

  return { readFile };
}
