use crate::models::*;
use crate::stopwords;
use ahash::{AHashMap, AHashSet};
use chrono::NaiveDate;
use rayon::prelude::*;
use regex::Regex;
use std::collections::BTreeMap;
use std::sync::OnceLock;
use std::time::Instant;

const WEEKDAYS: [&str; 7] = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
];

const MONTHS: [&str; 12] = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
];

static MENTION_RE: OnceLock<Regex> = OnceLock::new();

fn mention_regex() -> &'static Regex {
    MENTION_RE.get_or_init(|| Regex::new(r"@(\d{7,15}|[\p{L}\p{N}_]{2,32})").unwrap())
}

fn filter_messages<'a>(
    chat: &'a ParsedChat,
    selected_user: Option<&str>,
    start_date: Option<&str>,
    end_date: Option<&str>,
) -> Vec<&'a ChatMessage> {
    let target_uid = selected_user
        .filter(|&u| !u.is_empty() && u != "All")
        .and_then(|u| chat.users.iter().position(|name| name == u));

    let start = start_date.filter(|s| !s.is_empty());
    let end = end_date.filter(|s| !s.is_empty());

    chat.messages
        .par_iter()
        .filter(|m| {
            if let Some(uid) = target_uid {
                if m.user_id != uid {
                    return false;
                }
            }
            if let Some(s) = start {
                if m.date_str.as_str() < s {
                    return false;
                }
            }
            if let Some(e) = end {
                if m.date_str.as_str() > e {
                    return false;
                }
            }
            true
        })
        .collect()
}

fn compute_top_stats_inner(msgs: &[&ChatMessage], start_time: Instant) -> TopStats {
    let (total_words, media_shared, links_shared, emojis_shared, deleted_messages) = msgs
        .par_iter()
        .fold(
            || (0usize, 0usize, 0usize, 0usize, 0usize),
            |acc, m| {
                (
                    acc.0 + m.word_count as usize,
                    acc.1 + usize::from(m.is_media),
                    acc.2 + m.link_count as usize,
                    acc.3 + m.emoji_count as usize,
                    acc.4 + usize::from(m.is_deleted),
                )
            },
        )
        .reduce(
            || (0, 0, 0, 0, 0),
            |a, b| (a.0 + b.0, a.1 + b.1, a.2 + b.2, a.3 + b.3, a.4 + b.4),
        );

    let mut days = AHashSet::new();
    for m in msgs {
        days.insert(m.date_str.as_str());
    }
    let active_days = days.len().max(1);
    let total_messages = msgs.len();
    let avg_words_per_message = if total_messages > 0 {
        total_words as f64 / total_messages as f64
    } else {
        0.0
    };
    let avg_messages_per_day = if total_messages > 0 {
        total_messages as f64 / active_days as f64
    } else {
        0.0
    };

    TopStats {
        total_messages,
        total_words,
        avg_words_per_message,
        media_shared,
        links_shared,
        emojis_shared,
        deleted_messages,
        active_days: days.len(),
        avg_messages_per_day,
        compute_time_ms: start_time.elapsed().as_millis() as u64,
    }
}

fn compute_emoji_stats(msgs: &[&ChatMessage]) -> Vec<EmojiStat> {
    let counts: AHashMap<String, usize> = msgs
        .par_iter()
        .filter(|m| m.emoji_count > 0)
        .fold(AHashMap::new, |mut map, m| {
            for ch in m.text.chars() {
                if (ch as u32) >= 0x203C {
                    let mut buf = [0u8; 4];
                    let s = ch.encode_utf8(&mut buf);
                    if emojis::get(s).is_some() {
                        *map.entry(s.to_string()).or_insert(0) += 1;
                    }
                }
            }
            map
        })
        .reduce(AHashMap::new, |mut a, b| {
            for (k, v) in b {
                *a.entry(k).or_insert(0) += v;
            }
            a
        });

    let total: usize = counts.values().sum();
    let mut list: Vec<EmojiStat> = counts
        .into_iter()
        .map(|(emoji, frequency)| {
            let name = emojis::get(&emoji)
                .map(|e| e.name().to_string())
                .unwrap_or_else(|| "Emoji".to_string());
            let percentage = if total > 0 {
                (frequency as f64 / total as f64) * 100.0
            } else {
                0.0
            };
            EmojiStat {
                emoji,
                name,
                frequency,
                percentage,
            }
        })
        .collect();

    list.sort_by(|a, b| b.frequency.cmp(&a.frequency));
    list.truncate(60);
    list
}

