# Life Paths — Server

Express API backend that calls an LLM to generate branching scenario futures. Supports Anthropic Claude, Ollama, and any OpenAI-compatible endpoint.

## Setup

```bash
npm install
```

Create a `.env` file in the **project root** (not in `/server`):

```bash
cp ../.env.example ../.env
```

Then edit `../.env` — see [Configuration](#configuration) below.

## Configuration

All settings go in the root `.env` file. The server supports two providers:

### Ollama / OpenAI-compatible (default in `.env.example`)

```env
LLM_PROVIDER=openai
LLM_BASE_URL=http://localhost:11434/v1
LLM_API_KEY=ollama
LLM_MODEL=llama3
```

Works with Ollama, LM Studio, vLLM, OpenRouter, or any OpenAI-compatible chat completions API. Set `LLM_BASE_URL` to your endpoint's `/v1` path.

For a proxy on a custom port (e.g. 11435):

```env
LLM_BASE_URL=http://localhost:11435/v1
```

### Anthropic Claude

```env
LLM_PROVIDER=anthropic
LLM_API_KEY=sk-ant-your-key-here
LLM_MODEL=claude-sonnet-4-20250514
```

Leave `LLM_BASE_URL` blank to use the default Anthropic API. `ANTHROPIC_API_KEY` is also accepted as a fallback for the api key.

### All variables

| Variable        | Default                          | Description                                     |
|-----------------|----------------------------------|-------------------------------------------------|
| `LLM_PROVIDER`  | `anthropic`                      | `"anthropic"` or `"openai"`                     |
| `LLM_BASE_URL`  | provider default                 | Custom API base URL                             |
| `LLM_API_KEY`   | —                                | API key (any string for Ollama)                 |
| `LLM_MODEL`     | `claude-sonnet-4-20250514` / `llama3` | Model name to use                          |
| `PORT`          | `3001`                           | Server listen port                              |

## Running

```bash
# From this directory
npm run dev

# Or from the project root (runs both server + client)
cd .. && npm run dev
```

The server starts on **http://localhost:3001** by default.

## API

### `GET /health`

Returns `{ "status": "ok" }`.

### `POST /api/generate-branches`

Generates 4 branching scenario futures from a given situation.

**Request body:**

```json
{
  "currentScenario": "I'm considering leaving my job to start a company",
  "ancestors": ["Previous context step 1", "Previous context step 2"],
  "depth": 1
}
```

| Field             | Type       | Required | Description                                    |
|-------------------|------------|----------|------------------------------------------------|
| `currentScenario` | `string`   | Yes      | The current situation to branch from           |
| `ancestors`       | `string[]` | No       | Ancestor context chain for narrative coherence  |
| `depth`           | `number`   | No       | Current depth in the tree (max 5)              |

**Response:**

```json
{
  "branches": [
    {
      "summary": "Short label (< 10 words)",
      "content": "2-3 sentence description of what unfolds.",
      "probability": "likely",
      "sentiment": "positive"
    }
  ]
}
```

## Logs

```
Server running on http://localhost:3001
LLM: openai / llama3
    base URL: http://localhost:11435/v1
Generating branches at depth 1 for: "I'm considering leaving my job…"
LLM responded in 2841ms with 4 branches
POST /api/generate-branches → 200 (2850ms)
```

## Troubleshooting

| Symptom                        | Cause                              | Fix                                               |
|--------------------------------|------------------------------------|----------------------------------------------------|
| Server exits on startup        | Missing API key (anthropic)        | Set `LLM_API_KEY` in `.env`                        |
| Request hangs                  | Wrong base URL or model not pulled | Check `LLM_BASE_URL`; for Ollama run `ollama pull <model>` |
| Connection refused             | LLM server not running             | Start Ollama / your proxy first                    |
| 500 with JSON parse error      | Model returned non-JSON            | Try a more capable model, or retry                 |
| 400 `currentScenario required` | Missing request body               | Ensure `Content-Type: application/json` is set     |
