export const SERVICE_CATEGORIES = [
  'plumbing',
  'electrical',
  'hvac',
  'locksmith',
  'roofing',
  'pest_control',
  'carpentry',
  'appliance_repair',
] as const;

export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];

export type AreaType = 'postcode' | 'suburb' | 'city' | 'region';
export type ContactPreference = 'phone' | 'sms' | 'email';
export type ProviderStatus = 'active' | 'paused';
export type Urgency = 'emergency' | 'standard';
export type MissingField = 'service' | 'location';
export type AgentOutcome = 'matched' | 'needs_info' | 'no_match' | 'safety_alert';

export interface ProviderServiceInput {
  category: ServiceCategory;
  tags: string;
}

export interface ProviderAreaInput {
  areaType: AreaType;
  areaValue: string;
}

export interface ProviderRecord {
  id: string;
  name: string;
  status: ProviderStatus;
  phone: string | null;
  email: string | null;
  website: string | null;
  contactPreference: ContactPreference;
  emergencyAvailable: boolean;
  hours: Record<string, string>;
  priority: number;
  notes: string;
  updatedAt: string;
  services: ProviderServiceInput[];
  areas: ProviderAreaInput[];
}

export interface PublicProviderInfo {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  website: string | null;
  contactPreference: ContactPreference;
  emergencyAvailable: boolean;
  hours: Record<string, string>;
  matchedAreaType: AreaType | null;
  matchedAreaValue: string | null;
  matchedCategories: ServiceCategory[];
  priority: number;
}

export interface RankedProvider extends PublicProviderInfo {
  matchScore: number;
}

export interface ProviderUpsertInput {
  id: string;
  name: string;
  status: ProviderStatus;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  contactPreference?: ContactPreference;
  emergencyAvailable?: boolean;
  hours?: Record<string, string>;
  priority?: number;
  notes?: string;
  updatedAt?: string;
  services: ProviderServiceInput[];
  areas: ProviderAreaInput[];
}

export interface ExtractedRequest {
  serviceCategory: ServiceCategory | null;
  jobKeywords: string[];
  location: string | null;
  urgency: Urgency;
  missingFields: MissingField[];
  summary: string;
  outOfScope?: boolean;
}

export interface AgentInput {
  sessionId?: string;
  message: string;
  receivedAt?: string;
}

export interface AgentOutput {
  sessionId: string;
  status: AgentOutcome;
  reply: string;
  providers: RankedProvider[];
  extractedRequest: ExtractedRequest;
  turnCount: number;
  relaxedSearchUsed: boolean;
  safetyTriggered: boolean;
  contactVerificationFallbackUsed: boolean;
  classifierResult?: ClassificationResult;
  latencyMs: number;
}

export interface SessionState {
  id: string;
  state: ExtractedRequest;
  turnCount: number;
  updatedAt: string;
  expiresAt: string;
}

export interface MatchLogEntry {
  id: string;
  sessionId: string;
  rawMessage: string;
  extracted: ExtractedRequest;
  matchedProviderIds: string[];
  outcome: AgentOutcome;
  latencyMs: number;
  createdAt: string;
}

export interface UnmatchedDemandRow {
  serviceCategory: string | null;
  location: string | null;
  requestCount: number;
  lastSeenAt: string;
}

export interface ProviderSearchCriteria {
  serviceCategory: ServiceCategory | null;
  jobKeywords: string[];
  location: string | null;
  urgency: Urgency;
  relaxUrgency?: boolean;
  relaxCategory?: boolean;
  expandRegionCandidates?: string[];
  limit?: number;
}

export interface SqlExecutor {
  all<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  first<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | null>;
  run(sql: string, params?: unknown[]): Promise<{ changes: number }>;
}

export interface ProviderRepository {
  searchProviders(criteria: ProviderSearchCriteria): Promise<RankedProvider[]>;
  upsertProvider(provider: ProviderUpsertInput): Promise<void>;
  getProviderById(id: string): Promise<ProviderRecord | null>;
  getSession(sessionId: string, nowIso: string): Promise<SessionState | null>;
  saveSession(session: SessionState): Promise<void>;
  deleteExpiredSessions(nowIso: string): Promise<number>;
  logMatch(entry: MatchLogEntry): Promise<void>;
  getUnmatchedDemandSummary(limit?: number): Promise<UnmatchedDemandRow[]>;
}

export interface ExtractRequestInput {
  message: string;
  priorState: ExtractedRequest | null;
  categories: readonly ServiceCategory[];
  receivedAt: string;
}

export interface DraftReplyInput {
  request: ExtractedRequest;
  providers: RankedProvider[];
  relaxedSearchUsed: boolean;
  receivedAt: string;
}

export interface ModelClient {
  extractRequest(input: ExtractRequestInput): Promise<ExtractedRequest>;
  draftReply(input: DraftReplyInput): Promise<string>;
}

export interface ClassificationResult {
  lifeSafetyScore: number;
  emergencyScore: number;
  promptInjectionScore: number;
  serviceCategory: ServiceCategory | null;
  serviceCategoryConfidence: number;
  outOfScope: boolean;
  model?: string;
}

export interface ClassifierInput {
  message: string;
  priorState: ExtractedRequest | null;
  categories: readonly ServiceCategory[];
}

export interface ClassifierClient {
  classify(input: ClassifierInput): Promise<ClassificationResult>;
}

export interface ClassifierThresholds {
  lifeSafety?: number;
  emergency?: number;
  promptInjection?: number;
  categoryConfidence?: number;
}