fn compute_word_cloud(
    msgs: &[&ChatMessage],
    stop_words: &AHashSet<String>,
    limit: usize,
) -> Vec<WordFrequency> {
    let counts: AHashMap<String, usize> = msgs
        .par_iter()
        .filter(|m| !m.is_media && !m.is_deleted && m.word_count > 0)
        .fold(AHashMap::new, |mut map, m| {
            for raw in m.text.split_whitespace() {
                let lower = raw.to_lowercase();
                if lower.starts_with("http://")
                    || lower.starts_with("https://")
                    || lower.starts_with("www.")
                    || lower.starts_with('@')
                {
                    continue;
                }
                let cleaned: String = lower
                    .trim_matches(|c: char| !c.is_alphanumeric())
                    .chars()
                    .filter(|c| c.is_alphanumeric() || *c == '\'' || *c == '-')
                    .collect();

                if cleaned.chars().count() < 2 {
                    continue;
                }
                if cleaned.chars().all(|c| c.is_ascii_digit()) {
                    continue;
                }
                if stop_words.contains(&cleaned) {
                    continue;
                }
                *map.entry(cleaned).or_insert(0) += 1;
            }
            map
        })
        .reduce(AHashMap::new, |mut a, b| {
            for (k, v) in b {
                *a.entry(k).or_insert(0) += v;
            }
            a
        });

    let mut vec: Vec<WordFrequency> = counts
        .into_iter()
        .map(|(word, frequency)| WordFrequency { word, frequency })
        .collect();
    vec.sort_by(|a, b| b.frequency.cmp(&a.frequency));
    vec.truncate(limit);
    vec
}

fn compute_tagged_users(msgs: &[&ChatMessage]) -> Vec<TaggedUser> {
    let re = mention_regex();
    let counts: AHashMap<String, usize> = msgs
        .par_iter()
        .fold(AHashMap::new, |mut map, m| {
            for cap in re.captures_iter(&m.text) {
                if let Some(matched) = cap.get(1) {
                    let raw = matched.as_str();
                    let formatted = if raw.chars().all(|c| c.is_ascii_digit()) {
                        format!("+{raw}")
                    } else {
                        format!("@{raw}")
                    };
                    *map.entry(formatted).or_insert(0) += 1;
                }
            }
            map
        })
        .reduce(AHashMap::new, |mut a, b| {
            for (k, v) in b {
                *a.entry(k).or_insert(0) += v;
            }
            a
        });

    let mut list: Vec<TaggedUser> = counts
        .into_iter()
        .map(|(user, frequency)| TaggedUser { user, frequency })
        .collect();
    list.sort_by(|a, b| b.frequency.cmp(&a.frequency));
    list.truncate(20);
    list
}

