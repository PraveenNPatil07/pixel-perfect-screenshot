import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Issue, Repository } from "./github";
export interface SavedItem {
  id: number;
  kind: "repository" | "issue";
  repository?: Repository;
  issue?: Issue;
}
interface SavedState {
  items: SavedItem[];
  recent: Repository[];
  toggle: (item: SavedItem) => void;
  isSaved: (id: number) => boolean;
  remember: (repository: Repository) => void;
  ready: boolean;
}
const SavedContext = createContext<SavedState | null>(null);
export function SavedProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<SavedItem[]>([]);
  const [recent, setRecent] = useState<Repository[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem("reposcope-saved") ?? "[]");
      const history: unknown = JSON.parse(localStorage.getItem("reposcope-recent") ?? "[]");
      if (Array.isArray(stored))
        setItems(
          stored.filter(
            (item: SavedItem) =>
              item &&
              typeof item.id === "number" &&
              ((item.kind === "repository" && item.repository?.full_name) ||
                (item.kind === "issue" && item.issue?.html_url)),
          ),
        );
      if (Array.isArray(history))
        setRecent(
          history
            .filter((item: Repository) => item && typeof item.full_name === "string")
            .slice(0, 6),
        );
    } catch {
      /* A malformed or disabled store falls back to this session. */
    }
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready) {
      try {
        localStorage.setItem("reposcope-saved", JSON.stringify(items));
        localStorage.setItem("reposcope-recent", JSON.stringify(recent));
      } catch {
        /* Session remains usable when storage is full. */
      }
    }
  }, [items, recent, ready]);
  return (
    <SavedContext.Provider
      value={{
        items,
        recent,
        ready,
        isSaved: (id) => items.some((item) => item.id === id),
        toggle: (item) =>
          setItems((prev) =>
            prev.some((x) => x.id === item.id)
              ? prev.filter((x) => x.id !== item.id)
              : [...prev, item],
          ),
        remember: (repository) =>
          setRecent((prev) =>
            prev[0]?.id === repository.id
              ? prev
              : [repository, ...prev.filter((x) => x.id !== repository.id)].slice(0, 6),
          ),
      }}
    >
      {children}
    </SavedContext.Provider>
  );
}
export function useSaved() {
  const context = useContext(SavedContext);
  if (!context) throw new Error("SavedProvider is required");
  return context;
}
