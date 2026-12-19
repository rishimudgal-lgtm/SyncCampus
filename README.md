<div align="center">
  <img src="public/favicon.svg" width="64" height="64" alt="SyncCampus logo" />
  <h1>SyncCampus Studio</h1>
  <p>A collaborative workspace for diagrams, documents, and shared decisions.</p>
  <p><strong>React 18 · TypeScript · Vite · Tailwind CSS · Zustand · MongoDB</strong></p>
</div>

---

## Studio preview

![SyncCampus canvas with styled shapes, connectors, and the property inspector](assets/preview/canvas-studio.png)

<table>
  <tr>
    <td width="50%"><img src="assets/preview/project-library.png" alt="Project library and new project form" /><br /><sub>Project library</sub></td>
    <td width="50%"><img src="assets/preview/account-sign-in.png" alt="Dark theme sign-in screen" /><br /><sub>Account sign-in</sub></td>
  </tr>
</table>

## What you can do

- **Design on a canvas** with shapes, text, sticky notes, frames, styled connectors, pan, zoom, a mini-map, and an inspector for colors and geometry.
- **Write alongside the canvas** in Document Studio. Edit blocks or Markdown, use slash commands, browse the outline, and open local Markdown, text, code, or PDF files.
- **Connect notes and diagrams** by pinning a document excerpt to a linked canvas note or inserting a live reference to a canvas object into the document.
- **Start quickly** with blank, product studio, system architecture, sprint board, user flow, and mind-map templates.
- **Navigate quickly** with the command palette, keyboard shortcuts, and presentation mode for named frames.
- **Save and share** private projects with autosave, revision-aware synchronization, and password-protected view-only or editable links.
- **Export** workspace JSON backups, canvas SVG or PNG, and Markdown. Use the browser print dialog to save document notes as PDF.

## Getting started

### Requirements

- Node.js **22.13 or newer** and npm
- A MongoDB Atlas cluster or compatible MongoDB deployment

### Run locally

From Windows Command Prompt

~~~cmd
cd /d C:\SyncCampus
npm install
npm run setup:env
notepad .env.local
~~~

The setup command creates `.env.local` from the example only if it does not already exist. In PowerShell, use `cd C:\SyncCampus` for the first command.

Set your own values in `.env.local`

~~~dotenv
MONGODB_URI=mongodb+srv://USERNAME:ENCODED_PASSWORD@YOUR_CLUSTER.mongodb.net/?retryWrites=true&w=majority
MONGODB_DB=sync_campus
~~~

Then start the studio

~~~cmd
npm run dev
~~~

Open the URL printed by Vite. Visit `/api/studio` on the same origin to check the database connection. A successful response is `{"ok":true}`. Create an account, save a project, and refresh to confirm persistence.

## MongoDB Atlas setup

