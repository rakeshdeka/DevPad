"use client";

import Monaco, { loader, type OnMount } from "@monaco-editor/react";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Icon, FileIcon } from "./Icons";
import PracticeResources from "./PracticeResources";
import { runJavaScript } from "./runJavaScript";

loader.config({ paths: { vs: "/monaco/vs" } });

type FileEntry = { id: string; name: string; content: string; language?: string };
type Mode = { id: string; label: string; extensions: string[]; filenames: string[] };
type OutputLine = { text: string; error?: boolean };
type FileGroup = { files: FileEntry[]; tabs: string[]; activeId: string };
type DeleteRequest = { title: string; description: string; remove: () => void };
const storageKey = "devpad-files-v4";
const previousStorageKey = "devpad-files-v3";
const groupedStorageKey = "devpad-workspaces-v2";
const legacyStorageKey = "devpad-workspace-v1";
const defaultFile: FileEntry = { id: "starter-js", name: "main.js", content: "" };
const examples: FileEntry[] = [
  { id: "starter-py", name: "hello.py", content: 'print("Hello, DevPad!")\n' },
  { id: "starter-md", name: "README.md", content: "# DevPad\n\n- `main.js` is ready for JavaScript. Use **Run** to see its output.\n- `hello.py` is a Python example you can edit.\n" },
];
const initialFiles: FileGroup = { files: [defaultFile, ...examples], tabs: [defaultFile.id], activeId: defaultFile.id };

function addExamplesToPreviousDefaults(group: FileGroup): FileGroup {
  if (!group.files.some(({ id }) => id === defaultFile.id)) return group;
  const names = new Set(group.files.map(({ name }) => name.toLowerCase()));
  return { ...group, files: [...group.files, ...examples.filter(({ name }) => !names.has(name.toLowerCase()))] };
}

function createId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function restoreFileGroup(data: Partial<FileGroup>): FileGroup {
  const files = Array.isArray(data.files) ? data.files.filter((file) =>
    typeof file?.id === "string" && typeof file.name === "string" && typeof file.content === "string",
  ) : [];
  const tabs = Array.isArray(data.tabs) ? data.tabs.filter((tab) => files.some((file) => file.id === tab)) : [];
  const activeId = data.activeId === "" || (data.activeId && tabs.includes(data.activeId)) ? data.activeId : tabs[0] ?? "";
  return { files, tabs, activeId };
}

function migrateGroupedFiles(data: {
  activeWorkspaceId?: string;
  looseFiles?: Partial<FileGroup>;
  workspaces?: (Partial<FileGroup> & { id?: string })[];
  scratch?: Partial<FileEntry>;
}): FileGroup {
  const loose = restoreFileGroup(data.looseFiles ?? {});
  const workspaces = Array.isArray(data.workspaces) ? data.workspaces.filter(Boolean) : [];
  const groups = workspaces.map(restoreFileGroup);
  const files = [...loose.files, ...groups.flatMap((group) => group.files)];
  const tabs = [...loose.tabs, ...groups.flatMap((group) => group.tabs)];
  const activeGroup = groups[workspaces.findIndex(({ id }) => id === data.activeWorkspaceId)] ?? loose;

  if (typeof data.scratch?.content === "string") {
    let name = defaultFile.name;
    let suffix = 2;
    while (files.some((file) => file.name.toLowerCase() === name)) name = "main-" + suffix++ + ".js";
    const draft = { ...defaultFile, id: "migrated-draft", name, content: data.scratch.content, language: data.scratch.language };
    files.unshift(draft);
    tabs.unshift(draft.id);
  }

  return { files, tabs, activeId: activeGroup.activeId || tabs[0] || "" };
}

const starterModes: Mode[] = [
  { id: "javascript", label: "JavaScript", extensions: [".js", ".mjs", ".cjs"], filenames: [] },
  { id: "python", label: "Python", extensions: [".py"], filenames: [] },
  { id: "markdown", label: "Markdown", extensions: [".md"], filenames: [] },
  { id: "plaintext", label: "Plain Text", extensions: [], filenames: [] },
];

