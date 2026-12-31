import { NextResponse } from "next/server";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { isGuestUser } from "@/lib/demo-mode";

export const dynamic = "force-dynamic";

// 本地自玩模式：对局信息不再写 Supabase 数据库，改为本地 JSON 文件缓存。
const DATA_DIR = path.join(process.cwd(), "data");
const SESSIONS_FILE = path.join(DATA_DIR, "game-sessions.json");

interface GameSessionRecord {
  id: string;
  user_id: string;
  player_count: number;
  difficulty: string | null;
  completed: boolean;
  lifecycle_status: "starting" | "running" | "failed" | "abandoned" | "completed";
  started_at: string;
  used_custom_key: boolean;
  model_used: string | null;
  region: string | null;
  rounds_played: number;
  duration_seconds: number;
  winner: "wolf" | "villager" | null;
  last_activity_at: string;
  ended_at: string | null;
}

interface CreateSessionPayload {
  action: "create";
  playerCount: number;
  difficulty?: string;
  usedCustomKey: boolean;
  modelUsed?: string;
  userEmail?: string | null;
  region?: string | null;
}

interface UpdateSessionPayload {
  action: "update";
  sessionId: string;
  accessToken?: string;
  lifecycleStatus: GameSessionRecord["lifecycle_status"];
  winner?: "wolf" | "villager" | null;
  completed: boolean;
  roundsPlayed: number;
  durationSeconds: number;
}

type GameSessionPayload = CreateSessionPayload | UpdateSessionPayload;

const LIFECYCLE_STATUSES: GameSessionRecord["lifecycle_status"][] = [
  "starting",
  "running",
  "failed",
  "abandoned",
  "completed",
];

function isLifecycleStatus(value: unknown): value is GameSessionRecord["lifecycle_status"] {
  return LIFECYCLE_STATUSES.includes(value as GameSessionRecord["lifecycle_status"]);
}

function canTransitionLifecycle(
  current: GameSessionRecord["lifecycle_status"],
  next: GameSessionRecord["lifecycle_status"],
): boolean {
  if (current === next) return true;
  if (current === "starting") return next === "running" || next === "failed" || next === "abandoned";
  if (current === "running") return next === "failed" || next === "abandoned" || next === "completed";
  return false;
}

async function readSessions(): Promise<GameSessionRecord[]> {
  try {
    const raw = await fs.readFile(SESSIONS_FILE, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as GameSessionRecord[]) : [];
  } catch {
    return [];
  }
}

async function writeSessions(sessions: GameSessionRecord[]): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(SESSIONS_FILE, JSON.stringify(sessions, null, 2), "utf8");
}

export async function POST(request: Request) {
  let payload: GameSessionPayload;
  try {
    payload = (await request.json()) as GameSessionPayload;
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const guestId = request.headers.get("x-guest-id") || request.headers.get("X-Guest-Id") || "local";
  const effectiveUserId = isGuestUser(guestId) ? guestId : `guest_${guestId}`;

  if (payload.action === "create") {
    const nowIso = new Date().toISOString();
    const record: GameSessionRecord = {
      id: randomUUID(),
      user_id: effectiveUserId,
      player_count: payload.playerCount,
      difficulty: payload.difficulty || null,
      completed: false,
      lifecycle_status: "starting",
      started_at: nowIso,
      used_custom_key: payload.usedCustomKey,
      model_used: payload.modelUsed || null,
      region: payload.region || null,
      rounds_played: 0,
      duration_seconds: 0,
      winner: null,
      last_activity_at: nowIso,
      ended_at: null,
    };

    const sessions = await readSessions();
    sessions.push(record);
    await writeSessions(sessions);

    return NextResponse.json({ success: true, sessionId: record.id });
  }

  if (payload.action === "update") {
    if (!isLifecycleStatus(payload.lifecycleStatus)) {
      return NextResponse.json({ error: "Invalid lifecycle status" }, { status: 400 });
    }

    const nowIso = new Date().toISOString();
    const isCompleted = payload.lifecycleStatus === "completed";
    const isTerminal = ["failed", "abandoned", "completed"].includes(payload.lifecycleStatus);

    const sessions = await readSessions();
    const idx = sessions.findIndex((s) => s.id === payload.sessionId && s.user_id === effectiveUserId);
    if (idx === -1) {
      return NextResponse.json({ error: "Game session not found" }, { status: 404 });
    }

    const current = sessions[idx];
    if (!canTransitionLifecycle(current.lifecycle_status, payload.lifecycleStatus)) {
      return NextResponse.json({ error: "Invalid lifecycle transition" }, { status: 409 });
    }

    sessions[idx] = {
      ...current,
      winner: isCompleted ? payload.winner ?? null : null,
      completed: isCompleted,
      lifecycle_status: payload.lifecycleStatus,
      rounds_played: payload.roundsPlayed,
      duration_seconds: payload.durationSeconds,
      last_activity_at: nowIso,
      ended_at: isTerminal ? nowIso : null,
    };

    await writeSessions(sessions);

    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
