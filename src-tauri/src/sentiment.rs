use ahash::AHashMap;
use std::sync::OnceLock;

static LEXICON: OnceLock<AHashMap<&'static str, f32>> = OnceLock::new();

fn get_lexicon() -> &'static AHashMap<&'static str, f32> {
    LEXICON.get_or_init(|| {
        let entries: &[(&str, f32)] = &[
            // English positive
            ("love", 3.2), ("loved", 2.9), ("loving", 2.8), ("lovely", 2.8),
            ("like", 1.5), ("liked", 1.5), ("awesome", 3.1), ("amazing", 3.1),
            ("excellent", 3.2), ("fantastic", 3.3), ("wonderful", 3.0), ("great", 2.5),
            ("good", 1.9), ("best", 3.2), ("better", 1.9), ("nice", 1.8),
            ("cool", 1.6), ("happy", 2.7), ("joy", 2.8), ("glad", 2.0),
            ("fun", 2.3), ("funny", 2.2), ("lol", 1.8), ("lmao", 2.0),
            ("haha", 1.7), ("hahaha", 1.9), ("yay", 2.4), ("thanks", 1.9),
            ("thank", 1.8), ("grateful", 2.6), ("appreciate", 2.2), ("perfect", 3.0),
            ("beautiful", 2.9), ("pretty", 2.2), ("cute", 2.0), ("sweet", 2.0),
            ("brilliant", 2.8), ("super", 2.2), ("excited", 2.4), ("exciting", 2.5),
            ("win", 2.5), ("won", 2.4), ("winning", 2.6), ("congrats", 2.6),
            ("congratulations", 2.9), ("proud", 2.4), ("hope", 1.6), ("blessed", 2.6),
            ("enjoy", 2.2), ("enjoyed", 2.2), ("smile", 2.0), ("peace", 2.0),
            ("yes", 1.1), ("yeah", 1.0), ("wow", 2.2), ("omg", 1.3),
            ("miss", 1.0), ("missed", 0.8), ("welcome", 1.8), ("kind", 2.0),
            ("smart", 1.9), ("genius", 2.6), ("healthy", 1.8), ("safe", 1.6),
            ("chill", 1.4), ("relax", 1.6), ("ready", 1.1), ("agree", 1.4),
            ("true", 1.2), ("right", 1.0), ("clean", 1.4), ("fresh", 1.5),
            ("fast", 1.3), ("easy", 1.5), ("helpful", 2.1), ("support", 1.7),

            // English negative
            ("hate", -3.2), ("hated", -3.0), ("terrible", -3.1), ("horrible", -3.2),
            ("awful", -3.1), ("bad", -2.2), ("worst", -3.4), ("worse", -2.4),
            ("sad", -2.4), ("angry", -2.7), ("mad", -2.3), ("annoyed", -2.1),
            ("annoying", -2.2), ("upset", -2.2), ("cry", -2.2), ("crying", -2.4),
            ("sorry", -1.4), ("pain", -2.4), ("hurt", -2.5), ("hurts", -2.4),
            ("sick", -2.1), ("tired", -1.6), ("exhausted", -2.1), ("boring", -2.0),
            ("bored", -1.7), ("stupid", -2.7), ("idiot", -3.0), ("dumb", -2.5),
            ("ugly", -2.4), ("fail", -2.5), ("failed", -2.4), ("failure", -2.7),
            ("wrong", -1.9), ("problem", -1.7), ("issue", -1.4), ("broken", -2.2),
            ("sucks", -2.6), ("suck", -2.4), ("trash", -2.5), ("garbage", -2.6),
            ("fear", -2.2), ("scared", -2.2), ("afraid", -2.1), ("worried", -1.9),
            ("worry", -1.7), ("stress", -2.1), ("stressed", -2.2), ("hard", -0.9),
            ("difficult", -1.3), ("lonely", -2.3), ("alone", -1.4), ("miss", -0.8),
            ("lost", -1.8), ("lose", -1.9), ("losing", -2.0), ("fuck", -3.1),
            ("shit", -2.6), ("damn", -1.8), ("hell", -2.0), ("wtf", -2.0),
            ("ugh", -1.8), ("meh", -0.9), ("nah", -0.7), ("nope", -0.8),
            ("lie", -2.1), ("liar", -2.7), ("fake", -2.2), ("cheat", -2.6),
            ("die", -2.7), ("dead", -2.6), ("kill", -3.1), ("disappointed", -2.4),
            ("disappointing", -2.3), ("regret", -2.2), ("mistake", -1.9),

            // Spanish positive
            ("amor", 3.2), ("amo", 3.2), ("amas", 2.9), ("ama", 2.9),
            ("quiero", 2.2), ("encanta", 3.0), ("feliz", 2.8), ("felices", 2.8),
            ("alegre", 2.5), ("genial", 2.9), ("excelente", 3.2), ("increible", 3.0),
            ("increíble", 3.0), ("maravilloso", 3.1), ("hermoso", 2.9), ("hermosa", 2.9),
            ("lindo", 2.3), ("linda", 2.3), ("bonito", 2.3), ("bonita", 2.3),
            ("guapo", 2.2), ("guapa", 2.2), ("bueno", 1.9), ("buena", 1.9),
            ("buenos", 1.7), ("buenas", 1.7), ("mejor", 2.2), ("perfecto", 3.0),
            ("perfecta", 3.0), ("gracias", 2.2), ("agradecido", 2.5), ("divertido", 2.3),
            ("jaja", 1.7), ("jajaja", 2.0), ("jajajaja", 2.2), ("je", 1.2),
            ("jeje", 1.5), ("chevere", 2.3), ("chévere", 2.3), ("chido", 2.3),
            ("padre", 1.8), ("super", 2.2), ("súper", 2.2), ("rico", 1.8),
            ("rica", 1.8), ("delicioso", 2.5), ("felicidades", 2.9), ("exito", 2.6),
            ("éxito", 2.6), ("logro", 2.4), ("ganamos", 2.6), ("paz", 2.1),
            ("beso", 2.2), ("besos", 2.3), ("abrazo", 2.3), ("abrazos", 2.4),
            ("claro", 1.1), ("vale", 1.0), ("listo", 1.1), ("bravo", 2.5),
            ("salud", 1.6), ("suerte", 1.8), ("esperanza", 2.0), ("sonrisa", 2.2),

            // Spanish negative
            ("odio", -3.2), ("odiar", -3.0), ("malo", -2.2), ("mala", -2.2),
            ("mal", -1.9), ("peor", -2.8), ("horrible", -3.1), ("terrible", -3.1),
            ("triste", -2.5), ("tristeza", -2.6), ("llorar", -2.4), ("llorando", -2.5),
            ("enojado", -2.6), ("enojada", -2.6), ("molesto", -2.1), ("molesta", -2.1),
            ("feo", -2.2), ("fea", -2.2), ("problema", -1.8), ("problemas", -1.9),
            ("culpa", -2.0), ("perdon", -1.3), ("perdón", -1.3), ("disculpa", -1.2),
            ("dolor", -2.5), ("duele", -2.4), ("enfermo", -2.1), ("enferma", -2.1),
            ("cansado", -1.7), ("cansada", -1.7), ("aburrido", -2.0), ("aburrida", -2.0),
            ("tonto", -2.3), ("idiota", -3.0), ("estupido", -2.9), ("estúpido", -2.9),
            ("pendejo", -2.9), ("mierda", -2.9), ("carajo", -2.3), ("verga", -2.5),
            ("asco", -2.7), ("miedo", -2.2), ("preocupado", -1.9), ("preocupada", -1.9),
            ("estres", -2.1), ("estrés", -2.1), ("mentira", -2.3), ("mentiroso", -2.6),
            ("fracaso", -2.7), ("perdi", -2.0), ("perdí", -2.0), ("nunca", -0.8),
            ("nada", -0.7), ("imposible", -1.8), ("dificil", -1.3), ("difícil", -1.3),
        ];

        let mut map = AHashMap::with_capacity(entries.len());
        for &(k, v) in entries {
            map.insert(k, v);
        }
        map
    })
}