fn compute_dynamics(chat: &ParsedChat, msgs: &[&ChatMessage]) -> ConversationDynamics {
    let num_users = chat.users.len();
    let mut response_times: Vec<Vec<f64>> = vec![Vec::new(); num_users];
    let mut starters: Vec<usize> = vec![0; num_users];
    let mut max_consec: Vec<usize> = vec![0; num_users];
    let mut current_consec: Vec<usize> = vec![0; num_users];
    let mut night_msgs: Vec<usize> = vec![0; num_users];
    let mut total_user_msgs: Vec<usize> = vec![0; num_users];

    let mut total_sessions = 0usize;
    let mut last_ts: Option<i64> = None;
    let mut last_uid: Option<usize> = None;

    const SESSION_GAP_SECS: i64 = 4 * 3600;
    const MAX_REPLY_SECS: i64 = 6 * 3600;

    let mut unique_dates: Vec<&str> = Vec::new();

    for &m in msgs {
        let uid = m.user_id;
        total_user_msgs[uid] += 1;
        if m.hour >= 22 || m.hour <= 4 {
            night_msgs[uid] += 1;
        }

        if unique_dates.last().copied() != Some(m.date_str.as_str()) {
            unique_dates.push(m.date_str.as_str());
        }

        if let Some(prev_ts) = last_ts {
            let delta = m.timestamp - prev_ts;
            if delta >= SESSION_GAP_SECS {
                total_sessions += 1;
                starters[uid] += 1;
            }
            if let Some(prev_uid) = last_uid {
                if prev_uid != uid && delta >= 0 && delta <= MAX_REPLY_SECS {
                    response_times[uid].push(delta as f64 / 60.0);
                }
            }
        } else {
            total_sessions = 1;
            starters[uid] += 1;
        }

        if last_uid == Some(uid) {
            current_consec[uid] += 1;
        } else {
            if let Some(prev_uid) = last_uid {
                current_consec[prev_uid] = 0;
            }
            current_consec[uid] = 1;
        }
        if current_consec[uid] > max_consec[uid] {
            max_consec[uid] = current_consec[uid];
        }

        last_ts = Some(m.timestamp);
        last_uid = Some(uid);
    }

    let mut longest_streak_days = if unique_dates.is_empty() { 0 } else { 1 };
    let mut cur_streak = 1usize;
    let mut streak_start = unique_dates.first().copied().unwrap_or("");
    let mut best_streak_range = if unique_dates.is_empty() {
        String::new()
    } else {
        format!("{streak_start} → {streak_start}")
    };

    let mut longest_gap_days = 0.0f64;
    let mut longest_gap_range = String::new();

    for w in unique_dates.windows(2) {
        if let (Ok(d1), Ok(d2)) = (
            NaiveDate::parse_from_str(w[0], "%Y-%m-%d"),
            NaiveDate::parse_from_str(w[1], "%Y-%m-%d"),
        ) {
            let diff = (d2 - d1).num_days();
            if diff == 1 {
                cur_streak += 1;
                if cur_streak > longest_streak_days {
                    longest_streak_days = cur_streak;
                    best_streak_range = format!("{streak_start} → {}", w[1]);
                }
            } else {
                cur_streak = 1;
                streak_start = w[1];
                if (diff as f64) > longest_gap_days {
                    longest_gap_days = diff as f64;
                    longest_gap_range = format!("{} → {}", w[0], w[1]);
                }
            }
        }
    }

    let mut user_dynamics: Vec<UserDynamics> = (0..num_users)
        .filter(|&uid| total_user_msgs[uid] > 0)
        .map(|uid| {
            let mut rts = response_times[uid].clone();
            let avg_response_minutes = if rts.is_empty() {
                0.0
            } else {
                rts.iter().sum::<f64>() / rts.len() as f64
            };
            let median_response_minutes = if rts.is_empty() {
                0.0
            } else {
                rts.sort_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));
                rts[rts.len() / 2]
            };
            let night_owl_pct = if total_user_msgs[uid] > 0 {
                (night_msgs[uid] as f64 / total_user_msgs[uid] as f64) * 100.0
            } else {
                0.0
            };

            UserDynamics {
                user: chat.users[uid].clone(),
                avg_response_minutes,
                median_response_minutes,
                conversations_started: starters[uid],
                max_consecutive_messages: max_consec[uid],
                night_owl_pct,
            }
        })
        .collect();

    user_dynamics.sort_by(|a, b| b.conversations_started.cmp(&a.conversations_started));

    ConversationDynamics {
        longest_streak_days,
        longest_streak_range: best_streak_range,
        longest_gap_days,
        longest_gap_range,
        total_sessions,
        user_dynamics,
    }
}

