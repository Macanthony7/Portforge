# AI services

Your browser calls the AI service directly. Portforge has no server in between, so nobody running a copy of the site can see your key or your reports.

## Pick an API type

Settings offers two types: **OpenAI-compatible** and **Anthropic-compatible**. Each keeps its own base URL, key and model. Leave the base URL empty to use OpenAI or Anthropic themselves.

For another service, enter its base URL without `/chat/completions` or `/messages`. If you change the base URL, replace the key too: the saved key is sent to whatever address is set.

These OpenAI-compatible services accepted calls from web pages when checked in December 2026:

| Service | Base URL |
|---|---|
| Google Gemini | `https://generativelanguage.googleapis.com/v1beta/openai` |
| OpenRouter | `https://openrouter.ai/api/v1` |
| Groq | `https://api.groq.com/openai/v1` |
| Mistral | `https://api.mistral.ai/v1` |
| DeepSeek | `https://api.deepseek.com` |
| Z.ai (GLM) | `https://api.z.ai/api/paas/v4` |
| MiniMax | `https://api.minimax.io/v1` |

**NVIDIA NIM** and **Moonshot** block calls from web pages (CORS), so they cannot be used directly. OpenRouter offers many of the same models.

## Local models

Any local server with an OpenAI-compatible API works, and no key is needed. For Ollama, the base URL is `http://localhost:11434/v1`.

If you use a hosted copy of Portforge, tell Ollama to accept it by setting `OLLAMA_ORIGINS` to the site's address, then restart Ollama.
