/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');

const sourceRoot = process.env.BELLOUS_TEST_SOURCE_ROOT || path.resolve(__dirname, '..');
const dependencyRoot = process.env.BELLOUS_TEST_DEPENDENCY_ROOT || sourceRoot;
const projectRequire = createRequire(path.join(dependencyRoot, 'package.json'));
const typescript = projectRequire('typescript');

// Load the actual TypeScript source with explicit dependencies and a fake env.
// No .env files, real auth clients, or remote services are loaded by this helper.
function loadTs(relativePath, mocks = {}, env = {}) {
  const cache = new Map();
  function load(filename) {
    const fullPath = path.resolve(sourceRoot, filename);
    if (cache.has(fullPath)) return cache.get(fullPath).exports;
    const source = fs.readFileSync(fullPath, 'utf8');
    const compiled = typescript.transpileModule(source, {
      fileName: fullPath,
      compilerOptions: {
        module: typescript.ModuleKind.CommonJS,
        target: typescript.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
    }).outputText;
    const loadedModule = { exports: {} };
    cache.set(fullPath, loadedModule);
    const mockRequire = id => {
      if (Object.hasOwn(mocks, id)) return mocks[id];
      if (id.startsWith('@/') || id.startsWith('.')) {
        let next = id.startsWith('@/')
          ? path.join(sourceRoot, 'src', id.slice(2))
          : path.resolve(path.dirname(fullPath), id);
        if (!path.extname(next)) next += '.ts';
        return load(next);
      }
      if (id === 'next/server') return projectRequire(id);
      throw new Error(`Unmocked dependency in auth test: ${id}`);
    };
    const context = vm.createContext({
      module: loadedModule, exports: loadedModule.exports, require: mockRequire,
      process: { env: { ...env } },
      URL, URLSearchParams, Headers, FormData, TextEncoder, TextDecoder, Error, File, Blob, Buffer, Uint8Array, ArrayBuffer,
    });
    new vm.Script(compiled, { filename: fullPath }).runInContext(context);
    return loadedModule.exports;
  }
  return load(relativePath);
}

module.exports = { loadTs, projectRequire };
