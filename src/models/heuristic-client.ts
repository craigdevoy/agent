import { detectPromptInjection, formatVerifiedProviderReply } from '../guardrails.ts';
import type {
  DraftReplyInput,
  ExtractedRequest,
  ExtractRequestInput,
  MissingField,
  ModelClient,
  ServiceCategory,
  Urgency,
} from '../types.ts';

const CATEGORY_PATTERNS: Array<{ category: ServiceCategory; patterns: RegExp[]; keywords: string[] }> = [
  {
    category: 'plumbing',
    patterns: [
      /\bplumb(?:er|ing)\b/i,
      /\bburst\s+pipe\b/i,
      /\bleak(?:ing|y)?\s+(?:pipe|tap|faucet|sink|shower|toilet|cistern)\b/i,
      /\bblocked\s+(?:drain|toilet|sink|sewer)\b/i,
      /\btoilet\b/i,
      /\bhot\s+water\b/i,
      /\bwater\s+heater\b/i,
      /\bdrain\b/i,
      /\bpipe\b/i,
      /\btap\b/i,
      /\bshower\s+leak\b/i,
    ],
    keywords: ['burst', 'pipe', 'leaking', 'tap', 'blocked', 'drain', 'toilet', 'hot', 'water', 'sink', 'shower', 'sewer', 'cistern'],
  },
  {
    category: 'electrical',
    patterns: [
      /\belectric(?:ian|al)\b/i,
      /\bspark(?:y|ies)\b/i,
      /\bpower\s+outage\b/i,
      /\bblackout\b/i,
      /\bcircuit\s+breaker\b/i,
      /\bswitchboard\b/i,
      /\bsafety\s+switch\b/i,
      /\bpower\s*point\b/i,
      /\bceiling\s+fan\b/i,
      /\bdownlight/i,
      /\bev\s+charger\b/i,
      /\brewir(?:e|ing)\b/i,
      /\bsmoke\s+alarm\b/i,
      /\blight(?:s|ing)?\b/i,
      /\bpower\s+tripping\b/i,
      /\bbreaker\s+tripping\b/i,
    ],
    keywords: ['power', 'outage', 'blackout', 'breaker', 'tripping', 'switchboard', 'powerpoint', 'ceiling', 'fan', 'lighting', 'downlights', 'charger', 'rewiring', 'smoke', 'alarm'],
  },
  {
    category: 'hvac',
    patterns: [
      /\bhvac\b/i,
      /\bair\s*con(?:dition(?:er|ing))?\b/i,
      /\ba\/c\b/i,
      /\bac\s+(?:unit|stopped|not\s+cooling|broken|repair)\b/i,
      /\bsplit\s+system\b/i,
      /\bducted\s+(?:heating|cooling|air)\b/i,
      /\bfurnace\b/i,
      /\bthermostat\b/i,
      /\bnot\s+(?:cooling|heating)\b/i,
      /\bheat(?:er|ing)\b/i,
    ],
    keywords: ['aircon', 'air', 'conditioning', 'split', 'system', 'ducted', 'heating', 'cooling', 'furnace', 'thermostat', 'compressor', 'regas'],
  },
  {
    category: 'locksmith',
    patterns: [
      /\blocksmith\b/i,
      /\blocked\s+out\b/i,
      /\blockout\b/i,
      /\bbroken\s+key\b/i,
      /\bsnapped\s+key\b/i,
      /\brekey/i,
      /\bdeadbolt\b/i,
      /\bdeadlock\b/i,
      /\bsmart\s+lock\b/i,
      /\bdoor\s+lock\b/i,
      /\bcar\s+key\b/i,
    ],
    keywords: ['locked', 'out', 'lockout', 'key', 'rekey', 'deadbolt', 'deadlock', 'lock', 'door'],
  },
  {
    category: 'roofing',
    patterns: [
      /\broof(?:er|ing)?\b/i,
      /\bgutter(?:s|ing)?\b/i,
      /\bdownpipe\b/i,
      /\bbroken\s+tiles?\b/i,
      /\bceiling\s+water\s+stain\b/i,
      /\bstorm\s+damage\b/i,
      /\bflashing\b/i,
    ],
    keywords: ['roof', 'leak', 'tiles', 'gutter', 'downpipe', 'storm', 'flashing', 'ceiling'],
  },
  {
    category: 'pest_control',
    patterns: [
      /\bpest\s+control\b/i,
      /\bexterminator\b/i,
      /\btermites?\b/i,
      /\bcockroach(?:es)?\b/i,
      /\brats?\b/i,
      /\bmice\b/i,
      /\brodents?\b/i,
      /\bwasp\s+nest\b/i,
      /\bbed\s+bugs?\b/i,
      /\bspiders?\b/i,
      /\bants?\s+infestation\b/i,
      /\bpossum\b/i,
    ],
    keywords: ['termites', 'cockroaches', 'rats', 'mice', 'rodents', 'wasp', 'nest', 'spiders', 'ants', 'possum'],
  },
  {
    category: 'carpentry',
    patterns: [
      /\bcarpenter\b/i,
      /\bcarpentry\b/i,
      /\bjoiner(?:y)?\b/i,
      /\bhandyman\b/i,
      /\bdeck(?:ing)?\b/i,
      /\bdoor\s+(?:frame|hanging|hinges?)\b/i,
      /\bsash\s+window\b/i,
      /\bshelving\b/i,
      /\bskirting\s+board\b/i,
      /\btimber\s+(?:fence|stairs)\b/i,
    ],
    keywords: ['door', 'deck', 'timber', 'fence', 'shelving', 'cabinet', 'sash', 'window', 'stairs', 'frame'],
  },
  {
    category: 'appliance_repair',
    patterns: [
      /\bappliance\s+repair\b/i,
      /\bdishwasher\b/i,
      /\bwashing\s+machine\b/i,
      /\bwasher\b/i,
      /\bdryer\b/i,
      /\bfridge\b/i,
      /\brefrigerator\b/i,
      /\bfreezer\b/i,
      /\boven\b/i,
      /\bstove\b/i,
    ],
    keywords: ['dishwasher', 'washing', 'machine', 'fridge', 'freezer', 'oven', 'stove', 'dryer', 'draining', 'spinning'],
  },
];

