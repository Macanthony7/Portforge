# Portforge Cyber

Write penetration test reports, CTF write-ups and lab walkthroughs in your browser, with help from the AI service of your choice.

Portforge is a static website. There are no accounts, no database and no Portforge server:

- **Projects** stay in your browser (IndexedDB).
- **API keys** stay in your browser (`localStorage`) and are sent only to the AI service you pick.
- **Report text** goes straight from your browser to that AI service when you press Generate or Rewrite, and nowhere else.

## Features

- Guided questionnaires for a vulnerability audit report, a CTF write-up and a security lab. Answers save as you type.
- Bring your own key for any OpenAI-compatible or Anthropic-compatible service. See [AI services](docs/llm-providers.md).
- A CVSS v3.1 calculator built into the audit report questionnaire. See [CVSS](docs/cvss-calculator.md).
- Three report themes, used in the preview and in the PDF.
- Export to Markdown or PDF.

## Run it on your machine

You need Node.js 20 or newer.

```bash
git clone https://github.com/Macanthony7/Portforge.git
cd Portforge
npm install
npm run dev
```

Open <http://localhost:3000>, go to **Settings**, pick an API type, paste your key and press **Test connection**.

## Host it

```bash
npm run build
```

This writes the whole site to `out/`. Upload that folder to any static host, such as Cloudflare Pages, Netlify or Vercel. Build command: `npm run build`. Output folder: `out`. There are no environment variables to set.

The site expects to live at the root of a domain. To serve it from a sub-path, as GitHub Pages project sites do, set [`basePath`](https://nextjs.org/docs/app/api-reference/config/next-config-js/basePath) in `next.config.ts`.

## Good to know

- Clearing your browser's site data deletes your projects and keys. Export anything you need to keep.
- Projects do not sync between browsers or devices.
- Anyone who can use your browser profile can read a saved key. Set a spending limit with your AI service, and clear your keys on shared computers.
- Before you send client data to an AI service, check that your engagement allows it. A local model keeps everything on your machine.
- AI makes mistakes. Read the report before you send it.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Static site in `out/` |
| `npm start` | Serves `out/` locally |
| `npm run lint` | ESLint |
| `npm test` | Tests for scoring, streaming and prompts (Node 22.18+) |

## Contributing

See the [contributing guide](docs/contributing.md). Bugs and ideas go in [GitHub Issues](https://github.com/Macanthony7/Portforge/issues).

## License

MIT
