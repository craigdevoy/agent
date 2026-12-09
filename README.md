# Home service trades matching agent

A channel-agnostic AI agent that takes a customer request for a home service trade, searches a Cloudflare D1 provider directory, and returns verified contact details for the best matching active provider.

Built from first principles in TypeScript with zero external runtime dependencies. Runs in Cloudflare Workers (D1 + Workers AI, OpenAI-compatible models, and optional TypeSafe Jev classification) and locally on Node 22+ using `node:sqlite`.

## How it works

1. **Stacked safety and triage gate (`src/safety.ts` + `src/models/jev-classifier.ts`).**
   - **Layer 1 (0ms deterministic floor):** Local rules in `src/safety.ts` and `src/guardrails.ts` immediately catch obvious gas leaks, active electrical fires, downed power lines, carbon monoxide alarms, live-water shocks, and prompt injection without waiting on any network call.
   - **Layer 2 (optional calibrated classifier via TypeSafe Jev):** When configured, `createJevClassifier` sends one `POST https://api.typesafe.ai/v1/systemone` call asking four typed questions (`is_life_safety`, `is_emergency`, `is_prompt_injection` as `Noul` 0..1 probabilities, plus `service_category` as a `Choice` with confidence). This catches subtle phrasing regex misses (such as `"weird sulfur odor near the heater and feeling dizzy"`) and classifies emergency vs standard dispatch with tunable thresholds. If Jev times out or errors, the agent degrades safely to Layer 1 plus the extraction model.
2. **Intent extraction (`src/models/`).** Extracts open-ended fields (`location`, `jobKeywords`, `summary`, plus fallback `serviceCategory` and `urgency`) using strict JSON schema output, merged with any high-confidence Jev signals.
3. **Clarification loop (`src/core.ts`).** Requires a service and a location before searching. Stores partial state in D1 `sessions` with a TTL and caps follow-up questions at 2 turns.
4. **Structured + lexical RAG (`src/db/provider-repository.ts`).** Runs parameterized SQL queries against Cloudflare D1 to enforce `status = 'active'`, area coverage (`postcode`, `suburb`, `city`, `region`), and `emergency_available = 1` for urgent requests. Uses SQLite FTS5 (`porter unicode61` stemmer and `bm25()`) for fuzzy job wording. Ranks matches deterministically and returns the top 1 to 3 providers.
5. **Grounded reply and contact verification (`src/guardrails.ts`).** Drafts the response from only the matched public D1 rows (excluding internal `notes`). Code verifies every phone number, email, and URL in the outgoing text against the queried rows and falls back to a deterministic contact block if the model alters or invents any detail.
6. **Observability (`match_logs`).** Records outcomes (`matched`, `needs_info`, `no_match`, `safety_alert`), matched provider IDs, and latency so operators can track unmet demand by trade and area.

## Project layout

- `src/core.ts`: Channel-agnostic matching engine (`createMatchingAgent`).
- `src/types.ts`: Shared input, output, repository, classifier, and model interfaces.
- `src/db/d1-executor.ts`: Cloudflare D1 adapter.
- `src/db/sqlite-executor.ts`: Local `node:sqlite` adapter for tests, evals, and CLI runs.
- `src/db/provider-repository.ts`: Parameterized SQL + FTS5 search, ranking, sessions, and match logs.
- `src/models/`: `jev-classifier.ts` (TypeSafe System One over `fetch`), `workers-ai.ts`, `openai-compatible.ts`, and offline `heuristic-client.ts`.
- `src/safety.ts`, `src/guardrails.ts`: Deterministic life-safety floor, prompt-injection checks, and contact grounding verification.
- `src/ingestion.ts`: CSV provider import and unmatched demand reporting.
- `migrations/0001_initial_schema.sql`: D1 schema and FTS5 sync triggers.
- `migrations/seed.sql`: 25 sample home service providers generated from `src/seed-data.ts`.
- `tests/`: Unit and integration tests using `node:test`.
- `evals/`: 24 golden scenarios tracking match accuracy, hallucinations, clarification turns, and latency.
- `scripts/cli.ts`: Local single-shot and interactive terminal runner.

## Requirements

- Node.js 22.12+ (tested on Node 24 with native TypeScript execution and `node:sqlite`)
- Optional: `TYPESAFE_API_KEY` for TypeSafe Jev classification, `OPENAI_API_KEY` for live OpenAI-compatible extraction/drafting, or Cloudflare Wrangler for deploying D1 migrations

## Quick start

```bash
# Run unit and integration tests (27 tests)
npm test

# Run the 24-scenario eval suite offline
npm run eval

# Run evals with TypeSafe Jev stacked on top of safety.ts
TYPESAFE_API_KEY=... npm run eval -- --jev

# Run evals with both Jev and a live OpenAI-compatible model
TYPESAFE_API_KEY=... OPENAI_API_KEY=... npm run eval -- --live

# Try a single customer request in the CLI
npm run cli -- "burst pipe in Bondi 2026 urgently"

# Try the CLI with live Jev classification
TYPESAFE_API_KEY=... npm run cli -- --jev "water gushing across my kitchen floor in Bondi"

# Start an interactive multi-turn CLI session
npm run cli

# Regenerate migrations/seed.sql from src/seed-data.ts
npm run seed-sql
```

## Using in a Cloudflare Worker

```ts
import {
  createD1Executor,
  createJevClassifier,
  createMatchingAgent,
  createProviderRepository,
  createWorkersAIClient,
} from './src/index.ts';

const repo = createProviderRepository(createD1Executor(env.DB));
const model = createWorkersAIClient({ ai: env.AI });
const classifier = createJevClassifier({
  apiKey: env.TYPESAFE_API_KEY,
  model: 'jev-latest',
});

const agent = createMatchingAgent({
  repo,
  model,
  classifier,
  config: {
    classifierThresholds: {
      lifeSafety: 0.75,
      emergency: 0.7,
      promptInjection: 0.8,
      categoryConfidence: 0.6,
    },
  },
});

const result = await agent.handleMessage({
  sessionId: 'customer-thread-123',
  message: 'Blocked toilet in Bondi 2026, need someone today',
});
```

Swap `createWorkersAIClient` for `createOpenAICompatibleClient({ apiKey, model, baseUrl })` to use OpenAI, OpenRouter, or Cloudflare AI Gateway.

## Provisioning Cloudflare D1

```bash
npx wrangler d1 create agent-providers
# Copy the returned database_id into wrangler.jsonc
npx wrangler d1 migrations apply DB --local
npx wrangler d1 execute DB --local --file=./migrations/seed.sql
```
