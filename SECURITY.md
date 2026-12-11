# Security Policy

## Threat Model & Defensive Controls

StockShield operates under an **AI proposes, deterministic engine validates and decides** security boundary so untrusted text, audio transcripts, or LLM hallucinations cannot corrupt financial or procurement outputs.

### 1. API Request & Resource Limits
- **Bounded JSON & CSV Ingestion:** `readBoundedJson` (`src/lib/security/bodyLimit.ts`) enforces a hard `20_480`-byte (`20 KB`) request body limit via stream byte counting and cancels oversized streams inside `try/finally` (`413 Payload Too Large`).
- **Rate Limiting:** All compute and AI POST routes (`/api/analyze`, `/api/simulate`, `/api/what-if`, `/api/tts`) share `guardJsonPost` (`src/lib/security/simParams.ts`) with per-IP rate limiting (`60 req/min`, returning `429`).
- **Server-Only Secrets:** AI clients (`src/lib/ai/client.ts`, `src/lib/ai/tts.ts`) import `server-only`, read `process.env.GEMINI_API_KEY` solely on the server, and enforce request aborts (`AbortController` + `config.abortSignal`) on timeouts.

### 2. Prompt-Injection & Hallucination Guardrails
- **Pre-LLM Injection Filter:** `hasPromptInjection` (`src/lib/security/validatorHelpers.ts`) blocks classic instruction-override, role-hijack, and secret-exfiltration strings with `400 Bad Request` before calling Gemini.
- **Post-LLM Deterministic Clamping & Whitelisting:** `validateProposedShocks` rejects unknown `SKU` / `Supplier` / `Category` / `Customer` IDs, requires verbatim `evidenceQuote` substrings against the user's message, and clamps `delayDays` (`[0, 90]`) and `demandMultiplier` (`[0.5, 3.0]`).

### 3. Transport & Browser Security Headers
Configured in `next.config.ts`:
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Cross-Origin-Opener-Policy: same-origin`
- `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
- `Permissions-Policy: camera=(), microphone=(self), geolocation=()`
- `Cache-Control: no-store` on all dynamic API responses.

## Reporting a Vulnerability

Please open a private security advisory or contact the repository maintainer directly rather than filing a public issue with exploit payloads.
