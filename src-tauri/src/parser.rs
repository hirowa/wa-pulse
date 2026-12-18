use crate::models::{ChatMessage, ParsedChat};
use crate::sentiment;
use ahash::AHashMap;
use chrono::{Datelike, NaiveDate, NaiveDateTime, NaiveTime, Timelike};
use memchr::memchr_iter;
use rayon::prelude::*;
use std::fs::File;
use std::io::Read;
use std::path::Path;
use std::time::Instant;
use zip::ZipArchive;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum DateOrder {
    MonthFirst,
    DayFirst,
    YearFirst,
}

struct RawHeader {
    d1: u32,
    d2: u32,
    d3: u32,
    hour: u32,
    minute: u32,
    second: u32,
    rest: usize, // byte offset in line where "User: msg" or system notice begins
    time_str: String,
}

fn read_chat_bytes(path: &Path) -> Result<(String, Vec<u8>), String> {
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_lowercase())
        .unwrap_or_default();

    if ext == "zip" {
        let file = File::open(path).map_err(|e| format!("Failed to open zip: {e}"))?;
        let mut archive =
            ZipArchive::new(file).map_err(|e| format!("Invalid zip archive: {e}"))?;

        let mut best_idx: Option<usize> = None;
        let mut best_size: u64 = 0;

        for i in 0..archive.len() {
            let entry = archive
                .by_index(i)
                .map_err(|e| format!("Zip entry error: {e}"))?;
            let name = entry.name().to_lowercase();
            if name.ends_with(".txt") && !name.starts_with("__macosx") {
                if name.ends_with("_chat.txt") {
                    best_idx = Some(i);
                    break;
                }
                if entry.size() >= best_size {
                    best_size = entry.size();
                    best_idx = Some(i);
                }
            }
        }

        let idx = best_idx.ok_or_else(|| "No .txt chat file found inside .zip".to_string())?;
        let mut entry = archive
            .by_index(idx)
            .map_err(|e| format!("Failed to read zip entry: {e}"))?;
        let entry_name = Path::new(entry.name())
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("WhatsApp Chat")
            .to_string();
        let mut buf = Vec::with_capacity(entry.size() as usize);
        entry
            .read_to_end(&mut buf)
            .map_err(|e| format!("Failed to decompress chat: {e}"))?;
        Ok((entry_name, buf))
    } else {
        let buf = std::fs::read(path).map_err(|e| format!("Failed to read file: {e}"))?;
        let name = path
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("WhatsApp Chat")
            .to_string();
        Ok((name, buf))
    }
}

#[inline]
fn strip_bidi_and_bom(s: &str) -> &str {
    s.trim_start_matches(|c: char| c == '\u{feff}' || c == '\u{200e}' || c == '\u{200f}')
}

fn parse_header(line: &str) -> Option<RawHeader> {
    let clean = strip_bidi_and_bom(line);
    let offset = line.len() - clean.len();
    let bytes = clean.as_bytes();
    if bytes.is_empty() {
        return None;
    }

    let is_ios = bytes[0] == b'[';
    let body = if is_ios { &clean[1..] } else { clean };

    let comma_pos = body.find(',')?;
    if comma_pos < 5 || comma_pos > 12 {
        return None;
    }
    let date_part = body[..comma_pos].trim();
    let sep = if date_part.contains('/') {
        '/'
    } else if date_part.contains('.') {
        '.'
    } else if date_part.contains('-') {
        '-'
    } else {
        return None;
    };

    let mut dp = date_part.split(sep);
    let d1: u32 = dp.next()?.trim().parse().ok()?;
    let d2: u32 = dp.next()?.trim().parse().ok()?;
    let d3: u32 = dp.next()?.trim().parse().ok()?;
    if dp.next().is_some() {
        return None;
    }

    let after_comma = body[comma_pos + 1..].trim_start();
    let after_comma_offset = clean.len() - after_comma.len();

    let (time_raw, rest_start_in_clean) = if is_ios {
        let close_bracket = after_comma.find(']')?;
        let t = after_comma[..close_bracket].trim();
        let after_bracket = &after_comma[close_bracket + 1..];
        let trimmed_after = after_bracket.trim_start();
        let consumed = after_comma_offset + close_bracket + 1 + (after_bracket.len() - trimmed_after.len());
        (t, consumed)
    } else {
        let dash_pos = after_comma.find(" - ")?;
        let t = after_comma[..dash_pos].trim();
        let consumed = after_comma_offset + dash_pos + 3;
        (t, consumed)
    };

    let (hour, minute, second) = parse_time_str(time_raw)?;

    Some(RawHeader {
        d1,
        d2,
        d3,
        hour,
        minute,
        second,
        rest: offset + rest_start_in_clean,
        time_str: time_raw.replace(['\u{202f}', '\u{00a0}'], " "),
    })
}

