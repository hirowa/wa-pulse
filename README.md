# WA Pulse

A fast, portable Windows desktop application for analyzing WhatsApp chat exports—capable of parsing and exploring hundreds of thousands of messages in milliseconds. Built with **Rust**, **Tauri v2**, **React**, **TypeScript**, and **Apache ECharts**.

![WA Pulse Screenshot](docs/screenshot.png)

## Features

- **Ultra-Fast Parsing & Multi-Chat Workspace**: SIMD newline scanning (`memchr`) and multi-threaded processing (`rayon`) for `.txt` and `.zip` WhatsApp exports (Android & iOS, 12h/24h, `MM/DD` & `DD/MM`, multi-line messages).
- **Overview & Top Statistics**: Total messages, words, avg words/message, media, links, emojis, deleted messages, active days, top chatters, contribution breakdown, and `@mentions`.
- **Activity & Heatmaps**: Zoomable Daily/Monthly timelines, weekday & seasonal distributions, and a 7×24 Day × Hour activity heatmap.
- **Words & Emojis**: Interactive click-to-search Word Cloud, built-in English & Spanish stop-words with custom exclusions in any language, and Unicode emoji frequency analysis.
- **Sentiment Analysis (3 Modes)**:
  - **Quick Mode**: Instant CPU lexicon + emoji scoring (English & Spanish).
  - **Balanced AI (Recommended)**: Instant scoring for clear messages + DirectML GPU-accelerated multilingual transformer (`XLM-RoBERTa`) for ambiguous messages.
  - **Deep AI**: Runs the multilingual transformer on every message via Windows DirectML (works on NVIDIA, AMD, and Intel GPUs).
- **Conversation Dynamics**: Median & average reply times, conversation starters, max double-texting streaks, night owl %, longest active streak, and longest silence gap.
- **Message Explorer**: Instant parallel full-text and regex search with participant, date-range, media, and link filters.
- **User vs. User Compare & WhatsApp Wrapped**: Side-by-side participant comparison and a shareable Wrapped summary card.
- **Exports**: Download all charts as a high-res PNG `.zip`, export messages to `.csv`, or export the full analytics report to `.json`.
- **Dark & Light Mode**: Full theme switcher persisted locally.

## How to Export Your WhatsApp Chat

Follow the official WhatsApp documentation to export your chat history:
- [How to export your chat history — WhatsApp Help Center](https://faq.whatsapp.com/1180414079177245)

On your phone: **Open Chat → Three dots (or Contact Info) → More → Export chat → Without media**, then drop the `.txt` or `.zip` file into **WA Pulse**.

## Privacy

- **100% Local & Offline**: All parsing, search, and analytics run locally on your machine with zero telemetry.
- **On-Demand Smart AI**: If you choose to download Smart AI mode, the quantized `XLM-RoBERTa` ONNX model and Microsoft DirectML runtime (~297 MB) are downloaded once into `%LOCALAPPDATA%\wa-pulse\models\` and run locally on your hardware.

## Development & Building

### Prerequisites
- [Node.js](https://nodejs.org/) (v20+)
- [Rust](https://www.rust-lang.org/tools/install) (v1.77+)
- Windows: Visual Studio Build Tools (Desktop development with C++) and Microsoft Edge WebView2 (pre-installed on Windows 10/11).

### Commands

```bash
# Install frontend dependencies
npm install

# Run in development mode
npx tauri dev

# Build portable Windows executable (src-tauri/target/release/wa-pulse.exe)
npx tauri build --no-bundle
```

## Acknowledgments

- Inspired by [ChatStat](https://github.com/TirtheshJain/ChatStat) (MIT License), including its base stop-words list (`src-tauri/data/stop_words_chatstat.txt`).

## License

[MIT](LICENSE) © 2026 HiroWa
