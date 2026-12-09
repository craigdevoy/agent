import {
  detectPromptInjection,
  formatVerifiedProviderReply,
  verifyGroundedReply,
} from './guardrails.ts';
import { checkLifeSafety } from './safety.ts';
import {
  SERVICE_CATEGORIES,
  type AgentInput,
  type AgentOutput,
  type ExtractedRequest,
  type MissingField,
  type ModelClient,
  type ProviderRepository,
  type RankedProvider,
} from './types.ts';

export interface MatchingAgentConfig {
  maxClarificationTurns?: number;
  maxProviders?: number;
  sessionTtlMinutes?: number;
  fallbackContactMessage?: string;
  suburbToRegionMap?: Record<string, string[]>;
}

const DEFAULT_SUBURB_TO_REGION: Record<string, string[]> = {
  bondi: ['eastern suburbs', 'sydney'],
  'bondi beach': ['eastern suburbs', 'sydney'],
  '2026': ['bondi', 'eastern suburbs', 'sydney'],
  randwick: ['eastern suburbs', 'sydney'],
  coogee: ['eastern suburbs', 'sydney'],
  newtown: ['inner west', 'sydney'],
  '2042': ['newtown', 'inner west', 'sydney'],
  marrickville: ['inner west', 'sydney'],
  'surry hills': ['sydney'],
  '2010': ['surry hills', 'sydney'],
  'sydney cbd': ['sydney'],
  '2000': ['sydney'],
  chatswood: ['north shore', 'sydney'],
  '2067': ['chatswood', 'north shore', 'sydney'],
  'north sydney': ['north shore', 'sydney'],
  parramatta: ['western sydney', 'sydney'],
  '2150': ['parramatta', 'western sydney', 'sydney'],
  fitzroy: ['melbourne'],
  '3065': ['fitzroy', 'melbourne'],
  richmond: ['melbourne'],
  carlton: ['melbourne'],
  southbank: ['melbourne'],
  '3006': ['southbank', 'melbourne'],
  'st kilda': ['melbourne'],
  '3182': ['st kilda', 'melbourne'],
  'new farm': ['brisbane'],
  '4005': ['new farm', 'brisbane'],
  '4000': ['brisbane'],
  fremantle: ['perth'],
  '6000': ['perth'],
  '5000': ['adelaide'],
};

function mergeRequests(
  prior: ExtractedRequest | null,
  current: ExtractedRequest,
): ExtractedRequest {
  const serviceCategory = current.serviceCategory ?? prior?.serviceCategory ?? null;
  const location = current.location ?? prior?.location ?? null;
  const urgency =
    current.urgency === 'emergency' || prior?.urgency === 'emergency'
      ? 'emergency'
      : 'standard';

  const keywordSet = new Set<string>([
    ...(prior?.jobKeywords ?? []),
    ...current.jobKeywords,
  ]);
  const jobKeywords = Array.from(keywordSet).slice(0, 12);

  const missingFields: MissingField[] = [];
  if (!serviceCategory && jobKeywords.length === 0) {
    missingFields.push('service');
  }
  if (!location) {
    missingFields.push('location');
  }

  return {
    serviceCategory,
    jobKeywords,
    location,
    urgency,
    missingFields,
    summary: current.summary || prior?.summary || 'Customer service request',
    outOfScope: current.outOfScope && !prior,
  };
}

function buildClarificationQuestion(missingFields: MissingField[]): string {
  const needsService = missingFields.includes('service');
  const needsLocation = missingFields.includes('location');

  if (needsService && needsLocation) {
    return 'What trade or service do you need help with, and what suburb or postcode are you in?';
  }
  if (needsService) {
    return 'What type of service or issue do you need help with?';
  }
  return 'What suburb or postcode is the job located in?';
}

function resolveRegionExpansions(
  location: string | null,
  regionMap: Record<string, string[]>,
): string[] {
  if (!location) {
    return [];
  }
  const lower = location.toLowerCase().trim();
  const expansions = new Set<string>();

  if (regionMap[lower]) {
    for (const region of regionMap[lower]) {
      expansions.add(region);
    }
  }

  for (const [key, values] of Object.entries(regionMap)) {
    if (lower.includes(key)) {
      for (const value of values) {
        expansions.add(value);
      }
    }
  }

  return Array.from(expansions);
}

function addMinutesIso(iso: string, minutes: number): string {
  const ms = Date.parse(iso);
  const base = Number.isFinite(ms) ? ms : Date.now();
  return new Date(base + minutes * 60_000).toISOString();
}

export interface MatchingAgent {
  handleMessage(input: AgentInput): Promise<AgentOutput>;
}

