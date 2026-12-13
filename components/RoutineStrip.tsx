"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, Repeat, Trash2, X } from "lucide-react";

export type RoutineItem = {
  id: string;
  title: string;
  /** Weekdays the item applies to, 0 = Sunday ... 6 = Saturday. */
  days: number[];
};

export type RoutineLog = {
  /** Local date key (YYYY-MM-DD) the handled list belongs to. */
  date: string;
  /** Routine item ids already added or skipped on that date. */
  handled: string[];
};

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const WEEKDAYS = [1, 2, 3, 4, 5];
const DAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"];

type Props = {
  darkMode: boolean;
  today: string;
  items: RoutineItem[];
  setItems: (next: RoutineItem[]) => void;
  log: RoutineLog;
  /** Inserts the given routine items into today's task list. */
  onAdd: (items: RoutineItem[]) => void;
  /** Marks the given items as skipped for today. */
  onSkip: (ids: string[]) => void;
};

export default function RoutineStrip({
  darkMode,
  today,
  items,
  setItems,
  log,
  onAdd,
  onSkip,
}: Props) {
  const [open, setOpen] = useState(false);
  const [managing, setManaging] = useState(false);
  const [draft, setDraft] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const weekday = new Date().getDay();

  const handled = log.date === today ? log.handled : [];

  const dueItems = useMemo(
    () =>
      items.filter(
        (item) => item.days.includes(weekday) && !handled.includes(item.id)
      ),
    [items, weekday, handled]
  );

  // Pre-select everything due whenever the panel opens or the list changes.
  useEffect(() => {
    if (open && !managing) setSelected(dueItems.map((item) => item.id));
  }, [open, managing, dueItems]);

  useEffect(() => {
    if (!open) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };

    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onDown);
    };
  }, [open]);

  const hasItems = items.length > 0;
  const showStrip = dueItems.length > 0;

  const addItem = () => {
    const title = draft.trim();
    if (!title) return;
    setItems([
      ...items,
      { id: crypto.randomUUID(), title, days: [...ALL_DAYS] },
    ]);
    setDraft("");
  };

  const toggleDay = (id: string, day: number) => {
    setItems(
      items.map((item) => {
        if (item.id !== id) return item;
        const days = item.days.includes(day)
          ? item.days.filter((value) => value !== day)
          : [...item.days, day].sort();
        return { ...item, days };
      })
    );
  };

  const setPreset = (id: string, days: number[]) => {
    setItems(items.map((item) => (item.id === id ? { ...item, days } : item)));
  };

  const addSelected = () => {
    const chosen = dueItems.filter((item) => selected.includes(item.id));
    if (chosen.length === 0) return;
    onAdd(chosen);
    setOpen(false);
  };

  const muted = darkMode ? "text-white/50" : "text-[#667085]";
  const strong = darkMode ? "text-white" : "text-[#111827]";
  const divider = darkMode ? "border-white/[0.08]" : "border-[#EDF1F6]";

  const chip = darkMode
    ? "border-blue-300/20 bg-blue-400/[0.07] text-blue-200 hover:bg-blue-400/[0.14]"
    : "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100";

  const primaryBtn = darkMode
    ? "border-blue-300/25 bg-blue-400/20 text-blue-100 hover:bg-blue-400/30"
    : "border-blue-600 bg-blue-600 text-white hover:bg-blue-700";

  const ghostBtn = darkMode
    ? "text-white/55 hover:bg-white/[0.06] hover:text-white"
    : "text-[#667085] hover:bg-[#F1F5F9] hover:text-[#111827]";

  return (
    <div ref={rootRef} className="relative mb-3">
      {showStrip ? (
        <div
          className={`flex min-h-[34px] items-center gap-2 rounded-[9px] border px-2.5 py-1 ${chip.split(" hover:")[0]}`}
        >
          <Repeat size={13} strokeWidth={2} className="shrink-0" />
          <span className="min-w-0 flex-1 truncate text-[11.5px] font-[650]">
            Routine · {dueItems.length}{" "}
            {dueItems.length === 1 ? "task" : "tasks"} for today
          </span>
          <button
            type="button"
            onClick={() => onAdd(dueItems)}
            className={`h-6 rounded-[6px] border px-2.5 text-[11px] font-[700] transition active:scale-95 ${primaryBtn}`}
          >
            Add all
          </button>
          <button
            type="button"
            onClick={() => {
              setManaging(false);
              setOpen((value) => !value);
            }}
            aria-expanded={open}
            className={`h-6 rounded-[6px] px-2 text-[11px] font-[650] transition ${ghostBtn}`}
          >
            Pick…
          </button>
          <button
            type="button"
            onClick={() => onSkip(dueItems.map((item) => item.id))}
            aria-label="Skip routine today"
            title="Skip today"
            className={`flex h-6 w-6 items-center justify-center rounded-[6px] transition ${ghostBtn}`}
          >
            <X size={13} />
          </button>
        </div>
      ) : (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              setManaging(true);
              setOpen((value) => !value);
            }}
            aria-expanded={open}
            className={`inline-flex h-6 items-center gap-1.5 rounded-[6px] px-2 text-[11px] font-[650] transition ${ghostBtn}`}
          >
            <Repeat size={12} strokeWidth={2} />
            {hasItems ? "Routine" : "Set up routine"}
          </button>
        </div>
      )}

      {open && (
        <div
          role="dialog"
          aria-label="Daily routine"
          className={`absolute right-0 z-30 mt-1.5 w-full max-w-[420px] rounded-[12px] border p-3 shadow-[0_18px_44px_rgba(15,23,42,0.18)] ${
            darkMode
              ? "border-white/[0.12] bg-[#12161d]"
              : "border-[#E3EAF3] bg-white"
          }`}
        >
          <div className="mb-2 flex items-center justify-between">
            <p className={`text-[12px] font-[750] ${strong}`}>
              {managing ? "Your routine" : "Today’s routine"}
            </p>
            <button
              type="button"
              onClick={() => setManaging((value) => !value)}
              className={`text-[11px] font-[650] ${
                darkMode ? "text-blue-300" : "text-blue-600"
              } hover:underline`}
            >
              {managing ? "Back" : "Manage"}
            </button>
          </div>

          {!managing && (
            <>
              <ul className="space-y-0.5">
                {dueItems.map((item) => {
                  const checked = selected.includes(item.id);
                  return (
                    <li key={item.id}>
                      <label
                        className={`flex cursor-pointer items-center gap-2.5 rounded-[7px] px-1.5 py-1.5 text-[12.5px] font-[550] ${strong} ${
                          darkMode
                            ? "hover:bg-white/[0.05]"
                            : "hover:bg-[#F6F8FB]"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelected((current) =>
                              checked
                                ? current.filter((id) => id !== item.id)
                                : [...current, item.id]
                            )
                          }
                          className="h-3.5 w-3.5 accent-blue-600"
                        />
                        <span className="min-w-0 flex-1 truncate">
                          {item.title}
                        </span>
                      </label>
                    </li>
                  );
                })}
                {dueItems.length === 0 && (
                  <li className={`px-1.5 py-2 text-[12px] ${muted}`}>
                    Nothing left for today.
                  </li>
                )}
              </ul>
              <div className={`mt-2 flex justify-end gap-2 border-t pt-2.5 ${divider}`}>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className={`h-7 rounded-[7px] px-3 text-[11.5px] font-[650] ${ghostBtn}`}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={addSelected}
                  disabled={selected.length === 0}
                  className={`h-7 rounded-[7px] border px-3 text-[11.5px] font-[700] transition disabled:opacity-40 ${primaryBtn}`}
                >
                  Add selected ({selected.length})
                </button>
              </div>
            </>
          )}

          {managing && (
            <>
              <ul className="max-h-[260px] space-y-1 overflow-y-auto">
                {items.map((item) => (
                  <li
                    key={item.id}
                    className={`rounded-[8px] border px-2.5 py-2 ${divider}`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`min-w-0 flex-1 truncate text-[12.5px] font-[600] ${strong}`}
                      >
                        {item.title}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setItems(items.filter((other) => other.id !== item.id))
                        }
                        aria-label={`Remove ${item.title}`}
                        className={`flex h-6 w-6 items-center justify-center rounded-[6px] ${ghostBtn}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <div className="mt-1.5 flex items-center gap-1">
                      {DAY_LETTERS.map((letter, day) => {
                        const on = item.days.includes(day);
                        return (
                          <button
                            key={day}
                            type="button"
                            onClick={() => toggleDay(item.id, day)}
                            aria-pressed={on}
                            className={`h-5 w-5 rounded-full border text-[9.5px] font-[750] transition ${
                              on
                                ? "border-blue-600 bg-blue-600 text-white"
                                : darkMode
                                ? "border-white/[0.12] text-white/40"
                                : "border-[#D9E1EC] text-[#98A2B3]"
                            }`}
                          >
                            {letter}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => setPreset(item.id, [...WEEKDAYS])}
                        className={`ml-1 text-[10.5px] font-[650] ${muted} hover:underline`}
                      >
                        Weekdays
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreset(item.id, [...ALL_DAYS])}
                        className={`text-[10.5px] font-[650] ${muted} hover:underline`}
                      >
                        Daily
                      </button>
                    </div>
                  </li>
                ))}
                {items.length === 0 && (
                  <li className={`px-1 py-2 text-[12px] ${muted}`}>
                    Add the tasks you do every day. Each morning you can drop
                    them into your list in one tap.
                  </li>
                )}
              </ul>

              <div className="mt-2 flex items-center gap-2">
                <input
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      addItem();
                    }
                  }}
                  placeholder="Add a routine task…"
                  aria-label="New routine task"
                  className={`h-8 min-w-0 flex-1 rounded-[7px] border bg-transparent px-2.5 text-[12.5px] outline-none ${
                    darkMode
                      ? "border-white/[0.12] text-white placeholder:text-white/35 focus:border-blue-300/40"
                      : "border-[#D9E1EC] text-[#111827] placeholder:text-[#98A2B3] focus:border-blue-400"
                  }`}
                />
                <button
                  type="button"
                  onClick={addItem}
                  disabled={!draft.trim()}
                  aria-label="Add routine task"
                  className={`flex h-8 w-8 items-center justify-center rounded-[7px] border transition disabled:opacity-40 ${primaryBtn}`}
                >
                  <Plus size={15} />
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
