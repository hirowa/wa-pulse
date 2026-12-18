use crate::models::{AiModelStatus, AiRunResult, ChatMessage, SentimentMode};
use futures_util::StreamExt;
use ort::execution_providers::DirectMLExecutionProvider;
use ort::inputs;
use ort::session::Session;
use ort::value::Tensor;
use serde::Serialize;
use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::PathBuf;
use std::sync::OnceLock;
use std::time::Instant;
use tauri::{AppHandle, Emitter};
use tokenizers::{PaddingParams, PaddingStrategy, Tokenizer, TruncationParams};
use zip::ZipArchive;

const MODEL_URL: &str = "https://huggingface.co/onnx-community/twitter-xlm-roberta-base-sentiment-ONNX/resolve/main/onnx/model_quantized.onnx";
const TOKENIZER_URL: &str = "https://huggingface.co/onnx-community/twitter-xlm-roberta-base-sentiment-ONNX/resolve/main/tokenizer.json";
const ORT_DML_NUGET_URL: &str = "https://www.nuget.org/api/v2/package/Microsoft.ML.OnnxRuntime.DirectML/1.20.1";

static ORT_INITIALIZED: OnceLock<Result<(), String>> = OnceLock::new();

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct DownloadProgressPayload {
    stage: String,
    downloaded_bytes: u64,
    total_bytes: Option<u64>,
    percent: f64,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct InferenceProgressPayload {
    processed: usize,
    total: usize,
    percent: f64,
    provider: String,
}

pub fn get_model_dir() -> PathBuf {
    let base = dirs::data_local_dir().unwrap_or_else(|| PathBuf::from("."));
    base.join("wa-pulse").join("models").join("xlm-roberta-sentiment")
}

pub fn get_ai_model_status() -> AiModelStatus {
    let dir = get_model_dir();
    let model_path = dir.join("model_quantized.onnx");
    let tok_path = dir.join("tokenizer.json");
    let dll_path = dir.join("onnxruntime.dll");

    let installed = model_path.exists() && tok_path.exists() && dll_path.exists();
    let model_size_mb = if installed {
        let m_bytes = fs::metadata(&model_path).map(|m| m.len()).unwrap_or(0);
        let t_bytes = fs::metadata(&tok_path).map(|m| m.len()).unwrap_or(0);
        let d_bytes = fs::metadata(&dll_path).map(|m| m.len()).unwrap_or(0);
        (m_bytes + t_bytes + d_bytes) as f64 / (1024.0 * 1024.0)
    } else {
        0.0
    };

    AiModelStatus {
        installed,
        model_dir: dir.to_string_lossy().to_string(),
        model_size_mb,
    }
}

async fn download_file_with_progress(
    client: &reqwest::Client,
    url: &str,
    dest: &PathBuf,
    stage: &str,
    app: &AppHandle,
) -> Result<(), String> {
    let res = client
        .get(url)
        .send()
        .await
        .map_err(|e| format!("Network error downloading {stage}: {e}"))?;

    if !res.status().is_success() {
        return Err(format!(
            "Failed to download {stage}: HTTP {}",
            res.status()
        ));
    }

    let total_bytes = res.content_length();
    let tmp_path = dest.with_extension("part");
    let mut file = File::create(&tmp_path).map_err(|e| format!("Failed to create file: {e}"))?;

    let mut downloaded: u64 = 0;
    let mut last_emit: u64 = 0;
    let mut stream = res.bytes_stream();

    while let Some(chunk_res) = stream.next().await {
        let chunk = chunk_res.map_err(|e| format!("Download stream error: {e}"))?;
        file.write_all(&chunk)
            .map_err(|e| format!("Disk write error: {e}"))?;
        downloaded += chunk.len() as u64;

        if downloaded - last_emit >= 256 * 1024 || total_bytes == Some(downloaded) {
            last_emit = downloaded;
            let percent = total_bytes
                .map(|t| if t > 0 { (downloaded as f64 / t as f64) * 100.0 } else { 0.0 })
                .unwrap_or(0.0);
            let _ = app.emit(
                "ai-download-progress",
                DownloadProgressPayload {
                    stage: stage.to_string(),
                    downloaded_bytes: downloaded,
                    total_bytes,
                    percent,
                },
            );
        }
    }

    file.flush().map_err(|e| format!("Flush error: {e}"))?;
    drop(file);

    if dest.exists() {
        let _ = fs::remove_file(dest);
    }
    fs::rename(&tmp_path, dest).map_err(|e| format!("Rename error: {e}"))?;
    Ok(())
}

pub async fn download_ai_model(app: AppHandle) -> Result<AiModelStatus, String> {
    let dir = get_model_dir();
    fs::create_dir_all(&dir).map_err(|e| format!("Failed to create model directory: {e}"))?;

    let client = reqwest::Client::builder()
        .user_agent("WA-Pulse/0.1")
        .build()
        .map_err(|e| format!("HTTP client error: {e}"))?;

    let tok_dest = dir.join("tokenizer.json");
    download_file_with_progress(&client, TOKENIZER_URL, &tok_dest, "tokenizer.json", &app).await?;

    let model_dest = dir.join("model_quantized.onnx");
    download_file_with_progress(
        &client,
        MODEL_URL,
        &model_dest,
        "model_quantized.onnx",
        &app,
    )
    .await?;

    let ort_nupkg = dir.join("ort_dml.nupkg");
    download_file_with_progress(
        &client,
        ORT_DML_NUGET_URL,
        &ort_nupkg,
        "ONNX DirectML Runtime",
        &app,
    )
    .await?;

    let nupkg_file = File::open(&ort_nupkg).map_err(|e| format!("Failed to open runtime zip: {e}"))?;
    let mut archive = ZipArchive::new(nupkg_file).map_err(|e| format!("Invalid runtime zip: {e}"))?;
    for i in 0..archive.len() {
        let mut entry = archive.by_index(i).map_err(|e| format!("Zip entry error: {e}"))?;
        let name = entry.name().to_string();
        if name.eq_ignore_ascii_case("runtimes/win-x64/native/onnxruntime.dll")
            || name.eq_ignore_ascii_case("runtimes/win-x64/native/DirectML.dll")
        {
            let file_name = std::path::Path::new(&name)
                .file_name()
                .and_then(|s| s.to_str())
                .unwrap_or("onnxruntime.dll");
            let out_path = dir.join(file_name);
            let mut out = File::create(&out_path).map_err(|e| format!("Create DLL error: {e}"))?;
            let mut buf = Vec::with_capacity(entry.size() as usize);
            entry.read_to_end(&mut buf).map_err(|e| format!("Read DLL error: {e}"))?;
            out.write_all(&buf).map_err(|e| format!("Write DLL error: {e}"))?;
        }
    }
    let _ = fs::remove_file(&ort_nupkg);

    Ok(get_ai_model_status())
}

#[inline]
fn logits_to_compound(neg: f32, neu: f32, pos: f32) -> f32 {
    let max_val = neg.max(neu).max(pos);
    let e_neg = (neg - max_val).exp();
    let e_neu = (neu - max_val).exp();
    let e_pos = (pos - max_val).exp();
    let sum = e_neg + e_neu + e_pos;
    if sum <= 0.0 {
        return 0.0;
    }
    (e_pos - e_neg) / sum
}

pub fn run_sentiment_scoring(
    messages: &mut [ChatMessage],
    mode: SentimentMode,
    app: &AppHandle,
) -> Result<AiRunResult, String> {
    let start = Instant::now();

    if mode == SentimentMode::Lexicon {
        let mut eligible = 0usize;
        for m in messages.iter_mut() {
            if !m.is_media && !m.is_deleted {
                m.sentiment = m.lexicon_sentiment;
                eligible += 1;
            }
        }
        return Ok(AiRunResult {
            mode,
            messages_scored: eligible,
            total_eligible: eligible,
            elapsed_ms: start.elapsed().as_millis() as u64,
            execution_provider: "CPU (Rust Lexicon)".to_string(),
        });
    }

    let dir = get_model_dir();
    let model_path = dir.join("model_quantized.onnx");
    let tok_path = dir.join("tokenizer.json");
    let dll_path = dir.join("onnxruntime.dll");
    if !model_path.exists() || !tok_path.exists() || !dll_path.exists() {
        return Err("AI sentiment model is not downloaded yet.".to_string());
    }

    let init_res = ORT_INITIALIZED.get_or_init(|| {
        ort::init_from(dll_path.to_string_lossy().as_ref())
            .commit()
            .map(|_| ())
            .map_err(|e| format!("Failed to load ONNX Runtime DLL: {e}"))
    });
    if let Err(e) = init_res {
        return Err(e.clone());
    }

    let mut tokenizer = Tokenizer::from_file(&tok_path)
        .map_err(|e| format!("Failed to load tokenizer: {e}"))?;
    tokenizer
        .with_truncation(Some(TruncationParams {
            max_length: 128,
            ..Default::default()
        }))
        .map_err(|e| format!("Tokenizer truncation config error: {e}"))?;
    tokenizer.with_padding(Some(PaddingParams {
        strategy: PaddingStrategy::BatchLongest,
        ..Default::default()
    }));

    let mut provider_label = "DirectML GPU".to_string();
    let session_res = Session::builder()
        .map_err(|e| format!("ONNX builder error: {e}"))?
        .with_memory_pattern(false)
        .map_err(|e| format!("ONNX memory pattern error: {e}"))?
        .with_parallel_execution(false)
        .map_err(|e| format!("ONNX parallel config error: {e}"))?
        .with_execution_providers([DirectMLExecutionProvider::default().build()])
        .map_err(|e| format!("DirectML provider error: {e}"))?
        .commit_from_file(&model_path);

    let session = match session_res {
        Ok(s) => s,
        Err(_) => {
            provider_label = "ONNX CPU".to_string();
            Session::builder()
                .map_err(|e| format!("ONNX builder error: {e}"))?
                .commit_from_file(&model_path)
                .map_err(|e| format!("Failed to load ONNX model: {e}"))?
        }
    };

    let mut target_indices: Vec<usize> = Vec::new();
    let mut total_eligible = 0usize;

    for (idx, m) in messages.iter_mut().enumerate() {
        if m.is_media || m.is_deleted {
            continue;
        }
        total_eligible += 1;
        match mode {
            SentimentMode::Hybrid => {
                if m.lexicon_sentiment.abs() <= 0.25 {
                    target_indices.push(idx);
                } else {
                    m.sentiment = m.lexicon_sentiment;
                }
            }
            SentimentMode::AiFull => {
                target_indices.push(idx);
            }
            SentimentMode::Lexicon => {}
        }
    }

    let total_targets = target_indices.len();
    const BATCH_SIZE: usize = 32;

    for (batch_num, chunk) in target_indices.chunks(BATCH_SIZE).enumerate() {
        let texts: Vec<&str> = chunk
            .iter()
            .map(|&idx| messages[idx].text.as_str())
            .collect();

        let encodings = tokenizer
            .encode_batch(texts, true)
            .map_err(|e| format!("Tokenization error: {e}"))?;

        let batch_len = encodings.len();
        let seq_len = encodings.first().map(|e| e.get_ids().len()).unwrap_or(0);
        if batch_len == 0 || seq_len == 0 {
            continue;
        }

        let mut input_ids_flat = Vec::with_capacity(batch_len * seq_len);
        let mut attention_mask_flat = Vec::with_capacity(batch_len * seq_len);

        for enc in &encodings {
            for &id in enc.get_ids() {
                input_ids_flat.push(id as i64);
            }
            for &mask in enc.get_attention_mask() {
                attention_mask_flat.push(mask as i64);
            }
        }

        let input_ids_tensor = Tensor::from_array(([batch_len, seq_len], input_ids_flat))
            .map_err(|e| format!("Tensor input_ids error: {e}"))?;
        let mask_tensor = Tensor::from_array(([batch_len, seq_len], attention_mask_flat))
            .map_err(|e| format!("Tensor attention_mask error: {e}"))?;

        let outputs = session
            .run(
                inputs![
                    "input_ids" => input_ids_tensor,
                    "attention_mask" => mask_tensor,
                ]
                .map_err(|e| format!("ONNX inputs error: {e}"))?,
            )
            .map_err(|e| format!("ONNX inference error: {e}"))?;

        let logits_view = outputs[0]
            .try_extract_tensor::<f32>()
            .map_err(|e| format!("Output extraction error: {e}"))?;
        let logits_slice = logits_view
            .as_slice()
            .ok_or_else(|| "Non-contiguous logits tensor".to_string())?;

        for (i, &msg_idx) in chunk.iter().enumerate() {
            let base = i * 3;
            if base + 2 < logits_slice.len() {
                let compound = logits_to_compound(
                    logits_slice[base],
                    logits_slice[base + 1],
                    logits_slice[base + 2],
                );
                messages[msg_idx].sentiment = compound;
            }
        }

        let processed = ((batch_num + 1) * BATCH_SIZE).min(total_targets);
        if batch_num % 4 == 0 || processed == total_targets {
            let percent = if total_targets > 0 {
                (processed as f64 / total_targets as f64) * 100.0
            } else {
                100.0
            };
            let _ = app.emit(
                "ai-sentiment-progress",
                InferenceProgressPayload {
                    processed,
                    total: total_targets,
                    percent,
                    provider: provider_label.clone(),
                },
            );
        }
    }

    Ok(AiRunResult {
        mode,
        messages_scored: total_targets,
        total_eligible,
        elapsed_ms: start.elapsed().as_millis() as u64,
        execution_provider: provider_label,
    })
}
