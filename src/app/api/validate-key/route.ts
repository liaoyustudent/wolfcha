import { NextRequest, NextResponse } from "next/server";
import { MIMO_VALIDATION_MODEL } from "@/types/game";

const MIMO_CHAT_COMPLETIONS_URL = `${process.env.MIMO_BASE_URL || "https://token-plan-cn.xiaomimimo.com/v1"}/chat/completions`;

const VALIDATION_TIMEOUT_MS = 15000;

type Provider = "mimo";

interface ValidationResult {
  provider: Provider;
  valid: boolean;
  error?: string;
  errorCode?: string;
}

async function validateMimoKey(apiKey: string): Promise<ValidationResult> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), VALIDATION_TIMEOUT_MS);

  try {
    const response = await fetch(MIMO_CHAT_COMPLETIONS_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MIMO_VALIDATION_MODEL,
        messages: [{ role: "user", content: "hi" }],
        max_tokens: 1,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (response.ok) {
      return { provider: "mimo", valid: true };
    }

    const errorText = await response.text().catch(() => "");
    let errorCode = "";
    let errorMessage = "";

    try {
      const errorJson = JSON.parse(errorText);
      errorCode = errorJson?.error?.code || errorJson?.code || "";
      errorMessage = errorJson?.error?.message || errorJson?.message || "";
    } catch {
      errorMessage = errorText;
    }

    if (response.status === 401 || response.status === 403) {
      return {
        provider: "mimo",
        valid: false,
        error: "MiMo API Key 无效或已过期",
        errorCode: "invalid_key",
      };
    }

    if (response.status === 402 || response.status === 429) {
      const isQuotaError =
        errorCode.includes("insufficient") ||
        errorCode.includes("quota") ||
        errorCode.includes("balance") ||
        errorMessage.includes("insufficient") ||
        errorMessage.includes("quota") ||
        errorMessage.includes("余额");

      if (isQuotaError || response.status === 402) {
        return {
          provider: "mimo",
          valid: false,
          error: "MiMo API Key 余额不足，请前往 MiMo 控制台充值",
          errorCode: "insufficient_quota",
        };
      }

      return {
        provider: "mimo",
        valid: false,
        error: "请求频率超限，请稍后再试",
        errorCode: "rate_limit",
      };
    }

    return {
      provider: "mimo",
      valid: false,
      error: `验证失败: ${response.status} - ${errorMessage || errorText}`,
      errorCode: "unknown",
    };
  } catch (error) {
    clearTimeout(timeoutId);
    if (error instanceof Error && error.name === "AbortError") {
      return {
        provider: "mimo",
        valid: false,
        error: "验证超时，请检查网络连接",
        errorCode: "timeout",
      };
    }
    return {
      provider: "mimo",
      valid: false,
      error: `网络错误: ${String(error)}`,
      errorCode: "network_error",
    };
  }
}

export async function POST(request: NextRequest) {
  try {
    const mimoKey = request.headers.get("x-mimo-api-key")?.trim() || "";

    if (!mimoKey) {
      return NextResponse.json(
        { error: "未提供 MiMo API Key", valid: false },
        { status: 400 }
      );
    }

    const result = await validateMimoKey(mimoKey);

    if (result.valid) {
      return NextResponse.json({ valid: true, results: [result] });
    }

    return NextResponse.json({
      valid: false,
      error: result.error || "MiMo API Key 验证失败",
      errorCode: result.errorCode || "unknown",
      results: [result],
    });
  } catch (error) {
    return NextResponse.json(
      { error: String(error ?? "Unknown error"), valid: false },
      { status: 500 }
    );
  }
}
