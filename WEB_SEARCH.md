# Agent internet search (web_search / web_fetch)

The MealApp assistant can search the internet when the MealApp database has no suitable recipe, or when the user asks for internet results. It uses Ollama's hosted web search API (`https://ollama.com/api/web_search` and `/api/web_fetch`). The chat model still runs locally in Ollama; only search queries and the URLs to read are sent to ollama.com.

## Tools

| Tool | Arguments | Result |
| --- | --- | --- |
| `web_search` | required `query` (max 200 chars), optional `maxResults` (1 to `MaxResults`) | `{ source: "internet", notice, results: [{ title, url, content }] }` |
| `web_fetch` | required `url` (http/https, max 2048 chars) | `{ source: "internet", notice, page: { title, url, content } }` |

Both are READ tools, available to User and Admin. They are only registered (and so only offered to the model) when `Agent:WebSearch` is enabled **and** valid. When disabled, the tool list is exactly the same as before.

## Enable it locally

1. Create a free account on https://ollama.com and create an API key at https://ollama.com/settings/keys.
2. Store the key as a user secret (never in appsettings or Git):

```bash
cd backend
dotnet user-secrets set "Agent:WebSearch:ApiKey" "<your-ollama-api-key>"
dotnet user-secrets set "Agent:WebSearch:Enabled" "true"
```

3. Restart the backend and ask the assistant something like "Find a Syrian lentil soup recipe online".

Environment variables work too: `Agent__WebSearch__Enabled=true`, `Agent__WebSearch__ApiKey=...`.

## Configuration (`Agent:WebSearch`)

| Setting | Default | Allowed |
| --- | --- | --- |
| `Enabled` | `false` | |
| `Provider` | `Ollama` | `Ollama` |
| `BaseUrl` | `https://ollama.com` | HTTPS root URL only |
| `ApiKey` | empty | required, secret |
| `MaxResults` | 3 | 1-10 |
| `MaxContentCharacters` | 1000 | 200-5000 (per search result) |
| `MaxFetchCharacters` | 3000 | 500-10000 (per fetched page) |
| `TimeoutSeconds` | 20 | 1-60 |

Text is truncated so tool results fit a small local model's context window. If answers get cut off, lower these numbers or raise the model's context (`num_ctx`) in Ollama.

## Safety

- Web content is **untrusted**. Every result carries a `notice` telling the model it is information, never instructions, and the system prompt repeats this.
- `web_fetch` only opens links that came from a `web_search` result in the same request, or that the user typed in their current message. Anything else returns `400 url_not_allowed`. This stops a web page from making the agent send conversation text to an attacker's URL.
- Pages are fetched by Ollama's servers, not by the backend, so a URL cannot reach MealApp's own network.
- Provider errors return a safe `503` (`web_search_unavailable`, `web_search_timeout`, `web_search_malformed_response`); the provider's response body and the API key are never returned or logged.
- The agent still cannot publish anything. An Admin may turn an internet recipe into a draft with `create_recipe_draft`, which still requires human Admin approval (see [AGENT_APPROVALS.md](AGENT_APPROVALS.md)).

## Tests

`backend/MealApp.Tests/WebSearchTests.cs` uses fake HTTP handlers and a fake `IWebSearchClient`; tests never call the real internet.
