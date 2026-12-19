<div align="center">
  <img src="public/favicon.svg" width="64" height="64" alt="SyncCampus logo" />
  <h1>SyncCampus Studio</h1>
  <p>A collaborative workspace for visual thinking, documentation, and shared decisions.</p>
  <p><strong>React · TypeScript · Vite · Zustand · MongoDB</strong></p>
</div>

---

## Overview

SyncCampus Studio brings an interactive canvas and a document editor into one workspace. Create diagrams, capture notes, and share projects with password-protected access.

![Canvas studio with styled shapes, connectors, and the property inspector](assets/preview/canvas-studio.png)

## Features

- **Canvas studio** — Create shapes, sticky notes, text, frames, and connectors. Customize colors, outlines, and geometry in the inspector.
- **Document studio** — Edit Markdown and block-based notes, browse the outline, and view local documents and PDFs.
- **Canvas references** — Pin document excerpts to the canvas and insert live canvas references into notes.
- **Project library** — Create, rename, duplicate, and organize saved projects with reusable templates.
- **Collaboration** — Share view-only or editable links with password protection and synchronize project changes.
- **Presentation and export** — Present named frames and export canvas images, Markdown, or workspace backups.
- **Command palette** — Search actions, canvas objects, and document notes with Ctrl/⌘ + K.

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="assets/preview/project-library.png" alt="Project library and new project form" /><br /><sub>Project library</sub></td>
    <td width="50%"><img src="assets/preview/account-sign-in.png" alt="Dark theme sign-in screen" /><br /><sub>Account sign-in</sub></td>
  </tr>
</table>

## Technology

| Layer | Stack |
| --- | --- |
| Interface | React 18, TypeScript, Tailwind CSS, Lucide |
| State | Zustand |
| Build | Vite |
| Backend | Node.js, MongoDB |
| Testing | Vitest |

## Project structure

~~~text
src/
  components/   Studio interface and dialogs
  data/         Project templates
  lib/          API client, sync, and export utilities
  store/        Workspace and project state
  types/        Shared TypeScript types
server/         Authentication, persistence, and validation
api/            Serverless API entry point
assets/         Project screenshots
tests/          Automated tests and browser harnesses
~~~

## Development

~~~bash
npm install
npm run setup:env
npm run dev
~~~

The server requires `MONGODB_URI` and `MONGODB_DB` in its environment.

~~~bash
npm test
npm run build
~~~