1. Create a project and cluster in [MongoDB Atlas](https://www.mongodb.com/atlas). The free tier is suitable for initial development where available.
2. In **Database Access**, create a database user with a strong password and `readWrite` access to the `sync_campus` database.
3. In **Network Access**, allow your current public IP for local development. For Vercel, configure networking that permits its outbound connections. A temporary `0.0.0.0/0` rule permits connection attempts from anywhere. Prefer restricted networking for production.
4. Choose **Connect → Drivers → Node.js** and copy the connection string. URL-encode special characters in the credentials.
5. Put the URI in `MONGODB_URI` and the database name in `MONGODB_DB`. The application creates collections and indexes on first connection.

See the [Atlas connection guide](https://www.mongodb.com/docs/atlas/driver-connection/) for current settings.

> **Keep the URI private.** Never commit `.env.local` or put database credentials in a `VITE_` variable. Database credentials are separate from SyncCampus account passwords.

## Deploy to Vercel

1. Create a GitHub repository and push this project. Check `git status` before committing. The ignore file excludes environment files, dependencies, local data, and original screenshots containing browser chrome.
2. In Vercel, choose **Add New → Project**, import the repository, and select **Vite**.
3. Use the project root, `npm run build` as the build command, and `dist` as the output directory. The included `vercel.json` supplies the defaults.
4. Add these **server-side** variables in **Settings → Environment Variables** for Production.

   | Variable | Value |
   | --- | --- |
   | `MONGODB_URI` | Your complete Atlas connection string |
   | `MONGODB_DB` | `sync_campus` |

5. Deploy. If you change environment variables, redeploy. Use a separate database for Preview deployments if you enable them.
6. Visit `https://YOUR_PROJECT.vercel.app/api/studio`. Test signup, project creation, autosave, and both share modes in a private browser window.

The API runs as a [Vercel Node.js Function](https://vercel.com/docs/functions/runtimes/node-js). See [Vercel environment variables](https://vercel.com/docs/environment-variables) for deployment details.

### First Git push

If the folder has not been initialized as a Git repository

~~~cmd
git init
git add .
git status
git commit -m "Initialize SyncCampus Studio"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
git push -u origin main
~~~

Review the staged files before committing. Do not upload credentials or database backups.

## Using the studio

| Action | Shortcut |
| --- | --- |
| Command palette | Ctrl / ⌘ + K |
| Select / hand | V / H |
| Shape / sticky note / text | R / S / T |
| Connector / frame | A / F |
| Pan | Space + drag or middle-mouse drag |
| Zoom | Ctrl / ⌘ + scroll |
| Copy / paste / duplicate canvas object | Ctrl / ⌘ + C / V / D |
| Undo / redo | Ctrl / ⌘ + Z / Ctrl / ⌘ + Shift + Z |
| Presentation navigation | Left / right arrows, Esc to exit |

Select an object to edit its properties. Use **Share** to create or revoke a password-protected link and export the canvas or workspace. Send the password separately. View-only links cannot save, and editable links can modify only the shared project.

In Document Studio, use the pencil to edit Markdown. Enter a slash command such as `/h1`, `/h2`, `/checklist`, `/code`, `/callout`, or `/table` and press Enter or Space. Select a block and choose **Pin** to create a linked canvas note. Use the image button to insert a live reference to the selected canvas object.

Local PDFs open in the browser's PDF viewer. Page and zoom controls depend on browser PDF support. PDF files remain on the local device. Paste a snippet into the viewer's notes field to add it to the shared document.

## Architecture

~~~text
src/
  components/       Studio shell, canvas, document editor, dialogs
  data/             Starter content and project templates
  lib/              API client, synchronization, Markdown and exports
  store/            Zustand workspace and project state
  types/            Shared workspace types
server/
  handler.ts        Auth, project and share API
  repository.ts     MongoDB connection, indexes and persistence
  security.ts       Password hashing and token helpers
  validation.ts     Workspace validation
api/
  studio.ts         Vercel Function entry point
assets/preview/     README screenshots
scripts/            Local setup and legacy export helpers
tests/              API and browser test harnesses
~~~

The Vite development server mounts the same API handler used by Vercel. Project saves use revision checks and merge independent edits after conflicts. Active projects refresh every 2.5 seconds.

## Security and operational notes

- Passwords are salted and hashed with scrypt. Sessions use random tokens stored as hashes. Account cookies are HttpOnly and Secure on HTTPS.
- Project access is scoped to the owner or an authorized share. Links expire after 30 days, and unlocked guest sessions last at most 12 hours.
- Save the recovery code shown at signup in a password manager. Password reset requires that code and invalidates existing sessions.
- Email ownership verification, email recovery and MFA are not configured. Add verified-email authentication and abuse monitoring before a broad public launch.
- Polling consumes Vercel and MongoDB resources. Review usage and costs before inviting a large team.
- Workspace payloads are limited to 3.5 MB. Use JSON export for backups.

## Verification

~~~cmd
npx vitest run
npx tsc --noEmit
npm run build
~~~

Tests cover workspace behavior, authorization, sharing, recovery, and revision conflicts using an in-memory repository. The browser harness can be run against the local Vite server with `node scripts/smoke-browser.mjs http://localhost:5173/tests/canvas-harness.html` on Windows with Edge installed.

## Troubleshooting

- **503 at `/api/studio`** — Check the URI, Atlas database user permissions, network access, and cluster status. Restart Vite or redeploy after changing environment variables.
- **Works locally but not on Vercel** — Check the environment variable scope and Atlas network rules for Vercel's outbound connections.
- **Cannot unlock a link** — Check the password and ask the owner whether the link expired or was revoked.
- **Lost recovery code** — There is no email-based reset. Establish a secure administrator recovery process before changing credentials.

## Existing backups

Import a `.synccampus.json` backup through **Projects → Import backup**. Imports create new projects owned by the current account. Previous Supabase accounts and passwords do not migrate automatically.

For an older SQLite database, stop the old server and back up the database and WAL files before running

~~~cmd
node scripts/export-legacy.mjs data/synccampus.sqlite data/synccampus-export.json
~~~

The exporter reads the database without modifying it and refuses to overwrite the output.