#[inline]
fn emoji_sentiment(c: char) -> f32 {
    match c {
        '❤' | '♥' | '💕' | '💖' | '💗' | '💘' | '💝' | '😍' | '🥰' | '😘' => 2.8,
        '😂' | '🤣' | '😆' | '😁' | '😄' | '😃' | '😀' | '😊' | '🥳' | '🎉' => 2.4,
        '👍' | '🙌' | '👏' | '🔥' | '✨' | '💯' | '🤩' | '🤗' | '😎' | '💪' => 2.1,
        '🙂' | '😉' | '😌' | '😇' | '🤝' | '🙏' => 1.4,
        '😢' | '😭' | '😔' | '😞' | '💔' | '😩' | '😫' | '🥺' => -2.3,
        '😡' | '🤬' | '😠' | '👎' | '🤮' | '🤢' | '💀' | '😒' | '🙄' => -2.4,
        '😰' | '😨' | '😱' | '😥' | '😓' | '😕' | '😟' => -1.7,
        _ => 0.0,
    }
}

#[inline]
fn is_negation(word: &str) -> bool {
    matches!(
        word,
        "not" | "no" | "never" | "neither" | "nor" | "none" | "nothing"
            | "don't" | "dont" | "doesn't" | "doesnt" | "didn't" | "didnt"
            | "isn't" | "isnt" | "aren't" | "arent" | "wasn't" | "wasnt"
            | "weren't" | "werent" | "won't" | "wont" | "can't" | "cant"
            | "couldn't" | "couldnt" | "shouldn't" | "shouldnt" | "wouldn't"
            | "nunca" | "jamas" | "jamás" | "tampoco" | "ni"
    )
}

