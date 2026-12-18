use ahash::AHashSet;

const CHATSTAT_STOP_WORDS: &str = include_str!("../data/stop_words_chatstat.txt");

// Spanish stop words for multi-language support alongside ChatStat's English/Hinglish list.
const SPANISH_STOP_WORDS: &[&str] = &[
    "de", "la", "que", "el", "en", "y", "a", "los", "del", "se", "las", "por", "un", "para",
    "con", "no", "una", "su", "al", "lo", "como", "más", "mas", "pero", "sus", "le", "ya", "o",
    "este", "sí", "si", "porque", "esta", "entre", "cuando", "muy", "sin", "sobre", "también",
    "tambien", "me", "hasta", "hay", "donde", "quien", "desde", "todo", "nos", "durante", "todos",
    "uno", "les", "ni", "contra", "otros", "ese", "eso", "ante", "ellos", "e", "esto", "mí", "mi",
    "antes", "algunos", "qué", "unos", "yo", "otro", "otras", "otra", "él", "tanto", "esa", "estos",
    "mucho", "quienes", "nada", "muchos", "cual", "poco", "ella", "estar", "estas", "algunas",
    "algo", "nosotros", "vosotros", "tu", "te", "ti", "tus", "es", "son", "fue", "era", "soy",
    "eres", "estoy", "está", "estan", "están", "va", "vas", "voy", "vamos", "van", "ha", "has",
    "han", "he", "hemos", "hola", "jaja", "jajaja", "jajajaja", "pues", "bueno", "entonces",
    "aqui", "aquí", "ahi", "ahí", "alla", "allá", "asi", "así", "bien", "mal", "ver", "vez",
    "hacer", "hace", "hizo", "tener", "tiene", "tengo", "tienes", "ser", "puede", "puedo",
    "solo", "sólo", "ahora", "después", "despues", "creo", "q", "xq", "pq", "d", "k", "pa",
];

// WhatsApp / noise tokens that shouldn't pollute word clouds
const NOISE_WORDS: &[&str] = &[
    "omitted", "media", "message", "deleted", "image", "video", "audio", "sticker", "gif",
    "document", "https", "http", "www", "com", "null", "edited",
];

pub fn build_stop_word_set(
    include_defaults: bool,
    custom_words: &[String],
) -> AHashSet<String> {
    let mut set = AHashSet::with_capacity(1400);

    if include_defaults {
        for line in CHATSTAT_STOP_WORDS.lines() {
            let trimmed = line.trim().to_lowercase();
            if !trimmed.is_empty() {
                set.insert(trimmed);
            }
        }
        for &w in SPANISH_STOP_WORDS {
            set.insert(w.to_string());
        }
    }

    for &w in NOISE_WORDS {
        set.insert(w.to_string());
    }

    for w in custom_words {
        let trimmed = w.trim().to_lowercase();
        if !trimmed.is_empty() {
            set.insert(trimmed);
        }
    }

    set
}

pub fn get_default_stop_words_preview() -> Vec<String> {
    let mut words: Vec<String> = CHATSTAT_STOP_WORDS
        .lines()
        .map(|l| l.trim().to_lowercase())
        .filter(|l| !l.is_empty())
        .collect();
    for &w in SPANISH_STOP_WORDS {
        words.push(w.to_string());
    }
    words.sort();
    words.dedup();
    words
}
