use serde::{Deserialize, Serialize};

#[derive(Debug, Clone)]
pub struct ChatMessage {
    pub id: usize,
    pub timestamp: i64,
    pub date_str: String,
    pub time_str: String,
    pub year: i32,
    pub month: u32,
    pub weekday: u32, // 0 = Monday .. 6 = Sunday
    pub hour: u32,
    pub user_id: usize,
    pub text: String,
    pub word_count: u32,
    pub emoji_count: u32,
    pub link_count: u32,
    pub is_media: bool,
    pub is_deleted: bool,
    pub lexicon_sentiment: f32,
    pub sentiment: f32,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum SentimentMode {
    Lexicon,
    Hybrid,
    AiFull,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AiModelStatus {
    pub installed: bool,
    pub model_dir: String,
    pub model_size_mb: f64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AiRunResult {
    pub mode: SentimentMode,
    pub messages_scored: usize,
    pub total_eligible: usize,
    pub elapsed_ms: u64,
    pub execution_provider: String,
}

#[derive(Debug, Clone)]
pub struct ParsedChat {
    pub id: String,
    pub name: String,
    pub file_path: String,
    pub users: Vec<String>,
    pub messages: Vec<ChatMessage>,
    pub parse_time_ms: u64,
    pub skipped_system_lines: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatSummary {
    pub id: String,
    pub name: String,
    pub file_path: String,
    pub total_messages: usize,
    pub users: Vec<String>,
    pub min_date: String,
    pub max_date: String,
    pub parse_time_ms: u64,
    pub skipped_system_lines: usize,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AnalyticsFilter {
    pub chat_id: String,
    pub selected_user: Option<String>,
    pub start_date: Option<String>,
    pub end_date: Option<String>,
    pub custom_stop_words: Vec<String>,
    pub include_default_stop_words: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TopStats {
    pub total_messages: usize,
    pub total_words: usize,
    pub avg_words_per_message: f64,
    pub media_shared: usize,
    pub links_shared: usize,
    pub emojis_shared: usize,
    pub deleted_messages: usize,
    pub active_days: usize,
    pub avg_messages_per_day: f64,
    pub compute_time_ms: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TaggedUser {
    pub user: String,
    pub frequency: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UserContribution {
    pub user: String,
    pub message_count: usize,
    pub percentage: f64,
    pub word_count: usize,
    pub avg_words: f64,
    pub media_count: usize,
    pub emoji_count: usize,
    pub link_count: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EmojiStat {
    pub emoji: String,
    pub name: String,
    pub frequency: usize,
    pub percentage: f64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TimelinePoint {
    pub date: String,
    pub count: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LabeledCount {
    pub label: String,
    pub count: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WordFrequency {
    pub word: String,
    pub frequency: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UserSentiment {
    pub user: String,
    pub avg_score: f64,
    pub positive: usize,
    pub negative: usize,
    pub neutral: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SentimentSummary {
    pub positive: usize,
    pub negative: usize,
    pub neutral: usize,
    pub avg_compound: f64,
    pub most_positive_user: Option<String>,
    pub most_negative_user: Option<String>,
    pub most_neutral_user: Option<String>,
    pub user_breakdown: Vec<UserSentiment>,
    pub monthly_trend: Vec<SentimentTrendPoint>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SentimentTrendPoint {
    pub month: String,
    pub avg_score: f64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UserDynamics {
    pub user: String,
    pub avg_response_minutes: f64,
    pub median_response_minutes: f64,
    pub conversations_started: usize,
    pub max_consecutive_messages: usize,
    pub night_owl_pct: f64, // 22:00 - 04:59
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConversationDynamics {
    pub longest_streak_days: usize,
    pub longest_streak_range: String,
    pub longest_gap_days: f64,
    pub longest_gap_range: String,
    pub total_sessions: usize,
    pub user_dynamics: Vec<UserDynamics>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WrappedSummary {
    pub total_messages: usize,
    pub total_days: usize,
    pub busiest_date: String,
    pub busiest_date_count: usize,
    pub peak_hour: u32,
    pub peak_weekday: String,
    pub top_emoji: Option<String>,
    pub top_word: Option<String>,
    pub top_chatter: Option<String>,
    pub fastest_responder: Option<String>,
    pub fastest_response_minutes: Option<f64>,
    pub conversation_starter: Option<String>,
    pub estimated_reading_hours: f64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AnalyticsResponse {
    pub top_stats: TopStats,
    pub tagged_users: Vec<TaggedUser>,
    pub user_contributions: Vec<UserContribution>,
    pub emoji_stats: Vec<EmojiStat>,
    pub daily_timeline: Vec<TimelinePoint>,
    pub monthly_timeline: Vec<TimelinePoint>,
    pub weekday_activity: Vec<LabeledCount>,
    pub month_activity: Vec<LabeledCount>,
    pub day_hour_heatmap: Vec<Vec<usize>>, // 7 rows (Mon..Sun) x 24 cols (0..23)
    pub word_cloud: Vec<WordFrequency>,
    pub sentiment: SentimentSummary,
    pub dynamics: ConversationDynamics,
    pub wrapped: WrappedSummary,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchRequest {
    pub chat_id: String,
    pub query: String,
    pub use_regex: bool,
    pub selected_user: Option<String>,
    pub start_date: Option<String>,
    pub end_date: Option<String>,
    pub only_media: bool,
    pub only_links: bool,
    pub offset: usize,
    pub limit: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MessageDto {
    pub id: usize,
    pub date: String,
    pub time: String,
    pub user: String,
    pub text: String,
    pub is_media: bool,
    pub is_deleted: bool,
    pub sentiment: f32,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchResponse {
    pub total_matches: usize,
    pub messages: Vec<MessageDto>,
    pub search_time_ms: u64,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CompareUsersRequest {
    pub chat_id: String,
    pub user_a: String,
    pub user_b: String,
    pub start_date: Option<String>,
    pub end_date: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UserComparisonSide {
    pub user: String,
    pub top_stats: TopStats,
    pub top_emojis: Vec<EmojiStat>,
    pub top_words: Vec<WordFrequency>,
    pub sentiment_avg: f64,
    pub avg_response_minutes: f64,
    pub conversations_started: usize,
    pub weekday_activity: Vec<LabeledCount>,
    pub hourly_activity: Vec<usize>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CompareUsersResponse {
    pub side_a: UserComparisonSide,
    pub side_b: UserComparisonSide,
}
