import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/api-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 小米 MiMo TTS 走 OpenAI 兼容的 chat/completions 端点，音频以 Base64 返回。
const MIMO_TTS_API_BASE_URL = process.env.MIMO_BASE_URL || "https://token-plan-cn.xiaomimimo.com/v1";
const MIMO_TTS_CHAT_COMPLETIONS_URL = `${MIMO_TTS_API_BASE_URL}/chat/completions`;
const DEFAULT_MIMO_TTS_MODEL = process.env.MIMO_TTS_MODEL || "mimo-v2.5-tts";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export async function POST(req: NextRequest) {
  const auth = await authenticateRequest(req as unknown as Request);
  if ("error" in auth) return auth.error;

  const parsed: unknown = await req.json().catch(() => ({}));
  const parsedRecord = isRecord(parsed) ? parsed : {};
  const text = typeof parsedRecord.text === "string" ? parsedRecord.text : String(parsedRecord.text ?? "");
  const voiceId = typeof parsedRecord.voiceId === "string" ? parsedRecord.voiceId : String(parsedRecord.voiceId ?? "");

  const headerApiKey = req.headers.get("x-mimo-api-key")?.trim();
  const apiKey = headerApiKey || process.env.MIMO_API_KEY;

  if (!apiKey) {
    return NextResponse.json(
      { error: "Character voice requires your MiMo API key", code: "tts_custom_key_required" },
      { status: 403 },
    );
  }

  try {
    const normText = text.trim();
    const normVoiceId = voiceId.trim();

    if (!normText || !normVoiceId) {
      return NextResponse.json({ error: "Missing text or voiceId" }, { status: 400 });
    }

    const requestBody: Record<string, unknown> = {
      model: DEFAULT_MIMO_TTS_MODEL,
      messages: [
        { role: "assistant", content: normText },
      ],
      stream: false,
      audio: {
        format: "mp3",
        voice: normVoiceId,
      },
    };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    let response: Response;
    try {
      response = await fetch(MIMO_TTS_CHAT_COMPLETIONS_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });
    } catch (error) {
      clearTimeout(timeoutId);
      console.error("MiMo TTS request failed:", error);
      return NextResponse.json({ error: "MiMo TTS request failed" }, { status: 502 });
    }
    clearTimeout(timeoutId);

    const responseText = await response.text().catch(() => "");

    if (!response.ok) {
      let message = responseText.slice(0, 300);
      try {
        const json = JSON.parse(responseText);
        const err = isRecord(json?.error) ? json.error : null;
        message = (err && typeof err.message === "string" ? err.message : "") || message;
      } catch {
        // keep raw text
      }
      console.error("MiMo TTS API error:", response.status, message);
      return NextResponse.json({ error: `MiMo TTS API error: ${message}` }, { status: response.status || 502 });
    }

    let json: unknown;
    try {
      json = JSON.parse(responseText);
    } catch {
      return NextResponse.json(
        { error: `MiMo TTS returned invalid JSON: ${responseText.slice(0, 300)}` },
        { status: 502 },
      );
    }

    const record = isRecord(json) ? json : {};
    const choices = Array.isArray(record.choices) ? record.choices : [];
    const firstChoice = isRecord(choices[0]) ? choices[0] : null;
    const message = firstChoice && isRecord(firstChoice.message) ? firstChoice.message : null;
    const audio = message && isRecord(message.audio) ? message.audio : null;
    const audioData = audio && typeof audio.data === "string" ? audio.data.trim() : "";

    if (!audioData) {
      return NextResponse.json(
        { error: "MiMo TTS response did not contain audio data" },
        { status: 502 },
      );
    }

    const buffer = Buffer.from(audioData, "base64");

    // 返回音频（MiMo TTS 默认 mp3）
    return new NextResponse(
      new Uint8Array(buffer).buffer as ArrayBuffer,
      {
        headers: {
          "Content-Type": "audio/mpeg",
          "Content-Length": buffer.length.toString(),
          "X-TTS-Provider": "mimo",
          "X-TTS-Model": DEFAULT_MIMO_TTS_MODEL,
          "X-TTS-Voice-Id": normVoiceId,
        },
      },
    );
  } catch (error) {
    console.error("TTS API Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
