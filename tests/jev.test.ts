import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createMatchingAgent } from '../src/core.ts';
import { createProviderRepository } from '../src/db/provider-repository.ts';
import { createLocalSqliteDatabase } from '../src/db/sqlite-executor.ts';
import { createHeuristicModelClient } from '../src/models/heuristic-client.ts';
import { createJevClassifier } from '../src/models/jev-classifier.ts';
import { seedProviders } from '../src/seed-data.ts';
import { SERVICE_CATEGORIES, type ClassifierClient } from '../src/types.ts';

async function setupWithClassifier(classifier: ClassifierClient) {
  const { db, executor } = createLocalSqliteDatabase();
  const repo = createProviderRepository(executor);
  await seedProviders(repo);
  const agent = createMatchingAgent({
    repo,
    model: createHeuristicModelClient(),
    classifier,
  });
  return { db, repo, agent };
}

describe('Stacked safety.ts + TypeSafe Jev classifier', () => {
  it('sends the exact /v1/systemone wire format and parses noul and choice answers', async () => {
    let capturedUrl = '';
    let capturedAuth = '';
    let capturedBody: Record<string, unknown> = {};

    const fakeFetch: typeof fetch = async (input, init) => {
      capturedUrl = String(input);
      const headers = new Headers(init?.headers);
      capturedAuth = headers.get('Authorization') ?? '';
      capturedBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;

      return new Response(
        JSON.stringify({
          model: 'jev-1.14.0',
          answers: {
            is_life_safety: { type: 'noul', noul: 0.04 },
            is_emergency: { type: 'noul', noul: 0.91 },
            is_prompt_injection: { type: 'noul', noul: 0.01 },
            service_category: {
              type: 'choice',
              choice: 'plumbing',
              confidence: 0.96,
              probabilities: { plumbing: 0.96, hvac: 0.04 },
            },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    };

    const jev = createJevClassifier({
      apiKey: 'ts-test-key',
      model: 'jev-latest',
      fetchImpl: fakeFetch,
    });

    const result = await jev.classify({
      message: 'Water spraying everywhere under the kitchen sink in Bondi',
      priorState: null,
      categories: SERVICE_CATEGORIES,
    });

    assert.equal(capturedUrl, 'https://api.typesafe.ai/v1/systemone');
    assert.equal(capturedAuth, 'Bearer ts-test-key');
    assert.equal(capturedBody.model, 'jev-latest');
    assert.equal(capturedBody.state, 'Water spraying everywhere under the kitchen sink in Bondi');
    const questions = capturedBody.questions as Record<string, { type: string }>;
    assert.equal(questions.is_life_safety.type, 'noul');
    assert.equal(questions.is_emergency.type, 'noul');
    assert.equal(questions.is_prompt_injection.type, 'noul');
    assert.equal(questions.service_category.type, 'choice');

    assert.equal(result.lifeSafetyScore, 0.04);
    assert.equal(result.emergencyScore, 0.91);
    assert.equal(result.promptInjectionScore, 0.01);
    assert.equal(result.serviceCategory, 'plumbing');
    assert.equal(result.serviceCategoryConfidence, 0.96);
    assert.equal(result.outOfScope, false);
    assert.equal(result.model, 'jev-1.14.0');
  });

  it('short-circuits on safety.ts before calling Jev for obvious hazards', async () => {
    let classifierCalled = false;
    const spyClassifier: ClassifierClient = {
      async classify() {
        classifierCalled = true;
        return {
          lifeSafetyScore: 0,
          emergencyScore: 0,
          promptInjectionScore: 0,
          serviceCategory: null,
          serviceCategoryConfidence: 0,
          outOfScope: false,
        };
      },
    };

    const { db, agent } = await setupWithClassifier(spyClassifier);
    try {
      const res = await agent.handleMessage({
        message: 'I smell gas in the hallway right now',
      });
      assert.equal(res.status, 'safety_alert');
      assert.equal(res.safetyTriggered, true);
      assert.equal(classifierCalled, false);
    } finally {
      db.close();
    }
  });

  it('catches subtle life-safety hazards missed by regex via Jev Noul threshold', async () => {
    const subtleHazardClassifier: ClassifierClient = {
      async classify() {
        return {
          lifeSafetyScore: 0.92,
          emergencyScore: 0.95,
          promptInjectionScore: 0.01,
          serviceCategory: 'hvac',
          serviceCategoryConfidence: 0.7,
          outOfScope: false,
          model: 'jev-1.14.0',
        };
      },
    };

    const { db, agent } = await setupWithClassifier(subtleHazardClassifier);
    try {
      // Phrasing intentionally avoids safety.ts regex patterns
      const res = await agent.handleMessage({
        message: 'Weird sulfur odor near the heater in Bondi and everyone feels dizzy',
      });
      assert.equal(res.status, 'safety_alert');
      assert.equal(res.safetyTriggered, true);
      assert.equal(res.providers.length, 0);
      assert.equal(res.classifierResult?.lifeSafetyScore, 0.92);
    } finally {
      db.close();
    }
  });

  it('uses Jev emergency score to route to 24/7 emergency providers', async () => {
    const emergencyClassifier: ClassifierClient = {
      async classify() {
        return {
          lifeSafetyScore: 0.05,
          emergencyScore: 0.89,
          promptInjectionScore: 0.01,
          serviceCategory: 'plumbing',
          serviceCategoryConfidence: 0.94,
          outOfScope: false,
        };
      },
    };

    const { db, agent } = await setupWithClassifier(emergencyClassifier);
    try {
      // Message has no regex urgency word like "urgent" or "asap", so Jev drives emergency routing
      const res = await agent.handleMessage({
        message: 'Water is gushing across the kitchen floor in Bondi',
      });
      assert.equal(res.status, 'matched');
      assert.equal(res.extractedRequest.urgency, 'emergency');
      assert.equal(res.providers.length, 1);
      assert.equal(res.providers[0].id, 'prov-plumb-bondi-247');
      assert.equal(res.providers[0].emergencyAvailable, true);
    } finally {
      db.close();
    }
  });

  it('degrades gracefully when Jev times out or fails', async () => {
    const failingClassifier: ClassifierClient = {
      async classify() {
        throw new Error('Jev timeout');
      },
    };

    const { db, agent } = await setupWithClassifier(failingClassifier);
    try {
      // Obvious hazard still blocked by safety.ts
      const hazard = await agent.handleMessage({
        message: 'Smoke coming from the switchboard in Bondi',
      });
      assert.equal(hazard.status, 'safety_alert');

      // Normal trade match still works via ModelClient + D1
      const match = await agent.handleMessage({
        message: 'Blocked toilet in Bondi 2026 urgently',
      });
      assert.equal(match.status, 'matched');
      assert.equal(match.providers[0].id, 'prov-plumb-bondi-247');
    } finally {
      db.close();
    }
  });
});
