# DevPad

DevPad is a browser-based code editor for writing, organizing, and practicing code. It opens directly to a dark Monaco editor with three starter files: `main.js`, `hello.py`, and `README.md`.

## What you can do

- **Manage files.** Create or import files from the sidebar, switch between open tabs, and download or delete files as needed. Closing a tab keeps the file in the sidebar.
- **Edit in multiple languages.** Syntax highlighting and the language dropdown follow the active file's name or extension. You can override the mode per file and switch back to filename detection. Unrecognized file types open as plain text.
- **Run JavaScript.** Open `main.js`, write `console.log("Hello, DevPad!")`, and click **Run** to see the result in the console. Python and other languages are available for editing and use their own runtimes for execution.
- **Pick a practice plan.** Open **DSA Practice** in the header to browse ten data structures and algorithms resources, with a short description and a direct link for each.

Files, edits, and open tabs are saved in your browser for the current site address. Use **Download** to keep a copy outside the browser.

## Run locally

With Node.js and npm installed, run these commands from the repository root:

```bash
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

To build and run the production version locally:

```bash
npm run build
npm start
```

Run `npm run lint` to check the source code.

DevPad uses Next.js, React, TypeScript, and Monaco Editor. The development and build commands prepare Monaco's browser assets locally.