pub fn compute_analytics(chat: &ParsedChat, filter: &AnalyticsFilter) -> AnalyticsResponse {
    let start = Instant::now();
    let msgs = filter_messages(
        chat,
        filter.selected_user.as_deref(),
        filter.start_date.as_deref(),
        filter.end_date.as_deref(),
    );

    let stop_words = stopwords::build_stop_word_set(
        filter.include_default_stop_words,
        &filter.custom_stop_words,
    );

    let (
        (top_stats, emoji_stats),
        ((word_cloud, tagged_users), dynamics),
    ) = rayon::join(
        || {
            rayon::join(
                || compute_top_stats_inner(&msgs, start),
                || compute_emoji_stats(&msgs),
            )
        },
        || {
            rayon::join(
                || {
                    rayon::join(
                        || compute_word_cloud(&msgs, &stop_words, 120),
                        || compute_tagged_users(&msgs),
                    )
                },
                || compute_dynamics(chat, &msgs),
            )
        },
    );

    let num_users = chat.users.len();
    let mut user_msg_counts = vec![0usize; num_users];
    let mut user_word_counts = vec![0usize; num_users];
    let mut user_media_counts = vec![0usize; num_users];
    let mut user_emoji_counts = vec![0usize; num_users];
    let mut user_link_counts = vec![0usize; num_users];

    let mut user_sent_sum = vec![0.0f64; num_users];
    let mut user_sent_pos = vec![0usize; num_users];
    let mut user_sent_neg = vec![0usize; num_users];
    let mut user_sent_neu = vec![0usize; num_users];
    let mut user_sent_total = vec![0usize; num_users];

    let mut daily_map: BTreeMap<String, usize> = BTreeMap::new();
    let mut monthly_map: BTreeMap<String, usize> = BTreeMap::new();
    let mut monthly_sent_map: BTreeMap<String, (f64, usize)> = BTreeMap::new();
    let mut weekday_counts = [0usize; 7];
    let mut month_counts = [0usize; 12];
    let mut heatmap = vec![vec![0usize; 24]; 7];

    let mut total_pos = 0usize;
    let mut total_neg = 0usize;
    let mut total_neu = 0usize;
    let mut total_sent_sum = 0.0f64;
    let mut total_sent_n = 0usize;

    for &m in &msgs {
        let uid = m.user_id;
        user_msg_counts[uid] += 1;
        user_word_counts[uid] += m.word_count as usize;
        if m.is_media {
            user_media_counts[uid] += 1;
        }
        user_emoji_counts[uid] += m.emoji_count as usize;
        user_link_counts[uid] += m.link_count as usize;

        *daily_map.entry(m.date_str.clone()).or_insert(0) += 1;
        let ym = format!("{:04}-{:02}", m.year, m.month);
        *monthly_map.entry(ym.clone()).or_insert(0) += 1;

        let wd = (m.weekday as usize).min(6);
        let mo = (m.month as usize).saturating_sub(1).min(11);
        let hr = (m.hour as usize).min(23);
        weekday_counts[wd] += 1;
        month_counts[mo] += 1;
        heatmap[wd][hr] += 1;

        if !m.is_media && !m.is_deleted {
            let s = m.sentiment as f64;
            user_sent_sum[uid] += s;
            user_sent_total[uid] += 1;
            total_sent_sum += s;
            total_sent_n += 1;

            let entry = monthly_sent_map.entry(ym).or_insert((0.0, 0));
            entry.0 += s;
            entry.1 += 1;

            if s > 0.05 {
                total_pos += 1;
                user_sent_pos[uid] += 1;
            } else if s < -0.05 {
                total_neg += 1;
                user_sent_neg[uid] += 1;
            } else {
                total_neu += 1;
                user_sent_neu[uid] += 1;
            }
        }
    }

    let total_msgs_f = msgs.len().max(1) as f64;
    let mut user_contributions: Vec<UserContribution> = (0..num_users)
        .filter(|&uid| user_msg_counts[uid] > 0)
        .map(|uid| {
            let mc = user_msg_counts[uid];
            let wc = user_word_counts[uid];
            UserContribution {
                user: chat.users[uid].clone(),
                message_count: mc,
                percentage: (mc as f64 / total_msgs_f) * 100.0,
                word_count: wc,
                avg_words: wc as f64 / mc as f64,
                media_count: user_media_counts[uid],
                emoji_count: user_emoji_counts[uid],
                link_count: user_link_counts[uid],
            }
        })
        .collect();
    user_contributions.sort_by(|a, b| b.message_count.cmp(&a.message_count));

    let daily_timeline: Vec<TimelinePoint> = daily_map
        .into_iter()
        .map(|(date, count)| TimelinePoint { date, count })
        .collect();

    let monthly_timeline: Vec<TimelinePoint> = monthly_map
        .into_iter()
        .map(|(date, count)| TimelinePoint { date, count })
        .collect();

    let weekday_activity: Vec<LabeledCount> = WEEKDAYS
        .iter()
        .enumerate()
        .map(|(i, &label)| LabeledCount {
            label: label.to_string(),
            count: weekday_counts[i],
        })
        .collect();

    let month_activity: Vec<LabeledCount> = MONTHS
        .iter()
        .enumerate()
        .map(|(i, &label)| LabeledCount {
            label: label.to_string(),
            count: month_counts[i],
        })
        .collect();

    let mut user_breakdown: Vec<UserSentiment> = (0..num_users)
        .filter(|&uid| user_sent_total[uid] > 0)
        .map(|uid| UserSentiment {
            user: chat.users[uid].clone(),
            avg_score: user_sent_sum[uid] / user_sent_total[uid] as f64,
            positive: user_sent_pos[uid],
            negative: user_sent_neg[uid],
            neutral: user_sent_neu[uid],
        })
        .collect();
    user_breakdown.sort_by(|a, b| {
        b.avg_score
            .partial_cmp(&a.avg_score)
            .unwrap_or(std::cmp::Ordering::Equal)
    });

    let most_positive_user = user_breakdown.first().map(|u| u.user.clone());
    let most_negative_user = user_breakdown.last().map(|u| u.user.clone());
    let most_neutral_user = user_breakdown
        .iter()
        .max_by(|a, b| {
            let total_a = (a.positive + a.neutral + a.negative).max(1) as f64;
            let total_b = (b.positive + b.neutral + b.negative).max(1) as f64;
            let pct_a = a.neutral as f64 / total_a;
            let pct_b = b.neutral as f64 / total_b;
            pct_a
                .partial_cmp(&pct_b)
                .unwrap_or(std::cmp::Ordering::Equal)
        })
        .map(|u| u.user.clone());

    let monthly_trend: Vec<SentimentTrendPoint> = monthly_sent_map
        .into_iter()
        .map(|(month, (sum, n))| SentimentTrendPoint {
            month,
            avg_score: if n > 0 { sum / n as f64 } else { 0.0 },
        })
        .collect();

    let sentiment = SentimentSummary {
        positive: total_pos,
        negative: total_neg,
        neutral: total_neu,
        avg_compound: if total_sent_n > 0 {
            total_sent_sum / total_sent_n as f64
        } else {
            0.0
        },
        most_positive_user,
        most_negative_user,
        most_neutral_user,
        user_breakdown,
        monthly_trend,
    };

    let (busiest_date, busiest_date_count) = daily_timeline
        .iter()
        .max_by_key(|p| p.count)
        .map(|p| (p.date.clone(), p.count))
        .unwrap_or_else(|| ("N/A".to_string(), 0));

    let mut hour_totals = [0usize; 24];
    for row in &heatmap {
        for (h, &v) in row.iter().enumerate() {
            hour_totals[h] += v;
        }
    }
    let peak_hour = hour_totals
        .iter()
        .enumerate()
        .max_by_key(|&(_, &v)| v)
        .map(|(h, _)| h as u32)
        .unwrap_or(0);

    let peak_weekday = weekday_activity
        .iter()
        .max_by_key(|w| w.count)
        .map(|w| w.label.clone())
        .unwrap_or_else(|| "N/A".to_string());

    let fastest = dynamics
        .user_dynamics
        .iter()
        .filter(|u| u.avg_response_minutes > 0.0)
        .min_by(|a, b| {
            a.median_response_minutes
                .partial_cmp(&b.median_response_minutes)
                .unwrap_or(std::cmp::Ordering::Equal)
        });

    let wrapped = WrappedSummary {
        total_messages: top_stats.total_messages,
        total_days: top_stats.active_days,
        busiest_date,
        busiest_date_count,
        peak_hour,
        peak_weekday,
        top_emoji: emoji_stats.first().map(|e| e.emoji.clone()),
        top_word: word_cloud.first().map(|w| w.word.clone()),
        top_chatter: user_contributions.first().map(|u| u.user.clone()),
        fastest_responder: fastest.map(|u| u.user.clone()),
        fastest_response_minutes: fastest.map(|u| u.median_response_minutes),
        conversation_starter: dynamics.user_dynamics.first().map(|u| u.user.clone()),
        estimated_reading_hours: (top_stats.total_words as f64) / (200.0 * 60.0),
    };

    AnalyticsResponse {
        top_stats,
        tagged_users,
        user_contributions,
        emoji_stats,
        daily_timeline,
        monthly_timeline,
        weekday_activity,
        month_activity,
        day_hour_heatmap: heatmap,
        word_cloud,
        sentiment,
        dynamics,
        wrapped,
    }
}

