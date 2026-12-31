import { readGuestIdFromStorage, getGuestId } from "@/lib/demo-mode";
import { fetchDemoModeConfigClient } from "@/lib/demo-config";

export async function getAuthHeaders(): Promise<Record<string, string>> {
  // 本地自玩模式：跳过 supabase 登录会话查询（假 Supabase 连不上，会白白等待 10 秒超时），
  // 直接返回游客身份，避免每个 LLM 请求都延迟且偶发 401。
  const existingGuestId = readGuestIdFromStorage();
  if (existingGuestId) {
    return { "X-Guest-Id": existingGuestId };
  }

  const demoConfig = await fetchDemoModeConfigClient();
  if (demoConfig.active) {
    const guestId = getGuestId();
    if (guestId) return { "X-Guest-Id": guestId };
  }
  return {};
}
