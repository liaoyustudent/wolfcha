"use client";

import { useCallback, useEffect, useState } from "react";
import type { CustomCharacter, CustomCharacterInput } from "@/types/custom-character";
import { MAX_CUSTOM_CHARACTERS } from "@/types/custom-character";
import { fillCustomCharacterOptionalFields } from "@/lib/custom-character-defaults";

// 本地自玩模式：自定义角色不再依赖 Supabase 数据库，改存 localStorage 持久化。
const STORAGE_KEY = "wolfcha_custom_characters";

function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `char_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function loadFromStorage(): CustomCharacter[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (c): c is CustomCharacter =>
        typeof c === "object" && c !== null && typeof (c as CustomCharacter).id === "string",
    );
  } catch {
    return [];
  }
}

function saveToStorage(characters: CustomCharacter[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(characters));
  } catch {
    // 忽略写入失败（如存储已满）
  }
}

export function useCustomCharacters(_user?: unknown) {
  void _user; // 本地自玩模式不再区分用户，忽略传入的 user。
  const [characters, setCharacters] = useState<CustomCharacter[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchCharacters = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setCharacters(loadFromStorage());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch characters");
    } finally {
      setLoading(false);
    }
  }, []);

  const createCharacter = useCallback(async (input: CustomCharacterInput): Promise<CustomCharacter | null> => {
    if (characters.length >= MAX_CUSTOM_CHARACTERS) {
      setError(`Maximum ${MAX_CUSTOM_CHARACTERS} custom characters allowed`);
      return null;
    }

    setLoading(true);
    setError(null);

    try {
      const normalizedInput = fillCustomCharacterOptionalFields(input);
      const avatarSeed = input.avatar_seed || `${input.display_name}-${Date.now()}`;
      const now = new Date().toISOString();

      const newChar: CustomCharacter = {
        id: generateId(),
        user_id: "local",
        display_name: normalizedInput.display_name.trim(),
        gender: normalizedInput.gender,
        age: normalizedInput.age,
        mbti: normalizedInput.mbti.toUpperCase(),
        basic_info: normalizedInput.basic_info?.trim() || undefined,
        style_label: normalizedInput.style_label?.trim() || undefined,
        avatar_seed: avatarSeed,
        is_deleted: false,
        created_at: now,
        updated_at: now,
      };

      const next = [newChar, ...characters];
      setCharacters(next);
      saveToStorage(next);
      return newChar;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create character");
      return null;
    } finally {
      setLoading(false);
    }
  }, [characters]);

  const updateCharacter = useCallback(async (
    id: string,
    input: Partial<CustomCharacterInput>
  ): Promise<CustomCharacter | null> => {
    setLoading(true);
    setError(null);

    try {
      const existing = characters.find((c) => c.id === id);
      if (!existing) return null;

      const shouldNormalizeOptionalFields =
        input.mbti !== undefined || input.basic_info !== undefined || input.style_label !== undefined;
      const normalizedInput = shouldNormalizeOptionalFields
        ? fillCustomCharacterOptionalFields({
            display_name: input.display_name ?? existing.display_name,
            gender: (input.gender as CustomCharacterInput["gender"]) ?? existing.gender,
            age: input.age ?? existing.age,
            mbti: input.mbti ?? existing.mbti,
            basic_info: input.basic_info ?? existing.basic_info ?? "",
            style_label: input.style_label ?? existing.style_label ?? "",
            avatar_seed: input.avatar_seed ?? existing.avatar_seed,
          })
        : null;

      const updated: CustomCharacter = {
        ...existing,
        display_name: input.display_name !== undefined ? input.display_name.trim() : existing.display_name,
        gender: input.gender !== undefined ? input.gender : existing.gender,
        age: input.age !== undefined ? input.age : existing.age,
        mbti: input.mbti !== undefined ? (normalizedInput?.mbti ?? input.mbti).toUpperCase() : existing.mbti,
        basic_info: input.basic_info !== undefined ? (normalizedInput?.basic_info?.trim() || undefined) : existing.basic_info,
        style_label: input.style_label !== undefined ? (normalizedInput?.style_label?.trim() || undefined) : existing.style_label,
        avatar_seed: input.avatar_seed !== undefined ? input.avatar_seed : existing.avatar_seed,
        updated_at: new Date().toISOString(),
      };

      const next = characters.map((c) => (c.id === id ? updated : c));
      setCharacters(next);
      saveToStorage(next);
      return updated;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update character");
      return null;
    } finally {
      setLoading(false);
    }
  }, [characters]);

  const deleteCharacter = useCallback(async (id: string): Promise<boolean> => {
    setLoading(true);
    setError(null);

    try {
      const next = characters.filter((c) => c.id !== id);
      setCharacters(next);
      saveToStorage(next);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete character");
      return false;
    } finally {
      setLoading(false);
    }
  }, [characters]);

  useEffect(() => {
    void fetchCharacters();
  }, [fetchCharacters]);

  return {
    characters,
    loading,
    error,
    fetchCharacters,
    createCharacter,
    updateCharacter,
    deleteCharacter,
    canAddMore: characters.length < MAX_CUSTOM_CHARACTERS,
    remainingSlots: MAX_CUSTOM_CHARACTERS - characters.length,
  };
}
