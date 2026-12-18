use crate::models::ParsedChat;
use ahash::AHashMap;
use std::sync::RwLock;

#[derive(Default)]
pub struct AppState {
    pub chats: RwLock<AHashMap<String, ParsedChat>>,
}
