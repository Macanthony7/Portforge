# Contributing

## Set up

```bash
npm install
npm run dev
```

## How it fits together

Portforge is a static Next.js export. Everything runs in the browser, and the only network calls go to the AI service the user picked. Please keep it that way: no server routes, no analytics, no shared keys.

| Path | Purpose |
|---|---|
| `src/app/` | Pages: landing, dashboard, new project, settings, project editor (`/project?id=…`) |
| `src/lib/db.ts` | All IndexedDB access |
| `src/lib/llm/` | API types and saved settings, request formats, streaming client |
| `src/lib/prompts/` | Prompt text |
| `src/lib/templates/` | Report templates and themes |
| `src/lib/cvss/` | CVSS v3.1 scoring |
| `src/app/globals.css` | Theme colours and print (PDF) styles |

## Common changes

- **Template:** add an entry to `TEMPLATES`. It appears in the new project page by itself.
- **Theme:** add an entry to `DESIGN_THEMES` and a matching `[data-theme='…']` block in `globals.css`. The first preview colour is the PDF page colour, so keep it equal to `--md-bg`.

## Before you open a pull request

```bash
npm run lint
npx tsc --noEmit
npm test
npm run build
```

Branch from `main` and keep each pull request to one change. Never commit API keys or client data.
