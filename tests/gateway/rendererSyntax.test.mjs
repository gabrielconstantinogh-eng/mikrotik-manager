import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Linter } from 'eslint'

// Node's unit tests do not import React JSX. Parse the integration
// components with the project's existing ESLint parser before starting Vite.
test('gateway integration JSX parses successfully', () => {
  const linter = new Linter()
  const config = [{
    files: ['**/*.jsx'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } }
    }
  }]
  for (const filename of [
    'src/renderer/src/layouts/MainLayout.jsx',
    'src/renderer/src/features/connectivity/pages/Conexoes.jsx',
    'src/renderer/src/features/terminal/pages/Terminal.jsx',
    'src/renderer/src/features/terminal/components/SshConnectionPanel.jsx',
    'src/renderer/src/features/terminal/components/TerminalEmulator.jsx'
  ]) {
    const source = readFileSync(new URL('../../' + filename, import.meta.url), 'utf8')
    const messages = linter.verify(source, config, { filename, allowInlineConfig: false })
    assert.deepEqual(messages, [], filename + ': ' + messages.map(m => m.message).join('; '))
  }
})
