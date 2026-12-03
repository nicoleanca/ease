// Shared data shapes for Ease. These mirror the Supabase tables
// (see supabase/schema.sql): tasks, events, goals, notes and
// journal_entries. Fields are optional / nullable where the app
// genuinely allows that (e.g. a task with no area yet, a one-off
// task with no start time), so the types describe real data
// instead of pretending every row is complete.
export type AreaId =
  | "Work" | "Sport" | "Health" | "Creative" | "Holiday"
  | "Personal events" | "Cora" | "Birthdays" | "Food" | "Chores" | "Other";

export type Frequency = "daily" | "weekly" | "one-off";
export type GoalTerm = "long-term" | "short-term";
export type CalendarView = "today" | "week" | "month";

export interface Area {
  id: AreaId;
  color: string;
  soft: string;
}

export interface EaseTask {
  // Optional: a new task has no id until Supabase (or the local
  // fallback) assigns one.
  id?: string;
  title: string;
  done?: boolean;
  due_date?: string | null;
  area?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  duration_minutes?: number | null;
  recurrence?: Frequency;
  frequency?: Frequency;
  follow_up?: string | null;
  done_dates?: string[];
  sort_order?: number | null;
  is_chore?: boolean;
  goal_id?: string | null;
  user_id?: string | null;
  is_sample?: boolean;
  [key: string]: unknown;
}

export interface EaseEvent {
  id: string;
  title: string;
  day: string;
  end_day?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  area?: AreaId | string | null;
  is_birthday?: boolean;
  notes?: string | null;
  user_id?: string | null;
  is_sample?: boolean;
  [key: string]: unknown;
}

export interface EaseGoal {
  id: string;
  title: string;
  description?: string | null;
  progress?: number;
  next_step?: string | null;
  area?: string | null;
  term?: GoalTerm;
  sort_order?: number | null;
  created_at?: string | null;
  user_id?: string | null;
  [key: string]: unknown;
}

export interface EaseNote {
  id?: string;
  day?: string;
  title?: string;
  content?: string;
  user_id?: string | null;
  [key: string]: unknown;
}

export interface JournalEntry {
  id?: string;
  day: string;
  content: string;
  stickers: string[];
  user_id?: string | null;
  [key: string]: unknown;
}

export interface TimedItem {
  key: string;
  kind: "task" | "event";
  // The task or event this slot belongs to. Typed as any on purpose:
  // the slot is built from either shape and the code only reads a
  // couple of fields off it (due_date, id) after checking kind.
  ref: any;
  title: string;
  startMin: number;
  endMin: number;
  area?: string | null;
  done?: boolean;
  duration?: number | null;
  follow_up?: string | null;
  recurrence?: string;
  col?: number;
  cols?: number;
  top?: number;
  height?: number;
}

export interface AllDayBar {
  key: string;
  label: string;
  area: string | null;
  kind: "public-holiday" | "event";
}