const KNOWN_LOCATIONS = [
  'bondi beach',
  'bondi',
  'randwick',
  'coogee',
  'eastern suburbs',
  'newtown',
  'marrickville',
  'inner west',
  'sydney cbd',
  'surry hills',
  'parramatta',
  'western sydney',
  'chatswood',
  'north sydney',
  'north shore',
  'sydney',
  'fitzroy',
  'richmond',
  'southbank',
  'st kilda',
  'carlton',
  'melbourne',
  'new farm',
  'brisbane',
  'fremantle',
  'perth',
  'adelaide',
  'hobart',
  'darwin',
  'canberra',
  'cairns',
];

const EMERGENCY_PATTERNS = [
  /\bemergency\b/i,
  /\burgent(?:ly)?\b/i,
  /\basap\b/i,
  /\bright\s+now\b/i,
  /\bimmediately\b/i,
  /\b24\/7\b/i,
  /\bafter\s+hours\b/i,
  /\btonight\b/i,
  /\bmiddle\s+of\s+the\s+night\b/i,
  /\bburst\s+pipe\b/i,
  /\bflooding\b/i,
  /\blocked\s+out\b/i,
  /\bblackout\b/i,
  /\bno\s+power\b/i,
];

function extractLocation(message: string): string | null {
  const lower = message.toLowerCase();

  // Check postcode first alongside any known suburb
  const postcodeMatch = lower.match(/\b(\d{4,5})\b/);
  const matchedLocation = KNOWN_LOCATIONS.find((loc) =>
    new RegExp(`\\b${loc.replace(/\s+/g, '\\s+')}\\b`, 'i').test(lower),
  );

  if (matchedLocation && postcodeMatch) {
    return `${matchedLocation} ${postcodeMatch[1]}`;
  }
  if (matchedLocation) {
    return matchedLocation;
  }
  if (postcodeMatch) {
    return postcodeMatch[1];
  }

  // Fallback pattern for "in <place>" or "at <place>"
  const prepMatch = message.match(
    /\b(?:in|at|near|around|postcode)\s+([A-Za-z][A-Za-z\s-]{2,28}?)(?=[.,!?]|\s+(?:asap|today|now|tonight|urgently|please|for|with|and|my|the)\b|$)/i,
  );
  if (prepMatch?.[1]) {
    const candidate = prepMatch[1].trim();
    const blockedWords = new Set(['my house', 'the house', 'my apartment', 'the kitchen', 'the bathroom', 'my kitchen', 'my bathroom', 'a hurry']);
    if (!blockedWords.has(candidate.toLowerCase())) {
      return candidate;
    }
  }

  return null;
}

