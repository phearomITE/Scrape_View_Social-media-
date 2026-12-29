# Gemini marketing analysis

The Marketing Analysis page has a Generate Khmer analysis button. It sends the current selected sample (up to 80 videos) to Google Gemini through the Worker. No API key is included in browser assets.

## Activate

Revoke any key previously shared in chat. Create a replacement in Google AI Studio. From this project folder run:

```
npx wrangler secret put GEMINI_API_KEY
```

Paste the replacement only into Wrangler's secret prompt. Do not paste it in chat, put it in wrangler.jsonc, or commit it. This command updates the deployed Worker.

The configured Worker is `dashboard`. The default model is `gemini-3.5-flash-lite`; override `GEMINI_MODEL` with a supported model identifier in Worker environment variables if required by your account.

The production secret has been configured. A live report request returned HTTP 200 with Khmer text using the default model. Gemini 3.8 Flash previously returned provider 503 UNAVAILABLE for generation, so the integration uses Flash-Lite.

GET `/api/content-pulse/marketing-analysis` reports whether the secret is configured; it never returns the key. Configuration status alone does not prove that the account has model access or quota. Verify generation in Marketing Analysis after setup.

GET `/api/content-pulse/marketing-analysis?check=1` additionally checks the configured model metadata endpoint. A successful check proves metadata access only; use report generation to verify inference access. Provider 503 errors are temporary availability errors; 429 indicates a provider quota/rate limit or the workspace cooldown.

## Scope and limits

- On-demand only. No automatic generation on navigation or metric refresh.
- One report request per workspace per minute per Worker isolate; this is a best-effort cooldown, not a global spending limit. Set provider quotas for a strict budget.
- Input includes page, brand, activity, source, platform, page type, and recorded views. URLs and footage are not submitted.
- The response is plain text displayed with HTML escaping. It is discarded from display when the input selection changes and is not persisted.
- The prompt requires Khmer, separates observed evidence from recommendations, and prohibits invented audience or creative claims.
- This project currently permits a shared default admin workspace without login. Requests share its identity and cooldown; visitor-level attribution requires authenticated access.

API documentation: https://ai.google.dev/api/generate-content