function detectMode(name: string, modes: Mode[]) {
  const lower = name.toLowerCase();
  const filenameMatch = modes.find(({ filenames }) => filenames.some((filename) => filename.toLowerCase() === lower));
  if (filenameMatch) return filenameMatch.id;

  let language = "plaintext";
  let matchedLength = 0;
  for (const { id, extensions } of modes) {
    for (const extension of extensions) {
      if (extension.length > matchedLength && lower.endsWith(extension.toLowerCase())) {
        language = id;
        matchedLength = extension.length;
      }
    }
  }
  return language;
}

export default function CodeEditor() {
  const [{ files, tabs, activeId }, setFilesState] = useState(initialFiles);
  const [modes, setModes] = useState(starterModes);
  const [ready, setReady] = useState(false);
  const [saved, setSaved] = useState(true);
  const [newName, setNewName] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<DeleteRequest | null>(null);
  const [output, setOutput] = useState<OutputLine[]>([]);
  const [runState, setRunState] = useState<"idle" | "running" | "done">("idle");
  const [consoleOpen, setConsoleOpen] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [hasMonaco, setHasMonaco] = useState(false);
  const [cursor, setCursor] = useState({ lineNumber: 1, column: 1 });
  const fileInput = useRef<HTMLInputElement>(null);
  const outputBody = useRef<HTMLDivElement>(null);
  const deleteDialog = useRef<HTMLDialogElement>(null);
  const migratedKeys = useRef<string[]>([]);
  const active = files.find(({ id }) => id === activeId);
  const detectedMode = active ? detectMode(active.name, modes) : "plaintext";
  const mode = active?.language && modes.some(({ id }) => id === active.language) ? active.language : detectedMode;
  const canRun = mode === "javascript";

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      const previous = localStorage.getItem(previousStorageKey);
      const grouped = localStorage.getItem(groupedStorageKey);
      const legacy = localStorage.getItem(legacyStorageKey);
      if (raw) {
        setFilesState(restoreFileGroup(JSON.parse(raw)));
      } else if (previous) {
        setFilesState(addExamplesToPreviousDefaults(restoreFileGroup(JSON.parse(previous))));
      } else if (grouped) {
        setFilesState(addExamplesToPreviousDefaults(migrateGroupedFiles(JSON.parse(grouped))));
      } else if (legacy) {
        setFilesState(restoreFileGroup(JSON.parse(legacy)));
      }
      migratedKeys.current = [
        previous ? previousStorageKey : "", grouped ? groupedStorageKey : "", legacy ? legacyStorageKey : "",
      ].filter(Boolean);
    } catch {
      setSaved(false);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify({ files, tabs, activeId }));
      migratedKeys.current.forEach((key) => localStorage.removeItem(key));
      migratedKeys.current = [];
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }, [files, tabs, activeId, ready]);

  useEffect(() => {
    if (outputBody.current) outputBody.current.scrollTop = outputBody.current.scrollHeight;
  }, [output, consoleOpen]);

  useEffect(() => {
    const dialog = deleteDialog.current;
    if (pendingDelete && dialog && !dialog.open) dialog.showModal();
  }, [pendingDelete]);

  function openFile(id: string) {
    if (id !== activeId) setCursor({ lineNumber: 1, column: 1 });
    setFilesState((current) => ({
      ...current, activeId: id, tabs: !id || current.tabs.includes(id) ? current.tabs : [...current.tabs, id],
    }));
  }

  function closeFile(id: string, remove: boolean) {
    if (id === activeId) setCursor({ lineNumber: 1, column: 1 });
    setFilesState((current) => {
      const index = current.tabs.indexOf(id);
      const tabs = current.tabs.filter((tab) => tab !== id);
      return {
        ...current, tabs, files: remove ? current.files.filter((file) => file.id !== id) : current.files,
        activeId: current.activeId === id ? tabs[index] ?? tabs[index - 1] ?? "" : current.activeId,
      };
    });
  }

  function deleteFile(file: FileEntry) {
    setPendingDelete({
      title: `Delete "${file.name}"?`,
      description: "This permanently deletes the file from DevPad.",
      remove: () => closeFile(file.id, true),
    });
  }

  function updateFile(changes: Partial<FileEntry>) {
    setFilesState((current) => ({
      ...current, files: current.files.map((file) => file.id === activeId ? { ...file, ...changes } : file),
    }));
  }

  function addFile(event: FormEvent) {
    event.preventDefault();
    const name = newName?.trim();
    if (!name) return;
    const existing = files.find((file) => file.name.toLowerCase() === name.toLowerCase());
    if (existing) {
      openFile(existing.id);
    } else {
      const id = createId();
      setFilesState((current) => ({
        ...current, files: [...current.files, { id, name, content: "" }], tabs: [...current.tabs, id], activeId: id,
      }));
      setCursor({ lineNumber: 1, column: 1 });
    }
    setNewName(null);
  }

  async function importFiles(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);
    event.target.value = "";
    try {
      const imported = await Promise.all(selected.map(async (file) => ({
        id: createId(), name: file.name, content: await file.text(),
      })));
      if (!imported.length) return;
      setFilesState((current) => ({
        ...current, files: [...current.files, ...imported],
        tabs: [...current.tabs, ...imported.map(({ id }) => id)], activeId: imported[0].id,
      }));
      setCursor({ lineNumber: 1, column: 1 });
    } catch {
      setOutput([{ text: "The selected files could not be read.", error: true }]);
      setConsoleOpen(true);
    }
  }

  function downloadFile() {
    if (!active) return;
    const url = URL.createObjectURL(new Blob([active.content], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = active.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function run() {
    if (!active || !canRun || runState === "running") return;
    setConsoleOpen(true);
    setRunState("running");
    setOutput([]);
    try {
      await runJavaScript(active.content, (message, error) => {
        setOutput((current) => [...current, { text: message, error }]);
      });
    } catch (error) {
      setOutput((current) => [...current, { text: String(error), error: true }]);
    } finally {
      setRunState("done");
    }
  }

  const mountEditor: OnMount = (editor, monaco) => {
    setModes(monaco.languages.getLanguages().map((entry) => ({
      id: entry.id, label: entry.aliases?.[0] || entry.id,
      extensions: entry.extensions ?? [], filenames: entry.filenames ?? [],
    })).sort((left, right) => left.label.localeCompare(right.label)));
    setHasMonaco(true);
    editor.onDidChangeCursorPosition(({ position }) => setCursor(position));
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <button className="icon-button" title="Toggle explorer" aria-label="Toggle explorer" aria-expanded={sidebarOpen} onClick={() => setSidebarOpen(!sidebarOpen)}><Icon name="menu" /></button>
          <span>DevPad</span>
        </div>
        <div className="header-actions">
          <PracticeResources />
          <button className="button download editor-download" aria-label="Download" title="Download" disabled={!active} onClick={downloadFile}><Icon name="download" /><span>Download</span></button>
          <button className="button run" disabled={!canRun || runState === "running"} title={canRun ? "Run JavaScript" : "Running is available for JavaScript files"} onClick={run}>
            <Icon name="play" size={14} /> {runState === "running" ? "Running..." : "Run"}
          </button>
        </div>
      </header>
      <div className={sidebarOpen ? "editor-layout" : "editor-layout sidebar-hidden"}>
        <aside className="sidebar" aria-label="Explorer">
          <div className="explorer-heading">
            <span>Files</span>
            <div className="explorer-actions">
              <button className="icon-button" title="Open files" aria-label="Open files" onClick={() => fileInput.current?.click()}><Icon name="open" /></button>
              <button className="icon-button" title="New file" aria-label="New file" aria-expanded={newName !== null} onClick={() => { setNewName(newName === null ? "" : null); }}><Icon name="plus" /></button>
            </div>
          </div>
          <div className="file-list">
            {newName !== null && <form className="new-file" onSubmit={addFile}><input autoFocus required aria-label="New file name" placeholder="filename.ext" value={newName} onChange={(event) => setNewName(event.target.value)} onKeyDown={(event) => { if (event.key === "Escape") setNewName(null); }} /><button type="submit" className="icon-button" aria-label="Create file" title="Create file" disabled={!newName.trim()}><Icon name="check" size={15} /></button></form>}
            {files.map((file) => <div key={file.id} className={activeId === file.id ? "file-row selected" : "file-row"}>
              <button className="file-open" aria-current={activeId === file.id ? "true" : undefined} title={file.name} onClick={() => openFile(file.id)}><FileIcon name={file.name} /><span>{file.name}</span></button>
              <button className="icon-button file-delete delete-button" aria-label={"Delete " + file.name} title={"Delete " + file.name} onClick={() => deleteFile(file)}><Icon name="trash" size={14} /></button>
            </div>)}
          </div>
          <input hidden type="file" multiple ref={fileInput} onChange={importFiles} />
        </aside>
        <main className="main-pane">
          <div className="tab-bar" aria-label="Open files">
            {tabs.map((id) => {
              const file = files.find((item) => item.id === id);
              if (!file) return null;
              return <div key={id} className={activeId === id ? "editor-tab current" : "editor-tab"}>
                <button className="tab-label" aria-current={activeId === id ? "page" : undefined} onClick={() => openFile(id)}><FileIcon name={file.name} /><span>{file.name}</span></button>
                <button className="icon-button tab-close" aria-label={"Close " + file.name} title={"Close " + file.name} onClick={() => closeFile(id, false)}><Icon name="close" size={13} /></button>
              </div>;
            })}
          </div>
          <div className="editor-heading">
            <div className="breadcrumb"><span>Files</span>{active && <><Icon name="right" size={12} /><span>{active.name}</span></>}</div>
            {active && <label className="language-picker">
              <select aria-label="Language mode" value={mode} onChange={(event) => updateFile({ language: event.target.value || undefined })}>
                {active.language && <option value="">Use filename detection</option>}
                {modes.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
              <Icon name="chevron" size={15} />
            </label>}
          </div>
          <div className="editor-body">
            {active ? <>
              <Monaco path={active.id} value={active.content} language={mode} theme="devpad" loading={null} onMount={mountEditor}
                beforeMount={(monaco) => monaco.editor.defineTheme("devpad", {
                  base: "vs-dark", inherit: true,
                  rules: [
                    { token: "comment", foreground: "87969B", fontStyle: "italic" },
                    { token: "keyword", foreground: "D8A5F0" },
                    { token: "keyword.control", foreground: "F3A5D6" },
                    { token: "string", foreground: "9DD6FF" },
                    { token: "string.escape", foreground: "F1C788" },
                    { token: "number", foreground: "F1C788" },
                    { token: "constant", foreground: "F1C788" },
                    { token: "type", foreground: "73DFCA" },
                    { token: "type.identifier", foreground: "73DFCA" },
                    { token: "tag", foreground: "99E5A8" },
                    { token: "attribute.name", foreground: "B7CDF7" },
                    { token: "attribute.value", foreground: "9DD6FF" },
                    { token: "delimiter", foreground: "A8B5C8" },
                    { token: "regexp", foreground: "F4ACB3" },
                  ],
                  colors: {
                    "editor.background": "#15181D", "editor.foreground": "#DBE2EC",
                    "editorLineNumber.foreground": "#8593A7", "editorLineNumber.activeForeground": "#C9E4FF",
                    "editor.lineHighlightBackground": "#202631", "editor.lineHighlightBorder": "#202631",
                    "editorCursor.foreground": "#9BD3FF", "editor.selectionBackground": "#304F70",
                    "editor.inactiveSelectionBackground": "#28394C",
                    "editorIndentGuide.background1": "#2F3845", "editorIndentGuide.activeBackground1": "#53657D",
                    "editorBracketHighlight.foreground1": "#F1C788",
                    "editorBracketHighlight.foreground2": "#D8A5F0",
                    "editorBracketHighlight.foreground3": "#91C8FF",
                    "editorWidget.background": "#22262E", "editorWidget.border": "#303641",
                  },
                })}
                onChange={(content) => { if (content !== undefined) updateFile({ content }); }}
                options={{ ariaLabel: "Code editor", automaticLayout: true, minimap: { enabled: false },
                  fontSize: 14, lineHeight: 23, fontFamily: "'Cascadia Code', Consolas, monospace",
                  padding: { top: 18, bottom: 16 }, tabSize: 2, scrollBeyondLastLine: false,
                  lineNumbersMinChars: 4, wordWrap: "on", renderLineHighlight: "all" }} />
              {!hasMonaco && <textarea className="fallback-editor" aria-label="Code editor" spellCheck={false} value={active.content}
                onChange={(event) => updateFile({ content: event.target.value })}
                onSelect={(event) => {
                  const field = event.currentTarget;
                  const lines = field.value.slice(0, field.selectionStart).split("\n");
                  setCursor({ lineNumber: lines.length, column: lines[lines.length - 1].length + 1 });
                }} />}
            </> : <div className="empty-editor"><Icon name="code" size={30} /><p>{files.length ? "Open a file to start editing" : "No files yet"}</p><div className="empty-actions"><button className="button download" onClick={() => { setSidebarOpen(true); setNewName(""); }}><Icon name="plus" /> New file</button><button className="button download" onClick={() => fileInput.current?.click()}><Icon name="open" /> Open files</button></div></div>}
          </div>
          <section className="console" aria-label="Console">
            <div className="console-toolbar">
              <button className="console-toggle" aria-expanded={consoleOpen} onClick={() => setConsoleOpen(!consoleOpen)}><Icon name="terminal" /> Console</button>
              <div className="console-actions">
                <button className="icon-button" title="Clear console" aria-label="Clear console" onClick={() => { setOutput([]); if (runState !== "running") setRunState("idle"); }}><Icon name="trash" size={15} /></button>
                <button className={consoleOpen ? "icon-button fold" : "icon-button fold folded"} title={consoleOpen ? "Collapse console" : "Expand console"} aria-label={consoleOpen ? "Collapse console" : "Expand console"} onClick={() => setConsoleOpen(!consoleOpen)}><Icon name="chevron" /></button>
              </div>
            </div>
            {consoleOpen && <div className="console-body" ref={outputBody} role="log" aria-label="Run output">
              {output.map((line, index) => <div key={index} className={line.error ? "output-error" : "output-line"}>{line.text}</div>)}
              {!output.length && <div className="console-hint">{runState === "running" ? "Running..." : runState === "done" ? "Finished with no output." : "Run a JavaScript file to see its output here."}</div>}
            </div>}
          </section>
        </main>
      </div>
      <footer className="status-bar">
        <span className="save-status"><span className={saved ? "status-dot" : "status-dot unsaved"} />{!ready ? "Loading files" : saved ? "Saved locally" : "Local storage unavailable"}</span>
        {active && <div className="status-details"><span>Ln {cursor.lineNumber}, Col {cursor.column}</span><span>UTF-8</span><span>{modes.find((item) => item.id === mode)?.label ?? "Plain Text"}</span></div>}
      </footer>
      <dialog className="delete-dialog" ref={deleteDialog} aria-labelledby="delete-heading" aria-describedby="delete-description" onClose={() => setPendingDelete(null)}>
        {pendingDelete && <>
          <h2 id="delete-heading">{pendingDelete.title}</h2>
          <p id="delete-description">{pendingDelete.description}</p>
          <form method="dialog" className="delete-actions">
            <button type="submit" className="button download" autoFocus>Cancel</button>
            <button type="submit" className="button danger" onClick={pendingDelete.remove}>Delete</button>
          </form>
        </>}
      </dialog>
    </div>
  );
}
