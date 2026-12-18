import { invoke } from '@tauri-apps/api/core';
import type {
  AiModelStatus,
  AiRunResult,
  AnalyticsFilter,
  AnalyticsResponse,
  ChatSummary,
  CompareUsersRequest,
  CompareUsersResponse,
  SearchRequest,
  SearchResponse,
  SentimentMode,
} from '../types/analytics';

export async function loadChatFile(path: string): Promise<ChatSummary> {
  return invoke<ChatSummary>('load_chat', { path });
}

export async function listLoadedChats(): Promise<ChatSummary[]> {
  return invoke<ChatSummary[]>('list_chats');
}

export async function removeLoadedChat(chatId: string): Promise<void> {
  return invoke<void>('remove_chat', { chatId });
}

export async function fetchAnalytics(filter: AnalyticsFilter): Promise<AnalyticsResponse> {
  return invoke<AnalyticsResponse>('get_analytics', { filter });
}

export async function searchChatMessages(req: SearchRequest): Promise<SearchResponse> {
  return invoke<SearchResponse>('search_messages', { req });
}

export async function compareChatUsers(req: CompareUsersRequest): Promise<CompareUsersResponse> {
  return invoke<CompareUsersResponse>('compare_users', { req });
}

export async function fetchDefaultStopWords(): Promise<string[]> {
  return invoke<string[]>('get_default_stop_words');
}

export async function exportChatCsv(chatId: string, destPath: string): Promise<number> {
  return invoke<number>('export_chat_csv', { chatId, destPath });
}

export async function saveTextFile(destPath: string, content: string): Promise<void> {
  return invoke<void>('save_text_file', { destPath, content });
}

export async function saveBinaryFile(destPath: string, bytes: number[]): Promise<void> {
  return invoke<void>('save_binary_file', { destPath, bytes });
}

export async function fetchAiModelStatus(): Promise<AiModelStatus> {
  return invoke<AiModelStatus>('get_ai_model_status');
}

export async function downloadAiModel(): Promise<AiModelStatus> {
  return invoke<AiModelStatus>('download_ai_model');
}

export async function runAiSentiment(
  chatId: string,
  mode: SentimentMode
): Promise<AiRunResult> {
  return invoke<AiRunResult>('run_ai_sentiment', { chatId, mode });
}
