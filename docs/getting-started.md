# Getting started

## Install

You need Node.js 20 or newer and a current browser.

```bash
git clone https://github.com/Macanthony7/Portforge.git
cd Portforge
npm install
npm run dev
```

Open <http://localhost:3000>. No `.env` file is needed.

## Connect an AI service

1. Open **Settings**.
2. Pick the **API type**, add a **base URL** if you use a service other than OpenAI or Anthropic, and paste your **API key**.
3. Press **Load models** and choose one, or type a model id.
4. Press **Test connection**. This sends one tiny request, which your service may bill.

[AI services](./llm-providers.md) lists base URLs for common services and covers local models.

## Write a report

1. On the dashboard, press **New project**. Give it a title, a template and a theme.
2. Answer the questions. Answers save as you type, so you can close the page and come back.
3. In the audit report, add a row per finding and press **Score** to open the CVSS calculator.
4. Press **Generate document**.
5. Edit the Markdown directly, or press **Rewrite** and say what to change. A rewrite replaces the whole document.

## Export

- **Markdown** downloads a `.md` file.
- **PDF** opens your browser's print window. Choose **Save as PDF**. If a dark theme prints on white, turn on **Background graphics** in that window.

## Troubleshooting

| Message | What to do |
|---|---|
| Could not reach … | Check the URL and your connection. The service may block calls from web pages: see [AI services](./llm-providers.md). |
| Error (401) | The key is wrong or expired. |
| Error (404) | The model id is wrong. Press **Load models**. |
| Error (429) | You hit a rate or spending limit with the service. |
| The end of this document is missing | The model reached its length limit. Ask for a shorter version, or finish it by hand. |
| Could not open or save your project | Leave the private window, or free some disk space. |