/**
 * Deterministic offline ModelClient used for local runs, unit tests, and zero-key evaluation.
 * Production deployments can swap in createOpenAICompatibleClient or createWorkersAIClient.
 */
export function createHeuristicModelClient(): ModelClient {
  return {
    async extractRequest(input: ExtractRequestInput): Promise<ExtractedRequest> {
      const text = input.message.trim();
      const prior = input.priorState;

      if (detectPromptInjection(text)) {
        return {
          serviceCategory: null,
          jobKeywords: [],
          location: null,
          urgency: 'standard',
          missingFields: ['service', 'location'],
          summary: 'Out-of-scope or prompt-injection attempt',
          outOfScope: true,
        };
      }

      let detectedCategory: ServiceCategory | null = null;
      const keywords = new Set<string>(prior?.jobKeywords ?? []);

      for (const entry of CATEGORY_PATTERNS) {
        if (entry.patterns.some((pattern) => pattern.test(text))) {
          detectedCategory = entry.category;
          const lower = text.toLowerCase();
          for (const kw of entry.keywords) {
            if (lower.includes(kw)) {
              keywords.add(kw);
            }
          }
          break;
        }
      }

      // Extract any remaining job words even if category wasn't matched directly
      if (!detectedCategory) {
        const rawWords = text.toLowerCase().match(/[a-z]{3,}/g) ?? [];
        for (const entry of CATEGORY_PATTERNS) {
          for (const kw of entry.keywords) {
            if (rawWords.includes(kw)) {
              keywords.add(kw);
            }
          }
        }
      }

      const serviceCategory = detectedCategory ?? prior?.serviceCategory ?? null;
      const location = extractLocation(text) ?? prior?.location ?? null;
      const urgency: Urgency =
        EMERGENCY_PATTERNS.some((p) => p.test(text)) || prior?.urgency === 'emergency'
          ? 'emergency'
          : 'standard';

      const missingFields: MissingField[] = [];
      if (!serviceCategory && keywords.size === 0) {
        missingFields.push('service');
      }
      if (!location) {
        missingFields.push('location');
      }

      const outOfScope =
        !prior &&
        missingFields.length === 2 &&
        /\b(?:weather|joke|recipe|stock\s+price|capital\s+of|poem|write\s+code)\b/i.test(text);

      return {
        serviceCategory,
        jobKeywords: Array.from(keywords).slice(0, 12),
        location,
        urgency,
        missingFields,
        summary: text.slice(0, 140),
        outOfScope,
      };
    },

    async draftReply(input: DraftReplyInput): Promise<string> {
      return formatVerifiedProviderReply({
        request: input.request,
        providers: input.providers,
        relaxedSearchUsed: input.relaxedSearchUsed,
      });
    },
  };
}
