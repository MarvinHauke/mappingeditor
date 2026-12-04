import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// Testing Decision 10 / Decision 2: the core imports nothing from Vue, the app or anything
// outside core/. Packages the core may use are listed here; test files may also use vitest and node:*.
const CORE_DIR = dirname(fileURLToPath(import.meta.url));
const ALLOWED_PACKAGES: string[] = ['ajv']; // the JSON schema check (plan 0001, Decision 3)
const ALLOWED_IN_TESTS = ['vitest'];

const IMPORT_RE = /(?:^|[^\w.])(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|(?:^|[^\w.])import\s*\(?\s*['"]([^'"]+)['"]/g;

export function importsOf(source: string): string[] {
  return [...source.matchAll(IMPORT_RE)].map((m) => m[1] ?? m[2]);
}

export function forbiddenImport(file: string, spec: string): string | null {
  const isTest = file.endsWith('.test.ts');
  if (spec.startsWith('.')) {
    const target = resolve(dirname(file), spec);
    return target === CORE_DIR || target.startsWith(CORE_DIR + sep) ? null : 'outside core/';
  }
  if (spec.startsWith('@/')) return 'app alias (use a relative path inside core/)';
  if (isTest && (spec.startsWith('node:') || ALLOWED_IN_TESTS.includes(spec))) return null;
  const pkg = spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0];
  return ALLOWED_PACKAGES.includes(pkg) ? null : 'package not allowed in the core';
}

function coreFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return coreFiles(path);
    return /\.(ts|mts|js)$/.test(name) ? [path] : [];
  });
}

describe('layer guard', () => {
  it('finds the core files', () => {
    expect(coreFiles(CORE_DIR).length).toBeGreaterThan(2);
  });

  it('no core file imports Vue, app code or anything outside core/', () => {
    const self = fileURLToPath(import.meta.url); // holds the fake imports below as text
    const offences = coreFiles(CORE_DIR).filter((f) => f !== self).flatMap((file) =>
      importsOf(readFileSync(file, 'utf8'))
        .map((spec) => [spec, forbiddenImport(file, spec)] as const)
        .filter(([, why]) => why)
        .map(([spec, why]) => `${relative(CORE_DIR, file)}: '${spec}' (${why})`),
    );
    expect(offences).toEqual([]);
  });

  // Plan 0002 step 7 deletes dataModel.ts: until then only the front door re-exports it for the app.
  it('no core file imports the old tables (dataModel.ts) except the front door', () => {
    const allowed = ['dataModel.ts', 'index.ts', 'layerGuard.test.ts'];
    const users = coreFiles(CORE_DIR).filter((f) => !allowed.includes(relative(CORE_DIR, f)))
      .filter((file) => importsOf(readFileSync(file, 'utf8')).some((spec) => /(^|\/)dataModel(\.js|\.ts)?$/.test(spec)))
      .map((f) => relative(CORE_DIR, f));
    expect(users).toEqual([]);
  });

  // The guard itself: these must be caught, or the test above proves nothing.
  const fake = join(CORE_DIR, 'some.ts');
  it.each([
    ["import { ref } from 'vue'", 'vue'],
    ["import x from '@vue/reactivity'", '@vue/reactivity'],
    ["import { useMidi } from '../composables/useMidi'", '../composables/useMidi'],
    ["import A from '../components/EditorApp.vue'", '../components/EditorApp.vue'],
    ["export * from '../modules/formatters'", '../modules/formatters'],
    ["import { x } from '@/services/rowReferenceService'", '@/services/rowReferenceService'],
    ["const m = await import('../composables/useMidi')", '../composables/useMidi'],
    ["import type { Ref } from 'vue'", 'vue'],
    ["import 'lodash'", 'lodash'],
  ])('catches %s', (line, spec) => {
    expect(importsOf(line)).toEqual([spec]);
    expect(forbiddenImport(fake, spec)).not.toBeNull();
  });

  it.each(["import { Row } from './documentModel'", "import * as d from './tables/x.js'"])(
    'allows %s',
    (line) => {
      const [spec] = importsOf(line);
      expect(forbiddenImport(fake, spec)).toBeNull();
    },
  );
});
