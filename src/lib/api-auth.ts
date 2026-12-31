import { NextResponse } from "next/server";
import { isGuestUser } from "@/lib/demo-mode";

// 本地自玩模式：无登录、无额度、无 Supabase。鉴权一律放行（游客身份），
// 额度与会话校验恒通过，避免任何数据库依赖。
export async function authenticateRequest(request: Request): Promise<
  | { user: { id: string } }
  | { error: NextResponse }
> {
  const guestId = request.headers.get("x-guest-id") || request.headers.get("X-Guest-Id") || "guest_local";
  const userId = isGuestUser(guestId) ? guestId : `guest_${guestId}`;
  return { user: { id: userId } };
}

export async function requireCredits(_userId: string): Promise<boolean> {
  return true;
}

export async function hasAuthorizedActiveGameSession(
  _userId: string,
  _sessionId?: string | null,
): Promise<boolean> {
  return true;
}

export const hasRecentUnfinishedGameSession = hasAuthorizedActiveGameSession;