fn parse_time_str(raw: &str) -> Option<(u32, u32, u32)> {
    let normalized = raw
        .replace(['\u{202f}', '\u{00a0}'], " ")
        .trim()
        .to_lowercase();

    let is_pm = normalized.contains("pm") || normalized.contains("p. m.") || normalized.contains("p.m.");
    let is_am = normalized.contains("am") || normalized.contains("a. m.") || normalized.contains("a.m.");

    let digits_only: String = normalized
        .chars()
        .take_while(|c| c.is_ascii_digit() || *c == ':')
        .collect();

    let mut parts = digits_only.split(':');
    let mut hour: u32 = parts.next()?.parse().ok()?;
    let minute: u32 = parts.next()?.parse().ok()?;
    let second: u32 = match parts.next() {
        Some(s) if !s.is_empty() => s.parse().ok()?,
        _ => 0,
    };

    if minute > 59 || second > 59 || hour > 23 {
        return None;
    }

    if is_pm && hour < 12 {
        hour += 12;
    } else if is_am && hour == 12 {
        hour = 0;
    }

    Some((hour, minute, second))
}

fn infer_date_order(lines: &[&str]) -> DateOrder {
    let mut sample_count = 0;
    for line in lines {
        if let Some(h) = parse_header(line) {
            if h.d1 > 31 {
                return DateOrder::YearFirst;
            }
            if h.d1 > 12 {
                return DateOrder::DayFirst;
            }
            if h.d2 > 12 {
                return DateOrder::MonthFirst;
            }
            sample_count += 1;
            if sample_count > 500 {
                break;
            }
        }
    }
    DateOrder::MonthFirst
}

#[inline]
fn build_datetime(h: &RawHeader, order: DateOrder) -> Option<NaiveDateTime> {
    let (year_raw, month, day) = match order {
        DateOrder::MonthFirst => (h.d3, h.d1, h.d2),
        DateOrder::DayFirst => (h.d3, h.d2, h.d1),
        DateOrder::YearFirst => (h.d1, h.d2, h.d3),
    };
    let year = if year_raw < 100 {
        2000 + year_raw as i32
    } else {
        year_raw as i32
    };
    let date = NaiveDate::from_ymd_opt(year, month, day)?;
    let time = NaiveTime::from_hms_opt(h.hour, h.minute, h.second)?;
    Some(NaiveDateTime::new(date, time))
}

#[inline]
fn count_links(text: &str) -> u32 {
    let mut count = 0u32;
    for token in text.split_whitespace() {
        let lower = token.to_ascii_lowercase();
        if lower.starts_with("http://")
            || lower.starts_with("https://")
            || lower.starts_with("www.")
        {
            count += 1;
        }
    }
    count
}

#[inline]
fn count_emojis(text: &str) -> u32 {
    let mut count = 0u32;
    for ch in text.chars() {
        let code = ch as u32;
        if code >= 0x203C && emojis::get(&ch.to_string()).is_some() {
            count += 1;
        }
    }
    count
}

#[inline]
fn is_media_message(text: &str) -> bool {
    let t = strip_bidi_and_bom(text).trim();
    t == "<Media omitted>"
        || t == "image omitted"
        || t == "video omitted"
        || t == "audio omitted"
        || t == "sticker omitted"
        || t == "GIF omitted"
        || t == "document omitted"
        || t.eq_ignore_ascii_case("<multimedia omitido>")
        || t.eq_ignore_ascii_case("imagen omitida")
        || t.eq_ignore_ascii_case("video omitido")
        || t.eq_ignore_ascii_case("audio omitido")
        || t.eq_ignore_ascii_case("sticker omitido")
}

#[inline]
fn is_deleted_message(text: &str) -> bool {
    let t = strip_bidi_and_bom(text).trim();
    t == "This message was deleted"
        || t == "You deleted this message"
        || t == "Se eliminó este mensaje"
        || t == "Eliminaste este mensaje"
}

