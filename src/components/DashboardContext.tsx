"use client";

// Shared helpers for the dashboard's interactive bits: opening the add/edit
// window, postponing an item, and the little message at the bottom with Undo.

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { ItemWithSubtasks, Section } from "@/lib/types";
import { ItemEditor } from "./ItemEditor";
import { noteProblem } from "@/lib/lastProblem";
import styles from "./DashboardContext.module.css";

type Editing = { mode: "edit"; item: ItemWithSubtasks } | { mode: "add"; section: Section } | null;
type Toast = { message: string; undo?: () => Promise<void> } | null;

type DashboardApi = {
  openEdit: (item: ItemWithSubtasks) => void;
  openAdd: (section: Section) => void;
  postpone: (item: { id: string; title: string }) => Promise<boolean>;
  showToast: (message: string, undo?: () => Promise<void>) => void;
};

const DashboardContext = createContext<DashboardApi | null>(null);

export function useDashboard(): DashboardApi {
  const api = useContext(DashboardContext);
  if (!api) throw new Error("useDashboard must be used inside DashboardProvider");
  return api;
}

/** Send a change to the server. Returns the JSON reply, or throws with a friendly message. */
export async function send(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null;
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = json.error ?? "Could not save. Try again.";
    noteProblem(`${method} ${url} failed (${res.status}): ${message}`);
    throw new Error(message);
  }
  return json;
}

export function DashboardProvider({ children, today }: { children: ReactNode; today: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState<Editing>(null);
  const [toast, setToast] = useState<Toast>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const showToast = useCallback((message: string, undo?: () => Promise<void>) => {
    clearTimeout(timer.current);
    setToast({ message, undo });
    timer.current = setTimeout(() => setToast(null), 7000);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  const postpone = useCallback(
    async (item: { id: string; title: string }) => {
      try {
        const { undo } = await send(`/api/items/${item.id}`, "PATCH", { action: "postpone" });
        router.refresh();
        showToast(`Moved "${item.title}" to tomorrow`, async () => {
          await send(`/api/items/${item.id}`, "PATCH", undo);
          router.refresh();
        });
        return true;
      } catch (error) {
        showToast((error as Error).message);
        return false;
      }
    },
    [router, showToast],
  );

  const api: DashboardApi = {
    openEdit: (item) => setEditing({ mode: "edit", item: item.flightOf ?? item }),
    openAdd: (section) => setEditing({ mode: "add", section }),
    postpone,
    showToast,
  };

  return (
    <DashboardContext.Provider value={api}>
      {children}
      {editing && (
        <ItemEditor
          key={editing.mode === "edit" ? editing.item.id : `new-${editing.section}`}
          editing={editing}
          today={today}
          onClose={() => setEditing(null)}
        />
      )}
      <div className={styles.toastArea} role="status" aria-live="polite">
        {toast && (
          <div className={styles.toast}>
            <span>{toast.message}</span>
            {toast.undo && (
              <button
                type="button"
                className={styles.undo}
                onClick={async () => {
                  const undo = toast.undo!;
                  setToast(null);
                  try {
                    await undo();
                  } catch (error) {
                    showToast((error as Error).message);
                  }
                }}
              >
                Undo
              </button>
            )}
            <button type="button" className={styles.close} onClick={() => setToast(null)} aria-label="Dismiss message">
              ×
            </button>
          </div>
        )}
      </div>
    </DashboardContext.Provider>
  );
}
