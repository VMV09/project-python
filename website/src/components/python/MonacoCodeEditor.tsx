import Editor, { loader, type OnMount } from '@monaco-editor/react';
import { useId, useRef } from 'react';
import * as monaco from 'monaco-editor/editor/editor.api';
import 'monaco-editor/languages/definitions/python/register';
import EditorWorker from 'monaco-editor/editor/editor.worker?worker';

// Monaco and its language worker are bundled with the site, including on Pages.
self.MonacoEnvironment = {
  getWorker: () => new EditorWorker(),
};
loader.config({ monaco });

monaco.editor.defineTheme('project-python-dark', {
  base: 'vs-dark',
  inherit: true,
  rules: [],
  colors: {
    'editor.background': '#1d1e26',
    'editor.foreground': '#e3e3ea',
    'editorLineNumber.foreground': '#60616d',
    'editorLineNumber.activeForeground': '#a5a4b2',
    'editorCursor.foreground': '#b6a9ff',
    'editor.selectionBackground': '#4d457a75',
  },
});

monaco.editor.defineTheme('project-python-light', {
  base: 'vs',
  inherit: true,
  rules: [],
  colors: {
    'editor.background': '#f7f7fb',
    'editor.foreground': '#282936',
    'editorLineNumber.foreground': '#92929f',
    'editorLineNumber.activeForeground': '#49465f',
    'editorCursor.foreground': '#6554c0',
    'editor.selectionBackground': '#dcd5ff',
  },
});

export type MonacoCodeEditorProps = {
  value: string;
  onChange: (value: string) => void;
  onRun: () => void;
  readOnly: boolean;
  theme: 'dark' | 'light';
  filename: string;
  presentation: 'concept' | 'standard';
};

export default function MonacoCodeEditor({ value, onChange, onRun, readOnly, theme, filename, presentation }: MonacoCodeEditorProps) {
  const instanceId = useId().replace(/:/g, '');
  const runRef = useRef(onRun);
  runRef.current = onRun;
  const onMount: OnMount = (editor) => {
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => runRef.current());
  };

  return (
    <Editor
      path={`${instanceId}-${filename}`}
      language="python"
      theme={theme === 'dark' ? 'project-python-dark' : 'project-python-light'}
      value={value}
      onChange={(next) => onChange(next ?? '')}
      onMount={onMount}
      loading={<div className="python-runner__editor-loading">Loading editor…</div>}
      height="100%"
      options={{
        automaticLayout: true,
        autoIndent: 'full',
        bracketPairColorization: { enabled: true },
        fontFamily: 'SFMono-Regular, Consolas, Liberation Mono, monospace',
        fontSize: presentation === 'concept' ? 18 : 13,
        lineHeight: presentation === 'concept' ? 42 : 22,
        lineNumbers: 'on',
        lineNumbersMinChars: presentation === 'concept' ? 2 : 3,
        lineDecorationsWidth: presentation === 'concept' ? 14 : 10,
        folding: false,
        minimap: { enabled: false },
        padding: { top: 15, bottom: 15 },
        readOnly,
        renderLineHighlight: 'line',
        scrollBeyondLastLine: false,
        tabSize: 4,
        insertSpaces: true,
        wordWrap: 'on',
      }}
    />
  );
}