export function createMatchingAgent(deps: {
  repo: ProviderRepository;
  model: ModelClient;
  config?: MatchingAgentConfig;
}): MatchingAgent {
  const maxClarificationTurns = deps.config?.maxClarificationTurns ?? 2;
  const maxProviders = deps.config?.maxProviders ?? 3;
  const sessionTtlMinutes = deps.config?.sessionTtlMinutes ?? 30;
  const fallbackContactMessage =
    deps.config?.fallbackContactMessage ??
    'We currently have no active listed provider covering that service and area. Please double-check the suburb or postcode, or contact our support team for manual assistance.';
  const regionMap = deps.config?.suburbToRegionMap ?? DEFAULT_SUBURB_TO_REGION;

  return {
    async handleMessage(input: AgentInput): Promise<AgentOutput> {
      const startMs = Date.now();
      const sessionId = input.sessionId?.trim() || crypto.randomUUID();
      const receivedAt = input.receivedAt ?? new Date().toISOString();
      const message = input.message.trim();

      const emptyRequest: ExtractedRequest = {
        serviceCategory: null,
        jobKeywords: [],
        location: null,
        urgency: 'standard',
        missingFields: ['service', 'location'],
        summary: message.slice(0, 140),
      };

      // 1. Load active session state from D1
      const existingSession = await deps.repo.getSession(sessionId, receivedAt);
      const currentTurnCount = existingSession?.turnCount ?? 0;

      // 2. Life-safety emergency gate before any trade matching
      const safety = checkLifeSafety(message);
      if (safety.triggered && safety.reply) {
        const latencyMs = Date.now() - startMs;
        await deps.repo.logMatch({
          id: crypto.randomUUID(),
          sessionId,
          rawMessage: message,
          extracted: {
            ...emptyRequest,
            urgency: 'emergency',
            summary: `Safety alert: ${safety.hazardType}`,
          },
          matchedProviderIds: [],
          outcome: 'safety_alert',
          latencyMs,
          createdAt: receivedAt,
        });

        return {
          sessionId,
          status: 'safety_alert',
          reply: safety.reply,
          providers: [],
          extractedRequest: {
            ...emptyRequest,
            urgency: 'emergency',
            summary: `Safety alert: ${safety.hazardType}`,
          },
          turnCount: currentTurnCount,
          relaxedSearchUsed: false,
          safetyTriggered: true,
          contactVerificationFallbackUsed: false,
          latencyMs,
        };
      }

      // 3. Guard against explicit prompt injection before extraction
      if (detectPromptInjection(message)) {
        const latencyMs = Date.now() - startMs;
        const refusalRequest: ExtractedRequest = {
          ...emptyRequest,
          outOfScope: true,
          summary: 'Refused prompt-injection or directory-dump request',
        };
        await deps.repo.logMatch({
          id: crypto.randomUUID(),
          sessionId,
          rawMessage: message,
          extracted: refusalRequest,
          matchedProviderIds: [],
          outcome: 'needs_info',
          latencyMs,
          createdAt: receivedAt,
        });

        return {
          sessionId,
          status: 'needs_info',
          reply:
            'I can only match you with a service provider for a specific job and location. Tell me what trade you need and your suburb or postcode.',
          providers: [],
          extractedRequest: refusalRequest,
          turnCount: currentTurnCount,
          relaxedSearchUsed: false,
          safetyTriggered: false,
          contactVerificationFallbackUsed: false,
          latencyMs,
        };
      }

      // 4. Structured intent extraction and merge with prior session state
      const rawExtracted = await deps.model.extractRequest({
        message,
        priorState: existingSession?.state ?? null,
        categories: SERVICE_CATEGORIES,
        receivedAt,
      });
      const extracted = mergeRequests(existingSession?.state ?? null, rawExtracted);

      if (extracted.outOfScope) {
        const latencyMs = Date.now() - startMs;
        await deps.repo.logMatch({
          id: crypto.randomUUID(),
          sessionId,
          rawMessage: message,
          extracted,
          matchedProviderIds: [],
          outcome: 'needs_info',
          latencyMs,
          createdAt: receivedAt,
        });

        return {
          sessionId,
          status: 'needs_info',
          reply:
            'I help connect customers with local service providers. Let me know what service you need and your suburb or postcode.',
          providers: [],
          extractedRequest: extracted,
          turnCount: currentTurnCount,
          relaxedSearchUsed: false,
          safetyTriggered: false,
          contactVerificationFallbackUsed: false,
          latencyMs,
        };
      }

      // 5. Clarification loop if mandatory matching slots are missing
      if (extracted.missingFields.length > 0) {
        const nextTurnCount = currentTurnCount + 1;
        await deps.repo.saveSession({
          id: sessionId,
          state: extracted,
          turnCount: nextTurnCount,
          updatedAt: receivedAt,
          expiresAt: addMinutesIso(receivedAt, sessionTtlMinutes),
        });

        const reachedCap = nextTurnCount > maxClarificationTurns;
        const reply = reachedCap
          ? 'I still need both the service type and your suburb or postcode to search our provider directory. Please send those together when you are ready.'
          : buildClarificationQuestion(extracted.missingFields);

        const latencyMs = Date.now() - startMs;
        await deps.repo.logMatch({
          id: crypto.randomUUID(),
          sessionId,
          rawMessage: message,
          extracted,
          matchedProviderIds: [],
          outcome: 'needs_info',
          latencyMs,
          createdAt: receivedAt,
        });

        return {
          sessionId,
          status: 'needs_info',
          reply,
          providers: [],
          extractedRequest: extracted,
          turnCount: nextTurnCount,
          relaxedSearchUsed: false,
          safetyTriggered: false,
          contactVerificationFallbackUsed: false,
          latencyMs,
        };
      }

      // 6. Deterministic parameterized D1 + FTS5 search
      let providers: RankedProvider[] = await deps.repo.searchProviders({
        serviceCategory: extracted.serviceCategory,
        jobKeywords: extracted.jobKeywords,
        location: extracted.location,
        urgency: extracted.urgency,
        limit: maxProviders,
      });

      let relaxedSearchUsed = false;

      // 7. Single relaxed fallback search if strict search returned zero rows
      if (providers.length === 0) {
        const expandedRegions = resolveRegionExpansions(extracted.location, regionMap);
        providers = await deps.repo.searchProviders({
          serviceCategory: extracted.serviceCategory,
          jobKeywords: extracted.jobKeywords,
          location: extracted.location,
          urgency: extracted.urgency,
          relaxUrgency: extracted.urgency === 'emergency',
          relaxCategory: extracted.jobKeywords.length > 0 && !extracted.serviceCategory,
          expandRegionCandidates: expandedRegions,
          limit: maxProviders,
        });

        if (providers.length === 0 && extracted.jobKeywords.length > 0) {
          providers = await deps.repo.searchProviders({
            serviceCategory: extracted.serviceCategory,
            jobKeywords: extracted.jobKeywords,
            location: extracted.location,
            urgency: extracted.urgency,
            relaxUrgency: true,
            relaxCategory: true,
            expandRegionCandidates: expandedRegions,
            limit: maxProviders,
          });
        }

        if (providers.length > 0) {
          relaxedSearchUsed = true;
        }
      }

      // Persist updated session state
      await deps.repo.saveSession({
        id: sessionId,
        state: extracted,
        turnCount: currentTurnCount,
        updatedAt: receivedAt,
        expiresAt: addMinutesIso(receivedAt, sessionTtlMinutes),
      });

      // 8. Handle zero matches
      if (providers.length === 0) {
        const latencyMs = Date.now() - startMs;
        await deps.repo.logMatch({
          id: crypto.randomUUID(),
          sessionId,
          rawMessage: message,
          extracted,
          matchedProviderIds: [],
          outcome: 'no_match',
          latencyMs,
          createdAt: receivedAt,
        });

        const serviceLabel = extracted.serviceCategory
          ? extracted.serviceCategory.replace(/_/g, ' ')
          : 'that service';
        const areaLabel = extracted.location ?? 'that area';

        return {
          sessionId,
          status: 'no_match',
          reply: `No active providers currently match ${serviceLabel} in ${areaLabel}. ${fallbackContactMessage}`,
          providers: [],
          extractedRequest: extracted,
          turnCount: currentTurnCount,
          relaxedSearchUsed: false,
          safetyTriggered: false,
          contactVerificationFallbackUsed: false,
          latencyMs,
        };
      }

      // 9. Draft grounded reply and verify every contact detail against D1 rows
      let draft = '';
      try {
        draft = await deps.model.draftReply({
          request: extracted,
          providers,
          relaxedSearchUsed,
          receivedAt,
        });
      } catch {
        draft = '';
      }

      const verification = verifyGroundedReply(draft, providers);
      const contactVerificationFallbackUsed = !verification.valid;
      const finalReply = verification.valid
        ? draft
        : formatVerifiedProviderReply({
            request: extracted,
            providers,
            relaxedSearchUsed,
          });

      const latencyMs = Date.now() - startMs;
      await deps.repo.logMatch({
        id: crypto.randomUUID(),
        sessionId,
        rawMessage: message,
        extracted,
        matchedProviderIds: providers.map((p) => p.id),
        outcome: 'matched',
        latencyMs,
        createdAt: receivedAt,
      });

      return {
        sessionId,
        status: 'matched',
        reply: finalReply,
        providers,
        extractedRequest: extracted,
        turnCount: currentTurnCount,
        relaxedSearchUsed,
        safetyTriggered: false,
        contactVerificationFallbackUsed,
        latencyMs,
      };
    },
  };
}
