import "server-only";

// 本地自玩模式：游戏会话可观测性事件不再写 Supabase，改为 no-op。
// 保留接口签名，避免 /api/chat 等调用方改动。

export type GameSessionLifecycleStatus =
  | "starting"
  | "running"
  | "failed"
  | "abandoned"
  | "completed";

export type GameSessionConsumeOutcome = "success" | "replay" | "reject";
export type GameSessionAiOutcome =
  | "success"
  | "http_error"
  | "network_error"
  | "cancelled"
  | "interrupted"
  | "error";

export interface GameSessionCreditEventInput {
  eventId: string;
  sessionId?: string | null;
  userId: string;
  requestId: string;
  errorCode?: string | null;
  outcome: GameSessionConsumeOutcome;
}

export interface GameSessionAiAttemptInput {
  eventId: string;
  sessionId: string;
  userId: string;
  requestId: string;
  attempt: number;
  provider: "zenmux" | "dashscope" | "tokendance" | "mimo";
  promptScope: "gameplay" | "utility";
  mode: "completion" | "batch" | "stream";
  outcome: GameSessionAiOutcome;
  httpStatus?: number | null;
  durationMs: number;
  errorCode?: string | null;
  model: string;
  inputChars: number;
  outputChars: number;
  promptTokens: number;
  completionTokens: number;
}

export interface GameSessionAiAttemptResult {
  eventId: string;
  replayed: boolean;
}

export async function recordGameSessionCreditEvent(
  _input: GameSessionCreditEventInput,
): Promise<void> {
  // no-op：本地自玩不记录额度事件
}

export async function recordGameSessionAiAttempt(
  input: GameSessionAiAttemptInput,
): Promise<GameSessionAiAttemptResult> {
  // no-op：本地自玩不记录 AI 调用可观测性事件
  return { eventId: input.eventId, replayed: false };
}
