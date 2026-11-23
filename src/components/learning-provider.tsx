"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createSeed } from "@/data/seed";
import {
  BrowserLearningRepository,
  STORAGE_KEY,
  accountStorageKey,
  importLegacyLearningData,
} from "@/repositories/learning-repository";
import { stateSchema, draftsConflict, type LearningState, type Draft } from "@/domain/models";
import type { LearningAction } from "@/domain/learning";
import type { LearningRepository } from "@/repositories/learning-repository";
import { applyAndPersist } from "@/services/learning-state";

interface LearningContextValue {
  state: LearningState;
  ready: boolean;
  storageError: string | null;
  dispatch: (action: LearningAction) => boolean;
  updateDraft: (patch: Partial<Pick<Draft, "essay">>) => void;
  reset: () => boolean;
  importData: (text: string) => void;
  legacyAvailable: boolean;
  importLegacy: () => void;
}
const LearningContext = createContext<LearningContextValue | null>(null);
export function LearningProvider({ children, userId, userName }: {
  children: ReactNode;
  userId: string;
  userName: string;
}) {
  const storageKey = accountStorageKey(userId);
  const initial = useCallback(() => {
    const seed = createSeed();
    return { ...seed, profile: { ...seed.profile, name: userName.slice(0, 60) || "Bạn" } };
  }, [userName]);
  const [state, setState] = useState<LearningState>(initial);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const repository = useRef<LearningRepository | null>(null);
  const current = useRef(state);
  const corrupt = useRef(false);
  const conflictDetected = useRef(false);
  const locallyEditedDraft = useRef<string | null>(null);
  const [legacyAvailable, setLegacyAvailable] = useState(false);
  useEffect(() => {
    try {
      repository.current = new BrowserLearningRepository(window.localStorage, storageKey);
      const saved = repository.current.load();
      if (saved) {
        current.current = saved;
        setState(saved);
      }
      setLegacyAvailable(window.localStorage.getItem(STORAGE_KEY) !== null);
    } catch {
      corrupt.current = true;
      setStorageError(
        "Không đọc được dữ liệu đã lưu. Dữ liệu gốc được giữ nguyên. Hãy xuất dữ liệu hiện tại hoặc đặt lại trong Cài đặt để lưu tiếp.",
      );
    }
    setReady(true);
    const sync = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) {
        setLegacyAvailable(event.newValue !== null);
        return;
      }
      if (event.key !== storageKey && event.key !== null) return;
      if (conflictDetected.current) return;
      try {
        const incoming = repository.current?.load() ?? initial();
        if (locallyEditedDraft.current === current.current.draft?.id && draftsConflict(current.current.draft, incoming.draft)) {
          conflictDetected.current = true;
          corrupt.current = true;
          setStorageError(current.current.profile.language === "en"
            ? "Another tab changed this draft. Your text is kept in this tab. Download it or export a backup before reloading to choose the other version."
            : "Bản nháp đã thay đổi ở tab khác. Nội dung tại tab này đang được giữ. Hãy tải bản nháp hoặc xuất bản sao trước khi tải lại để chọn bản bên kia.");
          return;
        }
        current.current = incoming;
        setState(incoming);
        corrupt.current = false;
        setStorageError(null);
      } catch {
        corrupt.current = true;
        setStorageError(
          "Dữ liệu từ tab khác không hợp lệ. Hãy xuất bản hiện tại trước khi đặt lại.",
        );
      }
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [storageKey, initial]);
  const dispatch = useCallback(
    (action: LearningAction) => {
      const result = applyAndPersist(
        current.current,
        action,
        corrupt.current ? null : repository.current,
      );
      current.current = result.state;
      setState(result.state);
      if (corrupt.current) return false;
      if (result.saved) {
        setStorageError(null);
      } else {
        setStorageError(
          "Trình duyệt chưa lưu được thay đổi. Giữ tab này mở và xuất bản sao trong Cài đặt để tránh mất bài.",
        );
      }
      return result.saved;
    },
    [],
  );
  const updateDraft = useCallback(
    (patch: Partial<Pick<Draft, "essay">>) => {
      locallyEditedDraft.current = current.current.draft?.id ?? null;
      dispatch({
        type: "draft/update",
        patch,
        updatedAt: new Date().toISOString(),
      });
    },
    [dispatch],
  );
  const reset = useCallback(() => {
    const fresh = initial();
    try {
      if (!repository.current)
        repository.current = new BrowserLearningRepository(window.localStorage, storageKey);
      repository.current.save(fresh);
      corrupt.current = false;
      conflictDetected.current = false;
      current.current = fresh;
      setState(fresh);
      setStorageError(null);
      return true;
    } catch {
      setStorageError(
        "Không thể đặt lại dữ liệu. Kiểm tra quyền lưu trữ của trình duyệt.",
      );
      return false;
    }
  }, [storageKey, initial]);
  const importData = useCallback((text: string) => {
    const restored = stateSchema.parse(JSON.parse(text));
    if (!repository.current)
      repository.current = new BrowserLearningRepository(window.localStorage, storageKey);
    repository.current.save(restored);
    corrupt.current = false;
    conflictDetected.current = false;
    current.current = restored;
    setState(restored);
    setStorageError(null);
  }, [storageKey]);
  const importLegacy = useCallback(() => {
    if (!repository.current) throw new Error("Storage unavailable");
    const restored = importLegacyLearningData(window.localStorage, repository.current);
    current.current = restored;
    setState(restored);
    corrupt.current = false;
    conflictDetected.current = false;
    setStorageError(null);
    setLegacyAvailable(false);
  }, []);
  return (
    <LearningContext.Provider
      value={{
        state,
        ready,
        storageError,
        dispatch,
        updateDraft,
        reset,
        importData,
        legacyAvailable,
        importLegacy,
      }}
    >
      {children}
    </LearningContext.Provider>
  );
}
export function useLearning() {
  const context = useContext(LearningContext);
  if (!context) throw new Error("LearningProvider is required");
  return context;
}