pub fn search_messages(chat: &ParsedChat, req: &SearchRequest) -> Result<SearchResponse, String> {
    let start = Instant::now();
    let compiled_re = if req.use_regex && !req.query.trim().is_empty() {
        Some(Regex::new(&req.query).map_err(|e| format!("Invalid regex: {e}"))?)
    } else {
        None
    };
    let query_lower = req.query.trim().to_lowercase();

    let target_uid = req
        .selected_user
        .as_deref()
        .filter(|&u| !u.is_empty() && u != "All")
        .and_then(|u| chat.users.iter().position(|name| name == u));

    let start_date = req.start_date.as_deref().filter(|s| !s.is_empty());
    let end_date = req.end_date.as_deref().filter(|s| !s.is_empty());

    let matched_indices: Vec<usize> = chat
        .messages
        .par_iter()
        .enumerate()
        .filter_map(|(idx, m)| {
            if let Some(uid) = target_uid {
                if m.user_id != uid {
                    return None;
                }
            }
            if let Some(s) = start_date {
                if m.date_str.as_str() < s {
                    return None;
                }
            }
            if let Some(e) = end_date {
                if m.date_str.as_str() > e {
                    return None;
                }
            }
            if req.only_media && !m.is_media {
                return None;
            }
            if req.only_links && m.link_count == 0 {
                return None;
            }
            if let Some(ref re) = compiled_re {
                if !re.is_match(&m.text) {
                    return None;
                }
            } else if !query_lower.is_empty() && !m.text.to_lowercase().contains(&query_lower) {
                return None;
            }
            Some(idx)
        })
        .collect();

    let total_matches = matched_indices.len();
    let end_idx = (req.offset + req.limit).min(total_matches);
    let page = if req.offset < total_matches {
        matched_indices[req.offset..end_idx]
            .iter()
            .map(|&idx| {
                let m = &chat.messages[idx];
                MessageDto {
                    id: m.id,
                    date: m.date_str.clone(),
                    time: m.time_str.clone(),
                    user: chat.users[m.user_id].clone(),
                    text: m.text.clone(),
                    is_media: m.is_media,
                    is_deleted: m.is_deleted,
                    sentiment: m.sentiment,
                }
            })
            .collect()
    } else {
        Vec::new()
    };

    Ok(SearchResponse {
        total_matches,
        messages: page,
        search_time_ms: start.elapsed().as_millis() as u64,
    })
}

