export type DemoModePublicConfigSnapshot = {
  source: "database";
  enabled: boolean;
  active: boolean;
  startsAt: string | null;
  expiresAt: string | null;
  serverNow: string;
};

let cachedDemoModeConfig: DemoModePublicConfigSnapshot | null = null;

export function getDefaultDemoModeConfigSnapshot(now: Date = new Date()): DemoModePublicConfigSnapshot {
  return {
    source: "database",
    enabled: false,
    active: false,
    startsAt: null,
    expiresAt: null,
    serverNow: now.toISOString(),
  };
}

export function getCachedDemoModeConfig(): DemoModePublicConfigSnapshot | null {
  return cachedDemoModeConfig;
}

export function setCachedDemoModeConfig(snapshot: DemoModePublicConfigSnapshot) {
  cachedDemoModeConfig = snapshot;
}

export function isCachedDemoModeActiveClient(): boolean {
  return cachedDemoModeConfig?.active ?? false;
}

export async function fetchDemoModeConfigClient(): Promise<DemoModePublicConfigSnapshot> {
  // 本地自玩模式：始终返回「演示模式激活」快照，绕过登录与额度扣减，游客直接免费无限玩。
  const alwaysActive: DemoModePublicConfigSnapshot = {
    source: "database",
    enabled: true,
    active: true,
    startsAt: null,
    expiresAt: null,
    serverNow: new Date().toISOString(),
  };
  setCachedDemoModeConfig(alwaysActive);
  return alwaysActive;
}