pub fn parse_chat_file(id: String, path_str: &str) -> Result<ParsedChat, String> {
    let start = Instant::now();
    let path = Path::new(path_str);
    let (name, raw_bytes) = read_chat_bytes(path)?;
    let content = String::from_utf8_lossy(&raw_bytes);

    let bytes = content.as_bytes();
    let mut lines: Vec<&str> = Vec::with_capacity(bytes.len() / 48 + 64);
    let mut prev = 0usize;
    for pos in memchr_iter(b'\n', bytes) {
        let end = if pos > prev && bytes[pos - 1] == b'\r' {
            pos - 1
        } else {
            pos
        };
        lines.push(&content[prev..end]);
        prev = pos + 1;
    }
    if prev < bytes.len() {
        lines.push(&content[prev..]);
    }

    let order = infer_date_order(&lines);

    struct DraftMessage {
        dt: NaiveDateTime,
        time_str: String,
        user_id: usize,
        text: String,
    }

    let mut drafts: Vec<DraftMessage> = Vec::with_capacity(lines.len() / 2);
    let mut users: Vec<String> = Vec::new();
    let mut user_map: AHashMap<String, usize> = AHashMap::new();
    let mut skipped_system_lines = 0usize;

    for line in lines {
        if let Some(h) = parse_header(line) {
            if let Some(dt) = build_datetime(&h, order) {
                let body = &line[h.rest..];
                if let Some(colon_pos) = body.find(": ") {
                    let user_raw = strip_bidi_and_bom(&body[..colon_pos]).trim();
                    let msg_raw = &body[colon_pos + 2..];

                    if !user_raw.is_empty() {
                        let uid = if let Some(&existing) = user_map.get(user_raw) {
                            existing
                        } else {
                            let new_id = users.len();
                            let owned = user_raw.to_string();
                            users.push(owned.clone());
                            user_map.insert(owned, new_id);
                            new_id
                        };

                        drafts.push(DraftMessage {
                            dt,
                            time_str: h.time_str,
                            user_id: uid,
                            text: msg_raw.to_string(),
                        });
                        continue;
                    }
                }
                skipped_system_lines += 1;
                continue;
            }
        }

        if let Some(last) = drafts.last_mut() {
            if !last.text.is_empty() {
                last.text.push('\n');
            }
            last.text.push_str(line);
        }
    }

    if drafts.is_empty() {
        return Err("No valid WhatsApp messages could be parsed from this file.".to_string());
    }

    let messages: Vec<ChatMessage> = drafts
        .into_par_iter()
        .enumerate()
        .map(|(idx, d)| {
            let is_media = is_media_message(&d.text);
            let is_deleted = is_deleted_message(&d.text);
            let word_count = if is_media || is_deleted {
                0
            } else {
                d.text.split_whitespace().count() as u32
            };
            let emoji_count = if is_media || is_deleted {
                0
            } else {
                count_emojis(&d.text)
            };
            let link_count = if is_media || is_deleted {
                0
            } else {
                count_links(&d.text)
            };
            let sent = if is_media || is_deleted {
                0.0
            } else {
                sentiment::score_message(&d.text)
            };

            let date_str = format!(
                "{:04}-{:02}-{:02}",
                d.dt.year(),
                d.dt.month(),
                d.dt.day()
            );

            ChatMessage {
                id: idx,
                timestamp: d.dt.and_utc().timestamp(),
                date_str,
                time_str: d.time_str,
                year: d.dt.year(),
                month: d.dt.month(),
                weekday: d.dt.weekday().num_days_from_monday(),
                hour: d.dt.hour(),
                user_id: d.user_id,
                text: d.text,
                word_count,
                emoji_count,
                link_count,
                is_media,
                is_deleted,
                lexicon_sentiment: sent,
                sentiment: sent,
            }
        })
        .collect();

    let parse_time_ms = start.elapsed().as_millis() as u64;

    Ok(ParsedChat {
        id,
        name,
        file_path: path_str.to_string(),
        users,
        messages,
        parse_time_ms,
        skipped_system_lines,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::analytics;
    use crate::models::AnalyticsFilter;

    #[test]
    fn test_parse_android_and_ios_headers() {
        assert!(parse_header("5/19/18, 1:07\u{202f}PM - HiroWa: hello").is_some());
        assert!(parse_header("[19/05/2023, 13:07:32] Alice: Hola!").is_some());
        assert!(parse_header("19.05.2023, 21:45 - Bob: test").is_some());
        assert!(parse_header("just a continuation line").is_none());
    }

    #[test]
    fn test_parse_sample_chatstat_file() {
        let sample = Path::new("../ChatStat/WhatsApp Chat with HiroWa.txt");
        if sample.exists() {
            let parsed = parse_chat_file("test-1".to_string(), sample.to_str().unwrap())
                .expect("Should parse sample chat");
            assert!(!parsed.messages.is_empty());
            assert!(!parsed.users.is_empty());

            let res = analytics::compute_analytics(
                &parsed,
                &AnalyticsFilter {
                    chat_id: "test-1".to_string(),
                    selected_user: None,
                    start_date: None,
                    end_date: None,
                    custom_stop_words: vec![],
                    include_default_stop_words: true,
                },
            );
            assert_eq!(res.top_stats.total_messages, parsed.messages.len());
        }
    }
}
