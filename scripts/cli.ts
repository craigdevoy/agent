import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { createMatchingAgent } from '../src/core.ts';
import { createProviderRepository } from '../src/db/provider-repository.ts';
import { createLocalSqliteDatabase } from '../src/db/sqlite-executor.ts';
import { formatUnmatchedDemandReport } from '../src/ingestion.ts';
import { createHeuristicModelClient } from '../src/models/heuristic-client.ts';
import { createJevClassifier } from '../src/models/jev-classifier.ts';
import { createOpenAICompatibleClient } from '../src/models/openai-compatible.ts';
import { seedProviders } from '../src/seed-data.ts';

function parseArgs(argv: string[]): {
  useLive: boolean;
  useJev: boolean;
  showUnmatched: boolean;
  sessionId: string;
  message: string | null;
} {
  let useLive = false;
  let useJev = false;
  let showUnmatched = false;
  let sessionId = 'cli-session';
  const textParts: string[] = [];

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--live') {
      useLive = true;
    } else if (arg === '--jev') {
      useJev = true;
    } else if (arg === '--unmatched') {
      showUnmatched = true;
    } else if (arg === '--session' && argv[i + 1]) {
      sessionId = argv[i + 1];
      i += 1;
    } else {
      textParts.push(arg);
    }
  }

  return {
    useLive,
    useJev,
    showUnmatched,
    sessionId,
    message: textParts.length > 0 ? textParts.join(' ').trim() : null,
  };
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const { db, executor } = createLocalSqliteDatabase();
  const repo = createProviderRepository(executor);
  await seedProviders(repo);

  const model =
    args.useLive && process.env.OPENAI_API_KEY
      ? createOpenAICompatibleClient({
          apiKey: process.env.OPENAI_API_KEY,
          model: process.env.OPENAI_MODEL,
          baseUrl: process.env.OPENAI_BASE_URL,
        })
      : createHeuristicModelClient();

  const classifier =
    (args.useJev || args.useLive) && process.env.TYPESAFE_API_KEY
      ? createJevClassifier({
          apiKey: process.env.TYPESAFE_API_KEY,
          model: process.env.JEV_MODEL,
          baseUrl: process.env.TYPESAFE_BASE_URL,
        })
      : undefined;

  const agent = createMatchingAgent({ repo, model, classifier });

  try {
    if (args.message) {
      const result = await agent.handleMessage({
        sessionId: args.sessionId,
        message: args.message,
      });
      console.log(result.reply);
      console.log('');
      console.log(
        JSON.stringify(
          {
            status: result.status,
            sessionId: result.sessionId,
            providerIds: result.providers.map((p) => p.id),
            extractedRequest: result.extractedRequest,
            relaxedSearchUsed: result.relaxedSearchUsed,
            latencyMs: result.latencyMs,
          },
          null,
          2,
        ),
      );
      if (args.showUnmatched) {
        const unmet = await repo.getUnmatchedDemandSummary();
        console.log('\nUnmatched demand:\n' + formatUnmatchedDemandReport(unmet));
      }
      return;
    }

    const rl = createInterface({ input, output });
    console.log('Provider matching agent CLI (type "exit" to quit, "/unmatched" for unmet demand)');

    try {
      while (true) {
        const line = (await rl.question('\nCustomer > ')).trim();
        if (!line || line.toLowerCase() === 'exit' || line.toLowerCase() === 'quit') {
          break;
        }
        if (line === '/unmatched') {
          const unmet = await repo.getUnmatchedDemandSummary();
          console.log(formatUnmatchedDemandReport(unmet));
          continue;
        }

        const result = await agent.handleMessage({
          sessionId: args.sessionId,
          message: line,
        });
        console.log(`\nAgent [${result.status}, ${result.latencyMs}ms] >\n${result.reply}`);
      }
    } finally {
      rl.close();
    }
  } finally {
    db.close();
  }
}

await main();
