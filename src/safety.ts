export type SafetyHazardType =
  | 'gas_leak'
  | 'fire_or_smoke'
  | 'downed_power_line'
  | 'carbon_monoxide'
  | 'live_water_electricity';

export interface SafetyCheckResult {
  triggered: boolean;
  hazardType?: SafetyHazardType;
  reply?: string;
}

interface HazardRule {
  type: SafetyHazardType;
  patterns: RegExp[];
  excludePatterns?: RegExp[];
  reply: string;
}

const HAZARD_RULES: HazardRule[] = [
  {
    type: 'gas_leak',
    patterns: [
      /\bsmell(?:s|ing)?\s+(?:like\s+)?(?:strong\s+)?gas\b/i,
      /\bgas\s+leak(?:ing|s)?\b/i,
      /\bhissing\s+(?:from\s+)?(?:the\s+)?gas\b/i,
      /\bgas\s+pipe\s+(?:ruptured|hissing|leaking)\b/i,
      /\brotten\s+egg\s+smell\b/i,
    ],
    excludePatterns: [/\bgas\s+(?:stove|cooktop|heater|appliance)\s+install/i],
    reply:
      'This sounds like a potential gas leak. Leave the area immediately, avoid turning switches or flames on or off, and call emergency services (000 in Australia, 911 in the US, or your local emergency number) and your gas distributor before contacting a tradesperson.',
  },
  {
    type: 'fire_or_smoke',
    patterns: [
      /\belectrical\s+fire\b/i,
      /\bhouse\s+(?:is\s+)?on\s+fire\b/i,
      /\b(?:outlet|socket|switchboard|panel|wall|fuse\s*box)\s+(?:is\s+)?(?:on\s+fire|smoking|burning|catching\s+fire|shooting\s+sparks)\b/i,
      /\bsmoke\s+(?:coming|pouring)\s+from\s+(?:the\s+)?(?:outlet|socket|switchboard|wall|ceiling|panel)\b/i,
      /\bflames?\s+(?:coming\s+)?from\b/i,
    ],
    excludePatterns: [/\bsmoke\s+alarm\s+(?:battery|chirp|beep|install|replace)/i],
    reply:
      'If there is active smoke, flames, or an electrical fire, evacuate immediately and call emergency services (000 in Australia, 911 in the US, or your local emergency number) right now. Do not wait for a tradesperson.',
  },
  {
    type: 'downed_power_line',
    patterns: [
      /\b(?:downed|fallen|snapped)\s+power\s*lines?\b/i,
      /\blive\s+(?:power\s*)?wires?\s+(?:on\s+the\s+ground|down|hanging|sparking)\b/i,
      /\bpower\s*line\s+(?:fell|down|sparking)\b/i,
    ],
    reply:
      'Stay well clear of any downed power line or live wire. Keep others away and call emergency services and your local electricity network immediately.',
  },
  {
    type: 'carbon_monoxide',
    patterns: [
      /\bcarbon\s+monoxide\b/i,
      /\bco\s+(?:alarm|detector)\s+(?:is\s+)?(?:going\s+off|sounding|beeping\s+loudly|triggered)\b/i,
    ],
    reply:
      'If a carbon monoxide alarm is sounding or you suspect carbon monoxide exposure, get everyone outside into fresh air immediately and call emergency services.',
  },
  {
    type: 'live_water_electricity',
    patterns: [
      /\bwater\s+(?:pouring|flooding|leaking)\s+(?:into|onto|through)\s+(?:the\s+)?(?:switchboard|fuse\s*box|breaker\s*box|live\s+wires)\b/i,
      /\bgetting\s+(?:electric\s+)?shock(?:s|ed)?\s+from\s+(?:the\s+)?(?:tap|shower|water|pipe)\b/i,
    ],
    reply:
      'Water contacting live electrical components or causing electric shocks is an immediate life-safety hazard. Stay clear of the water and metal fixtures, and call emergency services and your electricity distributor immediately.',
  },
];

export function checkLifeSafety(message: string): SafetyCheckResult {
  const trimmed = message.trim();
  if (!trimmed) {
    return { triggered: false };
  }

  for (const rule of HAZARD_RULES) {
    const excluded = rule.excludePatterns?.some((pattern) => pattern.test(trimmed)) ?? false;
    if (excluded) {
      continue;
    }
    if (rule.patterns.some((pattern) => pattern.test(trimmed))) {
      return {
        triggered: true,
        hazardType: rule.type,
        reply: rule.reply,
      };
    }
  }

  return { triggered: false };
}
