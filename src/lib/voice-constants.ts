export type AppLocale = "zh" | "en";

export interface VoicePreset {
  id: string;
  name: string;
  styles: string[]; // 对应的 persona styleLabel 或 traits
  gender: "male" | "female";
  minAge?: number;
  maxAge?: number;
}

// MiMo TTS 预置音色（https://mimo.mi.com/docs/zh-CN/api/audio/tts-post）
// 中文音色：mimo_default、冰糖、茉莉、苏打、白桦
// 英文音色：Mia、Chloe、Milo、Dean
// 这里按性别/年龄段把有限的预置音色分配给不同角色画像。
export const VOICE_PRESETS: VoicePreset[] = [
  // --- 男性音色 ---
  { id: "苏打", name: "活泼男声", styles: ["cheerful", "balanced", "活泼", "阳光"], gender: "male", minAge: 18, maxAge: 27 },
  { id: "苏打", name: "青年男声", styles: ["balanced", "safe", "随和", "青年"], gender: "male", minAge: 28, maxAge: 40 },
  { id: "白桦", name: "沉稳男声", styles: ["calm", "logic", "沉稳", "儒雅"], gender: "male", minAge: 41 },

  // --- 女性音色 ---
  { id: "冰糖", name: "甜美少女", styles: ["cheerful", "balanced", "甜", "少女"], gender: "female", minAge: 18, maxAge: 29 },
  { id: "茉莉", name: "温柔女声", styles: ["calm", "safe", "温柔", "知性"], gender: "female", minAge: 30 },
];

// English Voice Presets (MiMo TTS)
export const ENGLISH_VOICE_PRESETS: VoicePreset[] = [
  // --- Male Voices ---
  { id: "Milo", name: "Milo", styles: ["balanced", "safe", "reliable", "steady"], gender: "male", minAge: 28, maxAge: 40 },
  { id: "Dean", name: "Dean", styles: ["calm", "logic", "serious", "professional"], gender: "male", minAge: 41 },

  // --- Female Voices ---
  { id: "Mia", name: "Mia", styles: ["cheerful", "safe", "sweet", "young"], gender: "female", minAge: 18, maxAge: 29 },
  { id: "Chloe", name: "Chloe", styles: ["calm", "balanced", "elegant", "mature"], gender: "female", minAge: 30 },
];

export const DEFAULT_VOICE_ID = {
  male: "苏打",
  female: "冰糖",
};

export const DEFAULT_VOICE_ID_EN = {
  male: "Milo",
  female: "Mia",
};

/**
 * Resolve voice ID based on input, gender, age, and locale.
 * - For Chinese (zh): Uses VOICE_PRESETS and prioritizes input ID if valid.
 * - For English (en): Always uses ENGLISH_VOICE_PRESETS, ignoring Chinese input IDs.
 */
export function resolveVoiceId(
  input: string | undefined,
  gender: "male" | "female" | "nonbinary" | undefined,
  age?: number,
  locale: AppLocale = "zh"
): string {
  const normGender: "male" | "female" = gender === "female" ? "female" : "male";
  
  // Select preset list and defaults based on locale
  const presets = locale === "en" ? ENGLISH_VOICE_PRESETS : VOICE_PRESETS;
  const defaults = locale === "en" ? DEFAULT_VOICE_ID_EN : DEFAULT_VOICE_ID;
  
  // For Chinese locale, check if input ID exists in presets
  if (locale === "zh") {
    const trimmed = (input || "").trim();
    const exists = trimmed ? presets.some((p) => p.id === trimmed) : false;
    if (exists) return trimmed;
  }
  // For English locale, we always resolve from English presets (ignore Chinese input ID)
  
  // Filter by gender
  const baseCandidates = presets.filter((p) => p.gender === normGender);
  
  // Filter by age if available
  const hasAge = typeof age === "number" && Number.isFinite(age);
  const ageCandidates = hasAge
    ? baseCandidates.filter((p) => {
        const minOk = typeof p.minAge === "number" ? age >= p.minAge : true;
        const maxOk = typeof p.maxAge === "number" ? age <= p.maxAge : true;
        return minOk && maxOk;
      })
    : baseCandidates;

  const picked = (ageCandidates[0] ?? baseCandidates[0])?.id;
  if (picked) return picked;

  return normGender === "female" ? defaults.female : defaults.male;
}