#[inline]
fn booster_delta(word: &str) -> f32 {
    match word {
        "very" | "really" | "extremely" | "super" | "so" | "totally" | "completely"
        | "muy" | "demasiado" | "bastante" | "súper" | "totalmente" => 0.35,
        "slightly" | "somewhat" | "kinda" | "kindof" | "poco" | "algo" => -0.25,
        _ => 0.0,
    }
}

pub fn score_message(text: &str) -> f32 {
    if text.is_empty() {
        return 0.0;
    }

    let lexicon = get_lexicon();
    let mut sum: f32 = 0.0;
    let mut prev_negated = false;
    let mut prev_booster: f32 = 0.0;

    for ch in text.chars() {
        let es = emoji_sentiment(ch);
        if es != 0.0 {
            sum += es;
        }
    }

    for raw_token in text.split_whitespace() {
        let cleaned: String = raw_token
            .chars()
            .filter(|c| c.is_alphabetic() || *c == '\'')
            .flat_map(|c| c.to_lowercase())
            .collect();

        if cleaned.is_empty() {
            continue;
        }

        if is_negation(&cleaned) {
            prev_negated = true;
            continue;
        }

        let b = booster_delta(&cleaned);
        if b != 0.0 {
            prev_booster = b;
            continue;
        }

        if let Some(&base_val) = lexicon.get(cleaned.as_str()) {
            let mut val = base_val;
            if prev_booster != 0.0 {
                val += if val > 0.0 { prev_booster } else { -prev_booster };
            }
            if prev_negated {
                val *= -0.74;
            }
            sum += val;
        }

        prev_negated = false;
        prev_booster = 0.0;
    }

    let excl_count = text.bytes().filter(|&b| b == b'!').count().min(4) as f32;
    if sum != 0.0 && excl_count > 0.0 {
        let boost = excl_count * 0.292;
        if sum > 0.0 {
            sum += boost;
        } else {
            sum -= boost;
        }
    }

    if sum == 0.0 {
        0.0
    } else {
        sum / (sum * sum + 15.0).sqrt()
    }
}
