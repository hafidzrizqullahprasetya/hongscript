import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

// Follow functions and components referenced by the current entry point. Some files also export
// legacy screens that are not part of the scheduling workspace.
test('Setiap kontrol di antarmuka penjadwalan memiliki penjelasan', (t) => {
  const base = fileURLToPath(new URL('../../../', import.meta.url));
  const file = base + 'main.tsx';
  const program = ts.createProgram([file], {
    jsx: ts.JsxEmit.ReactJSX,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    skipLibCheck: true,
    target: ts.ScriptTarget.ESNext,
  });
  const checker = program.getTypeChecker();
  const controls = new Set([
    'button',
    'IconButton',
    'datalist',
    'summary',
    'input',
    'select',
    'Choice',
    'SuggestionInput',
    'textarea',
    'Dialog.Close',
  ]);
  const counts = new Map();
  const missing = [];
  const seen = new Set();
  function visit(node) {
    if (seen.has(node) || ts.isImportDeclaration(node) || ts.isTypeNode(node)) return;
    seen.add(node);
    if (ts.isIdentifier(node)) {
      let symbol = checker.getSymbolAtLocation(node);
      if (symbol && symbol.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);
      const decl = symbol?.valueDeclaration;
      if (decl && (ts.isFunctionDeclaration(decl) || ts.isVariableDeclaration(decl))) {
        const path = decl.getSourceFile().fileName;
        if (path.startsWith(base) && !path.includes('node_modules/') && path.endsWith('.tsx'))
          visit(decl);
      }
    }
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText();
      if (controls.has(tag)) {
        const attr = (key) =>
          node.attributes.properties.find((p) => p.name?.getText() === key)?.initializer?.getText();
        if (attr('type') !== '"hidden"') {
          counts.set(tag, (counts.get(tag) || 0) + 1);
          if (
            ['input', 'textarea', 'select', 'Choice', 'SuggestionInput'].includes(tag) &&
            !attr('data-example')
          ) {
            missing.push(
              node.getSourceFile().fileName.slice(base.length) + ' ' + tag + ' tanpa contoh',
            );
          }
          if (tag === 'IconButton' && !attr('aria-label')) missing.push('Ikon tanpa nama');
          if (!attr('aria-description') || /^["']\s*["']$/.test(attr('aria-description'))) {
            const src = node.getSourceFile();
            missing.push(
              src.fileName.slice(base.length) +
                ':' +
                (src.getLineAndCharacterOfPosition(node.getStart()).line + 1) +
                ' ' +
                tag,
            );
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(program.getSourceFile(file));
  t.diagnostic([...counts].map(([tag, n]) => tag + ' ' + n).join(', '));
  assert.ok(counts.has('button') && counts.has('Choice') && counts.has('Dialog.Close'));
  assert.ok(counts.has('SuggestionInput') && counts.has('IconButton'));
  assert.ok(!counts.has('datalist'), 'Gunakan SuggestionInput untuk saran isian');
  assert.ok(!counts.has('select'), 'Gunakan Choice untuk semua daftar pilihan');
  assert.deepEqual(missing, []);
});
