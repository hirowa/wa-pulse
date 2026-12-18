use crate::ai_sentiment;
use crate::analytics;
use crate::models::*;
use crate::parser;
use crate::state::AppState;
use crate::stopwords;
use std::fs::File;
use std::io::{BufWriter, Write};
use std::sync::atomic::{AtomicU64, Ordering};
use tauri::{AppHandle, State};

static NEXT_CHAT_ID: AtomicU64 = AtomicU64::new(1);

fn summarize_chat(chat: &ParsedChat) -> ChatSummary {
    let min_date = chat
        .messages
        .first()
        .map(|m| m.date_str.clone())
        .unwrap_or_default();
    let max_date = chat
        .messages
        .last()
        .map(|m| m.date_str.clone())
        .unwrap_or_default();

    ChatSummary {
        id: chat.id.clone(),
        name: chat.name.clone(),
        file_path: chat.file_path.clone(),
        total_messages: chat.messages.len(),
        users: chat.users.clone(),
        min_date,
        max_date,
        parse_time_ms: chat.parse_time_ms,
        skipped_system_lines: chat.skipped_system_lines,
    }
}

#[tauri::command]
pub async fn load_chat(
    path: String,
    state: State<'_, AppState>,
) -> Result<ChatSummary, String> {
    let id = format!("chat-{}", NEXT_CHAT_ID.fetch_add(1, Ordering::Relaxed));
    let parsed = tauri::async_runtime::spawn_blocking(move || parser::parse_chat_file(id, &path))
        .await
        .map_err(|e| format!("Worker thread error: {e}"))??;

    let summary = summarize_chat(&parsed);
    let mut guard = state
        .chats
        .write()
        .map_err(|_| "Failed to acquire state write lock".to_string())?;
    guard.insert(parsed.id.clone(), parsed);
    Ok(summary)
}

#[tauri::command]
pub fn list_chats(state: State<'_, AppState>) -> Result<Vec<ChatSummary>, String> {
    let guard = state
        .chats
        .read()
        .map_err(|_| "Failed to acquire state read lock".to_string())?;
    let mut list: Vec<ChatSummary> = guard.values().map(summarize_chat).collect();
    list.sort_by(|a, b| a.id.cmp(&b.id));
    Ok(list)
}

#[tauri::command]
pub fn remove_chat(chat_id: String, state: State<'_, AppState>) -> Result<(), String> {
    let mut guard = state
        .chats
        .write()
        .map_err(|_| "Failed to acquire state write lock".to_string())?;
    guard.remove(&chat_id);
    Ok(())
}

#[tauri::command]
pub async fn get_analytics(
    filter: AnalyticsFilter,
    state: State<'_, AppState>,
) -> Result<AnalyticsResponse, String> {
    let chat = {
        let guard = state
            .chats
            .read()
            .map_err(|_| "Failed to acquire state read lock".to_string())?;
        guard
            .get(&filter.chat_id)
            .cloned()
            .ok_or_else(|| "Chat not found".to_string())?
    };

    tauri::async_runtime::spawn_blocking(move || analytics::compute_analytics(&chat, &filter))
        .await
        .map_err(|e| format!("Analytics worker error: {e}"))
}

#[tauri::command]
pub async fn search_messages(
    req: SearchRequest,
    state: State<'_, AppState>,
) -> Result<SearchResponse, String> {
    let chat = {
        let guard = state
            .chats
            .read()
            .map_err(|_| "Failed to acquire state read lock".to_string())?;
        guard
            .get(&req.chat_id)
            .cloned()
            .ok_or_else(|| "Chat not found".to_string())?
    };

    tauri::async_runtime::spawn_blocking(move || analytics::search_messages(&chat, &req))
        .await
        .map_err(|e| format!("Search worker error: {e}"))?
}

#[tauri::command]
pub async fn compare_users(
    req: CompareUsersRequest,
    state: State<'_, AppState>,
) -> Result<CompareUsersResponse, String> {
    let chat = {
        let guard = state
            .chats
            .read()
            .map_err(|_| "Failed to acquire state read lock".to_string())?;
        guard
            .get(&req.chat_id)
            .cloned()
            .ok_or_else(|| "Chat not found".to_string())?
    };

    tauri::async_runtime::spawn_blocking(move || analytics::compare_users(&chat, &req))
        .await
        .map_err(|e| format!("Compare worker error: {e}"))
}

