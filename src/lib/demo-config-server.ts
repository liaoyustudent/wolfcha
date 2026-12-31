import type { DemoModePublicConfigSnapshot } from "@/lib/demo-config";

// 本地自玩模式：演示模式恒激活，不再读取 Supabase 数据库。
function buildActiveSnapshot(now: Date = new Date()): DemoModePublicConfigSnapshot {
  return {
    source: "database",
    enabled: true,
    active: true,
    startsAt: null,
    expiresAt: null,
    serverNow: now.toISOString(),
  };
}

export async function getDemoModeConfigServer(): Promise<DemoModePublicConfigSnapshot> {
  return buildActiveSnapshot();
}

export async function isDemoModeActiveServer(): Promise<boolean> {
  return true;
}
