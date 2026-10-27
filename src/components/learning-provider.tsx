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
} from "@/repositories/learning-repository";
import { stateSchema, type LearningState, type Draft } from "@/domain/models";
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
}
const LearningContext = createContext<LearningContextValue | null>(null);
export function LearningProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<LearningState>(() => createSeed());
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const repository = useRef<LearningRepository | null>(null);
  const current = useRef(state);
  const corrupt = useRef(false);
  useEffect(() => {
    try {
      repository.current = new BrowserLearningRepository(window.localStorage);
      const saved = repository.current.load();
      if (saved) {
        current.current = saved;
        setState(saved);
      }
    } catch {
      corrupt.current = true;
      setStorageError(
        "Không đọc được dữ liệu đã lưu. Dữ liệu gốc được giữ nguyên. Hãy xuất dữ liệu hiện tại hoặc đặt lại trong Cài đặt để lưu tiếp.",
      );
    }
    setReady(true);
    const sync = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) return;
      try {
        const incoming = repository.current?.load() ?? createSeed();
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
  }, []);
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
      dispatch({
        type: "draft/update",
        patch,
        updatedAt: new Date().toISOString(),
      });
    },
    [dispatch],
  );
  const reset = useCallback(() => {
    const fresh = createSeed();
    try {
      if (!repository.current)
        repository.current = new BrowserLearningRepository(window.localStorage);
      repository.current.save(fresh);
      corrupt.current = false;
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
  }, []);
  const importData = useCallback((text: string) => {
    const restored = stateSchema.parse(JSON.parse(text));
    if (!repository.current)
      repository.current = new BrowserLearningRepository(window.localStorage);
    repository.current.save(restored);
    corrupt.current = false;
    current.current = restored;
    setState(restored);
    setStorageError(null);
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