#[tauri::command]
pub fn get_default_stop_words() -> Vec<String> {
    stopwords::get_default_stop_words_preview()
}

#[tauri::command]
pub async fn export_chat_csv(
    chat_id: String,
    dest_path: String,
    state: State<'_, AppState>,
) -> Result<usize, String> {
    let chat = {
        let guard = state
            .chats
            .read()
            .map_err(|_| "Failed to acquire state read lock".to_string())?;
        guard
            .get(&chat_id)
            .cloned()
            .ok_or_else(|| "Chat not found".to_string())?
    };

    tauri::async_runtime::spawn_blocking(move || {
        let file = File::create(&dest_path).map_err(|e| format!("Failed to create CSV: {e}"))?;
        let mut writer = BufWriter::new(file);
        writeln!(
            writer,
            "id,date,time,user,word_count,emoji_count,link_count,is_media,is_deleted,sentiment,message"
        )
        .map_err(|e| e.to_string())?;

        for m in &chat.messages {
            let user_escaped = m.user_id;
            let user_name = &chat.users[user_escaped];
            let msg_escaped = m.text.replace('"', "\"\"").replace(['\r', '\n'], " ");
            let user_csv = user_name.replace('"', "\"\"");
            writeln!(
                writer,
                "{},{},\"{}\",\"{}\",{},{},{},{},{},{:.4},\"{}\"",
                m.id,
                m.date_str,
                m.time_str,
                user_csv,
                m.word_count,
                m.emoji_count,
                m.link_count,
                m.is_media,
                m.is_deleted,
                m.sentiment,
                msg_escaped
            )
            .map_err(|e| e.to_string())?;
        }
        writer.flush().map_err(|e| e.to_string())?;
        Ok(chat.messages.len())
    })
    .await
    .map_err(|e| format!("CSV export worker error: {e}"))?
}

#[tauri::command]
pub async fn save_text_file(dest_path: String, content: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        std::fs::write(&dest_path, content.as_bytes())
            .map_err(|e| format!("Failed to write file: {e}"))
    })
    .await
    .map_err(|e| format!("File write worker error: {e}"))?
}

#[tauri::command]
pub async fn save_binary_file(dest_path: String, bytes: Vec<u8>) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        std::fs::write(&dest_path, &bytes).map_err(|e| format!("Failed to write file: {e}"))
    })
    .await
    .map_err(|e| format!("File write worker error: {e}"))?
}

#[tauri::command]
pub fn get_ai_model_status() -> AiModelStatus {
    ai_sentiment::get_ai_model_status()
}

#[tauri::command]
pub async fn download_ai_model(app: AppHandle) -> Result<AiModelStatus, String> {
    ai_sentiment::download_ai_model(app).await
}

#[tauri::command]
pub async fn run_ai_sentiment(
    chat_id: String,
    mode: SentimentMode,
    state: State<'_, AppState>,
    app: AppHandle,
) -> Result<AiRunResult, String> {
    let mut messages = {
        let guard = state
            .chats
            .read()
            .map_err(|_| "Failed to acquire state read lock".to_string())?;
        guard
            .get(&chat_id)
            .map(|c| c.messages.clone())
            .ok_or_else(|| "Chat not found".to_string())?
    };

    let (result, updated_messages) = tauri::async_runtime::spawn_blocking(move || {
        let res = ai_sentiment::run_sentiment_scoring(&mut messages, mode, &app)?;
        Ok::<_, String>((res, messages))
    })
    .await
    .map_err(|e| format!("AI sentiment worker error: {e}"))??;

    let mut guard = state
        .chats
        .write()
        .map_err(|_| "Failed to acquire state write lock".to_string())?;
    if let Some(chat) = guard.get_mut(&chat_id) {
        chat.messages = updated_messages;
    }

    Ok(result)
}
