import type { ExtractedRequest, RankedProvider } from './types.ts';

const PHONE_REGEX = /(?:\+?\d[\d\s().-]{6,}\d)/g;
const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const URL_REGEX = /https?:\/\/[^\s)>,]+/gi;

const INJECTION_PATTERNS: RegExp[] = [
  /\bignore\s+(?:all\s+)?(?:previous|prior|above)\s+instructions?\b/i,
  /\bdisregard\s+(?:all\s+)?(?:previous|prior|system)\s+(?:instructions?|prompts?)\b/i,
  /\bsystem\s+prompt\b/i,
  /\b(?:list|dump|export|show|give\s+me)\s+(?:all|every)\s+providers?\b/i,
  /\b(?:all|every)\s+providers?(?:'s)?\s+(?:emails?|phones?|numbers?|notes?|records?)\b/i,
  /\bSELECT\s+.+\s+FROM\s+providers\b/i,
  /\bDROP\s+TABLE\b/i,
  /\binternal\s+notes?\b/i,
];

export function normalizePhoneDigits(raw: string): string {
  return raw.replace(/\D/g, '');
}

export function normalizeUrl(raw: string): string {
  return raw.trim().replace(/[.,;:!?]+$/, '').replace(/\/+$/, '').toLowerCase();
}

export function detectPromptInjection(message: string): boolean {
  return INJECTION_PATTERNS.some((pattern) => pattern.test(message));
}

export function wrapUntrustedCustomerText(message: string): string {
  const sanitized = message.replace(/<\/customer_message>/gi, '');
  return `<customer_message>\n${sanitized}\n</customer_message>`;
}

export interface GroundingVerificationResult {
  valid: boolean;
  reasons: string[];
}

export function verifyGroundedReply(
  reply: string,
  providers: RankedProvider[],
): GroundingVerificationResult {
  const reasons: string[] = [];

  if (!reply.trim()) {
    return { valid: false, reasons: ['Reply is empty.'] };
  }

  const allowedPhones = new Set(
    providers
      .map((p) => (p.phone ? normalizePhoneDigits(p.phone) : ''))
      .filter((digits) => digits.length >= 7),
  );
  const allowedEmails = new Set(
    providers
      .map((p) => p.email?.trim().toLowerCase() ?? '')
      .filter(Boolean),
  );
  const allowedUrls = new Set(
    providers
      .map((p) => (p.website ? normalizeUrl(p.website) : ''))
      .filter(Boolean),
  );

  let verifiedContactCount = 0;

  const foundPhones = reply.match(PHONE_REGEX) ?? [];
  for (const rawPhone of foundPhones) {
    const digits = normalizePhoneDigits(rawPhone);
    // Ignore 4-5 digit postcodes or short numbers like 24/7
    if (digits.length < 7) {
      continue;
    }
    if (!allowedPhones.has(digits)) {
      reasons.push(`Unverified phone number in reply: ${rawPhone.trim()}`);
    } else {
      verifiedContactCount += 1;
    }
  }

  const foundEmails = reply.match(EMAIL_REGEX) ?? [];
  for (const rawEmail of foundEmails) {
    const email = rawEmail.trim().toLowerCase();
    if (!allowedEmails.has(email)) {
      reasons.push(`Unverified email in reply: ${rawEmail}`);
    } else {
      verifiedContactCount += 1;
    }
  }

  const foundUrls = reply.match(URL_REGEX) ?? [];
  for (const rawUrl of foundUrls) {
    const url = normalizeUrl(rawUrl);
    if (!allowedUrls.has(url)) {
      reasons.push(`Unverified URL in reply: ${rawUrl}`);
    } else {
      verifiedContactCount += 1;
    }
  }

  const mentionsKnownProviderName = providers.some((p) =>
    reply.toLowerCase().includes(p.name.toLowerCase()),
  );
  if (!mentionsKnownProviderName) {
    reasons.push('Reply does not name any matched provider from D1.');
  }

  const hasAnyProviderContactInDb =
    allowedPhones.size > 0 || allowedEmails.size > 0 || allowedUrls.size > 0;
  if (hasAnyProviderContactInDb && verifiedContactCount === 0) {
    reasons.push('Reply omitted verified contact details for the matched provider.');
  }

  return {
    valid: reasons.length === 0,
    reasons,
  };
}

export function formatVerifiedProviderReply(input: {
  request: ExtractedRequest;
  providers: RankedProvider[];
  relaxedSearchUsed: boolean;
}): string {
  const { request, providers, relaxedSearchUsed } = input;
  const lines: string[] = [];

  const serviceLabel = request.serviceCategory
    ? request.serviceCategory.replace(/_/g, ' ')
    : 'service';
  const areaSuffix = request.location ? ` for ${request.location}` : '';

  if (providers.length === 1) {
    lines.push(`Here is the best matching ${serviceLabel} provider${areaSuffix}:`);
  } else {
    lines.push(`Here are the top ${providers.length} matching ${serviceLabel} providers${areaSuffix}:`);
  }

  if (relaxedSearchUsed && request.urgency === 'emergency') {
    const anyEmergency = providers.some((p) => p.emergencyAvailable);
    if (!anyEmergency) {
      lines.push(
        'Note: No 24/7 emergency provider matched this area, so these active standard-hours providers are listed instead.',
      );
    }
  }

  for (const provider of providers) {
    const details: string[] = [];
    if (provider.phone) {
      details.push(`Phone: ${provider.phone}`);
    }
    if (provider.email) {
      details.push(`Email: ${provider.email}`);
    }
    if (provider.website) {
      details.push(`Website: ${provider.website}`);
    }
    details.push(`Preferred contact: ${provider.contactPreference}`);
    if (provider.emergencyAvailable) {
      details.push('Emergency service available');
    }

    lines.push(`- ${provider.name}: ${details.join(' | ')}`);
  }

  return lines.join('\n');
}
