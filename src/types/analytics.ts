export interface ChatSummary {
  id: string;
  name: string;
  filePath: string;
  totalMessages: number;
  users: string[];
  minDate: string;
  maxDate: string;
  parseTimeMs: number;
  skippedSystemLines: number;
}

export interface AnalyticsFilter {
  chatId: string;
  selectedUser: string | null;
  startDate: string | null;
  endDate: string | null;
  customStopWords: string[];
  includeDefaultStopWords: boolean;
}

export interface TopStats {
  totalMessages: number;
  totalWords: number;
  avgWordsPerMessage: number;
  mediaShared: number;
  linksShared: number;
  emojisShared: number;
  deletedMessages: number;
  activeDays: number;
  avgMessagesPerDay: number;
  computeTimeMs: number;
}

export interface TaggedUser {
  user: string;
  frequency: number;
}

export interface UserContribution {
  user: string;
  messageCount: number;
  percentage: number;
  wordCount: number;
  avgWords: number;
  mediaCount: number;
  emojiCount: number;
  linkCount: number;
}

export interface EmojiStat {
  emoji: string;
  name: string;
  frequency: number;
  percentage: number;
}

export interface TimelinePoint {
  date: string;
  count: number;
}

export interface LabeledCount {
  label: string;
  count: number;
}

export interface WordFrequency {
  word: string;
  frequency: number;
}

export interface UserSentiment {
  user: string;
  avgScore: number;
  positive: number;
  negative: number;
  neutral: number;
}

export interface SentimentTrendPoint {
  month: string;
  avgScore: number;
}

export interface SentimentSummary {
  positive: number;
  negative: number;
  neutral: number;
  avgCompound: number;
  mostPositiveUser: string | null;
  mostNegativeUser: string | null;
  mostNeutralUser: string | null;
  userBreakdown: UserSentiment[];
  monthlyTrend: SentimentTrendPoint[];
}

export interface UserDynamics {
  user: string;
  avgResponseMinutes: number;
  medianResponseMinutes: number;
  conversationsStarted: number;
  maxConsecutiveMessages: number;
  nightOwlPct: number;
}

export interface ConversationDynamics {
  longestStreakDays: number;
  longestStreakRange: string;
  longestGapDays: number;
  longestGapRange: string;
  totalSessions: number;
  userDynamics: UserDynamics[];
}

export interface WrappedSummary {
  totalMessages: number;
  totalDays: number;
  busiestDate: string;
  busiestDateCount: number;
  peakHour: number;
  peakWeekday: string;
  topEmoji: string | null;
  topWord: string | null;
  topChatter: string | null;
  fastestResponder: string | null;
  fastestResponseMinutes: number | null;
  conversationStarter: string | null;
  estimatedReadingHours: number;
}

export interface AnalyticsResponse {
  topStats: TopStats;
  taggedUsers: TaggedUser[];
  userContributions: UserContribution[];
  emojiStats: EmojiStat[];
  dailyTimeline: TimelinePoint[];
  monthlyTimeline: TimelinePoint[];
  weekdayActivity: LabeledCount[];
  monthActivity: LabeledCount[];
  dayHourHeatmap: number[][];
  wordCloud: WordFrequency[];
  sentiment: SentimentSummary;
  dynamics: ConversationDynamics;
  wrapped: WrappedSummary;
}

export interface SearchRequest {
  chatId: string;
  query: string;
  useRegex: boolean;
  selectedUser: string | null;
  startDate: string | null;
  endDate: string | null;
  onlyMedia: boolean;
  onlyLinks: boolean;
  offset: number;
  limit: number;
}

export interface MessageDto {
  id: number;
  date: string;
  time: string;
  user: string;
  text: string;
  isMedia: boolean;
  isDeleted: boolean;
  sentiment: number;
}

export interface SearchResponse {
  totalMatches: number;
  messages: MessageDto[];
  searchTimeMs: number;
}

export interface CompareUsersRequest {
  chatId: string;
  userA: string;
  userB: string;
  startDate: string | null;
  endDate: string | null;
}

export interface UserComparisonSide {
  user: string;
  topStats: TopStats;
  topEmojis: EmojiStat[];
  topWords: WordFrequency[];
  sentimentAvg: number;
  avgResponseMinutes: number;
  conversationsStarted: number;
  weekdayActivity: LabeledCount[];
  hourlyActivity: number[];
}

export interface CompareUsersResponse {
  sideA: UserComparisonSide;
  sideB: UserComparisonSide;
}

export type AppTab =
  | 'overview'
  | 'activity'
  | 'words'
  | 'sentiment'
  | 'dynamics'
  | 'explorer'
  | 'compare'
  | 'wrapped';

export type SentimentMode = 'lexicon' | 'hybrid' | 'aiFull';

export interface AiModelStatus {
  installed: boolean;
  modelDir: string;
  modelSizeMb: number;
}

export interface AiRunResult {
  mode: SentimentMode;
  messagesScored: number;
  totalEligible: number;
  elapsedMs: number;
  executionProvider: string;
}
