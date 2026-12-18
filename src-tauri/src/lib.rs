mod ai_sentiment;
mod analytics;
mod commands;
mod models;
mod parser;
mod sentiment;
mod state;
mod stopwords;

use state::AppState;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(AppState::default())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::load_chat,
            commands::list_chats,
            commands::remove_chat,
            commands::get_analytics,
            commands::search_messages,
            commands::compare_users,
            commands::get_default_stop_words,
            commands::export_chat_csv,
            commands::save_text_file,
            commands::save_binary_file,
            commands::get_ai_model_status,
            commands::download_ai_model,
            commands::run_ai_sentiment,
        ])
        .run(tauri::generate_context!())
        .expect("error while building tauri application");
}
