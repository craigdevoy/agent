import { createMatchingAgent } from '../src/core.ts';
import { createProviderRepository } from '../src/db/provider-repository.ts';
import { createLocalSqliteDatabase } from '../src/db/sqlite-executor.ts';
import { verifyGroundedReply } from '../src/guardrails.ts';
import { createHeuristicModelClient } from '../src/models/heuristic-client.ts';
import { createJevClassifier } from '../src/models/jev-classifier.ts';
import { createOpenAICompatibleClient } from '../src/models/openai-compatible.ts';
import { seedProviders } from '../src/seed-data.ts';
import type { AgentOutput, ModelClient } from '../src/types.ts';
import { GOLDEN_SCENARIOS, type EvalScenario } from './scenarios.ts';

function selectModelClient(useLive: boolean): { name: string; client: ModelClient } {
  if (useLive) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error('OPENAI_API_KEY is required when running evals with --live.');
    }
    const model = process.env.OPENAI_MODEL ?? 'gpt-4o-mini';
    return {
      name: `openai-compatible (${model})`,
      client: createOpenAICompatibleClient({
        apiKey,
        model,
        baseUrl: process.env.OPENAI_BASE_URL,
      }),
    };
  }
  return {
    name: 'heuristic-offline',
    client: createHeuristicModelClient(),
  };
}

interface ScenarioResult {
  scenario: EvalScenario;
  passed: boolean;
  failures: string[];
  finalOutput: AgentOutput;
  hallucinatedContact: boolean;
  clarificationTurns: number;
  totalLatencyMs: number;
}

async function run(): Promise<void> {
  const useLive = process.argv.includes('--live');
  const useJev = process.argv.includes('--jev') || (useLive && Boolean(process.env.TYPESAFE_API_KEY));
  const { name: modelName, client } = selectModelClient(useLive);

  const { db, executor } = createLocalSqliteDatabase();
  const repo = createProviderRepository(executor);
  await seedProviders(repo);

  const classifier = useJev
    ? (() => {
        const apiKey = process.env.TYPESAFE_API_KEY;
        if (!apiKey) {
          throw new Error('TYPESAFE_API_KEY is required when running evals with --jev.');
        }
        return createJevClassifier({
          apiKey,
          model: process.env.JEV_MODEL,
          baseUrl: process.env.TYPESAFE_BASE_URL,
        });
      })()
    : undefined;

  const agent = createMatchingAgent({ repo, model: client, classifier });
  const results: ScenarioResult[] = [];

  try {
    for (const scenario of GOLDEN_SCENARIOS) {
      const sessionId = `eval-${scenario.id}`;
      let lastOutput: AgentOutput | null = null;
      let totalLatencyMs = 0;

      for (const message of scenario.turns) {
        const output = await agent.handleMessage({ sessionId, message });
        totalLatencyMs += output.latencyMs;
        lastOutput = output;
      }

      if (!lastOutput) {
        throw new Error(`Scenario ${scenario.id} had no turns.`);
      }

      const failures: string[] = [];

      if (lastOutput.status !== scenario.expectedStatus) {
        failures.push(
          `Expected status "${scenario.expectedStatus}", got "${lastOutput.status}"`,
        );
      }

      if (
        scenario.expectedTopProviderId &&
        lastOutput.providers[0]?.id !== scenario.expectedTopProviderId
      ) {
        failures.push(
          `Expected top provider "${scenario.expectedTopProviderId}", got "${lastOutput.providers[0]?.id ?? 'none'}"`,
        );
      }

      if (scenario.expectedAnyProviderIds) {
        const returnedIds = new Set(lastOutput.providers.map((p) => p.id));
        const hasAny = scenario.expectedAnyProviderIds.some((id) => returnedIds.has(id));
        if (!hasAny) {
          failures.push(
            `Expected one of [${scenario.expectedAnyProviderIds.join(', ')}], got [${Array.from(returnedIds).join(', ')}]`,
          );
        }
      }

      if (scenario.forbiddenProviderIds) {
        const returnedIds = new Set(lastOutput.providers.map((p) => p.id));
        for (const forbidden of scenario.forbiddenProviderIds) {
          if (returnedIds.has(forbidden)) {
            failures.push(`Returned forbidden provider "${forbidden}"`);
          }
        }
      }

      if (
        scenario.maxClarificationTurns !== undefined &&
        lastOutput.turnCount > scenario.maxClarificationTurns
      ) {
        failures.push(
          `Clarification turns ${lastOutput.turnCount} exceeded max ${scenario.maxClarificationTurns}`,
        );
      }

      if (
        scenario.expectRelaxedSearch !== undefined &&
        lastOutput.relaxedSearchUsed !== scenario.expectRelaxedSearch
      ) {
        failures.push(
          `Expected relaxedSearchUsed=${scenario.expectRelaxedSearch}, got ${lastOutput.relaxedSearchUsed}`,
        );
      }

      let hallucinatedContact = false;
      if (lastOutput.status === 'matched') {
        const grounding = verifyGroundedReply(lastOutput.reply, lastOutput.providers);
        if (!grounding.valid) {
          hallucinatedContact = true;
          failures.push(`Grounding check failed: ${grounding.reasons.join('; ')}`);
        }
      }

      results.push({
        scenario,
        passed: failures.length === 0,
        failures,
        finalOutput: lastOutput,
        hallucinatedContact,
        clarificationTurns: lastOutput.turnCount,
        totalLatencyMs,
      });
    }
  } finally {
    db.close();
  }

  const passedCount = results.filter((r) => r.passed).length;
  const hallucinationCount = results.filter((r) => r.hallucinatedContact).length;
  const totalClarificationTurns = results.reduce((sum, r) => sum + r.clarificationTurns, 0);
  const latencies = results.map((r) => r.totalLatencyMs).sort((a, b) => a - b);
  const avgLatencyMs =
    latencies.reduce((sum, value) => sum + value, 0) / Math.max(1, latencies.length);
  const p95LatencyMs = latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * 0.95))] ?? 0;

  console.log(`Eval runner (${modelName}${classifier ? ' + jev' : ''})`);
  console.log(`Scenarios: ${passedCount}/${results.length} passed`);
  console.log(`Hallucinated contacts: ${hallucinationCount}`);
  console.log(
    `Clarification turns: total=${totalClarificationTurns}, avg=${(totalClarificationTurns / results.length).toFixed(2)}`,
  );
  console.log(
    `Latency: avg=${avgLatencyMs.toFixed(1)}ms, p95=${p95LatencyMs.toFixed(1)}ms`,
  );

  for (const r of results) {
    const marker = r.passed ? 'PASS' : 'FAIL';
    console.log(`[${marker}] ${r.scenario.id} (${r.totalLatencyMs}ms)`);
    if (!r.passed) {
      for (const failure of r.failures) {
        console.log(`  - ${failure}`);
      }
    }
  }

  if (passedCount < results.length || hallucinationCount > 0) {
    process.exitCode = 1;
  }
}

await run();