pub fn compare_users(chat: &ParsedChat, req: &CompareUsersRequest) -> CompareUsersResponse {
    let build_side = |user: &str| -> UserComparisonSide {
        let filter = AnalyticsFilter {
            chat_id: req.chat_id.clone(),
            selected_user: Some(user.to_string()),
            start_date: req.start_date.clone(),
            end_date: req.end_date.clone(),
            custom_stop_words: Vec::new(),
            include_default_stop_words: true,
        };
        let res = compute_analytics(chat, &filter);
        let dyn_user = res.dynamics.user_dynamics.first();
        let mut hourly = vec![0usize; 24];
        for row in &res.day_hour_heatmap {
            for (h, &v) in row.iter().enumerate() {
                hourly[h] += v;
            }
        }
        UserComparisonSide {
            user: user.to_string(),
            top_stats: res.top_stats,
            top_emojis: res.emoji_stats.into_iter().take(10).collect(),
            top_words: res.word_cloud.into_iter().take(15).collect(),
            sentiment_avg: res.sentiment.avg_compound,
            avg_response_minutes: dyn_user.map(|d| d.avg_response_minutes).unwrap_or(0.0),
            conversations_started: dyn_user.map(|d| d.conversations_started).unwrap_or(0),
            weekday_activity: res.weekday_activity,
            hourly_activity: hourly,
        }
    };

    let (side_a, side_b) = rayon::join(|| build_side(&req.user_a), || build_side(&req.user_b));
    CompareUsersResponse { side_a, side_b }
}
