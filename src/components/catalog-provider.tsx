"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { Catalog } from "@/domain/content";
import type { Finding, LevelId } from "@/domain/models";

function build(catalog: Catalog) {
  const byId = new Map(catalog.prompts.map((prompt) => [prompt.id, prompt]));
  return {
    /** Đề đang mở, dùng cho thư viện. */
    prompts: catalog.prompts.filter((prompt) => prompt.available),
    /** Cả đề đã ẩn, để bài cũ vẫn hiện đúng tên. */
    getPrompt: (id: string) => byId.get(id),
    getExercise: (skill: Finding["skill"], level: LevelId) => catalog.exercises[skill]?.[level],
    /** Tên chung của kỹ năng, lấy từ bài luyện đầu tiên đang có. */
    exerciseTitle: (skill: Finding["skill"]) => Object.values(catalog.exercises[skill] ?? {})[0]?.title,
  };
}
const CatalogContext = createContext<ReturnType<typeof build> | null>(null);

export function CatalogProvider({ catalog, children }: { catalog: Catalog; children: ReactNode }) {
  const value = useMemo(() => build(catalog), [catalog]);
  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}
export function useCatalog() {
  const context = useContext(CatalogContext);
  if (!context) throw new Error("CatalogProvider is required");
  return context;
}
