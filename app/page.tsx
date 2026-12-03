"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { supabase, isSupabaseConfigured, signInWithGoogle, signOut } from "../lib/supabase";
import { cn } from "../lib/utils";
import type { AllDayBar, Area, AreaId, CalendarView, EaseEvent, EaseGoal, EaseNote, EaseTask, Frequency, GoalTerm, JournalEntry, TimedItem } from "../lib/types";
import type { User } from "@supabase/supabase-js";

/* ------------------------------------------------------------------ */
/* Ease v2 — Warm Minimal. Home page is modular: the MODULES array    */
/* below is the single source of truth for section order (after the    */
/* calendar, which is always first — it is the focal point). To       */
/* reorder, hide or customise a section later, edit that one array.   */
/* Order down the page: calendar + tiles together, then Today, then
   Tasks (60%) and Notes (40%) side by side, then Goals, then
   "Feeling extra productive?" (an optional, collapsed-by-default
   section for a good day), then Add, then Journal — an open book
   at the very bottom, one entry per day. Chores is
   NOT a module — it is a life-area tab (see AREAS), just like Work,
   Sport or Cora. Tapping it filters the whole page. */
const MODULES = ["calendar", "today", "tasks", "notes", "goals", "productive", "add", "journal"];

const FREQUENCIES: { id: Frequency; label: string }[] = [
  { id: "daily", label: "Daily" },
  { id: "weekly", label: "Weekly" },
  { id: "one-off", label: "One-off" },
];
const FREQUENCY_IDS = FREQUENCIES.map((f) => f.id);
const frequencyLabel = (id: string | null | undefined): string => (FREQUENCIES.find((f) => f.id === id) || {}).label || "";

const AREAS: Area[] = [
  { id: "Work", color: "#5f7f52", soft: "#e2eadd" },
  { id: "Sport", color: "#4a7a8c", soft: "#ddeaf0" },
  // Health: doctors appointments and anything medical (e.g. Psiho).
  // Calm teal — distinct from the sage Work green and the Sport blue.
  { id: "Health", color: "#2e7d74", soft: "#ddefe9" },
  { id: "Creative", color: "#b06a8a", soft: "#f6e3ec" },
  { id: "Holiday", color: "#a5762e", soft: "#f5e9d3" },
  { id: "Personal events", color: "#7a6ab0", soft: "#e9e4f6" },
  { id: "Cora", color: "#3f8f6a", soft: "#dff0e7" },
  { id: "Birthdays", color: "#5b7fa8", soft: "#e0e9f2" },
  { id: "Food", color: "#c97a1e", soft: "#fbeed3" },
  { id: "Chores", color: "#a15c3f", soft: "#f3e2d9" },
  // Other always goes last: it is the catch-all for tasks that fit
  // nowhere else, so it sits at the end of the tabs, not in the middle.
  { id: "Other", color: "#8a7f6d", soft: "#efe9dc" },
];
const AREA_IDS: string[] = AREAS.map((a) => a.id);
const areaColor = (id: string | null | undefined): string => (AREAS.find((a) => a.id === id) || {}).color || "#6f675c";
const areaSoft = (id: string | null | undefined): string => (AREAS.find((a) => a.id === id) || {}).soft || "#f3efe4";

/* Compact area dropdown, used everywhere an area is picked (Tasks,
   Goals, Notes, events). Small, not full-width: the select sizes to
   its content (max ~170px). The selected area's colour shows as a
   dot beside the select, and each option in the list is its area's
   colour with a ● — a native <select> can't hold a swatch element
   inside an <option>, so the colour travels as the option's text
   colour + bullet instead. */
function AreaSelect({ id, value, onChange, label, placeholder = "Area…", className = "", ariaInvalid }: { id?: string; value: string; onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void; label: string; placeholder?: string; className?: string; ariaInvalid?: boolean }) {
  const area = AREAS.find((a) => a.id === value);
  return (
    <span className={cn("inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-cream-300 bg-white px-2", className)}>
      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: area ? area.color : "#c9c2b4" }} aria-hidden="true" />
      <label htmlFor={id} className="sr-only">{label}</label>
      <select id={id} value={value} onChange={onChange} aria-label={label} aria-invalid={ariaInvalid} className="max-h-[40px] min-h-[40px] w-auto max-w-[170px] truncate border-0 bg-transparent px-0 text-sm">
        <option value="">{placeholder}</option>
        {AREAS.map((a) => (<option key={a.id} value={a.id} style={{ color: a.color }}>● {a.id}</option>))}
      </select>
    </span>
  );
}

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/* Day timeline: 08:00–22:00, one 56px row per hour, the whole day
   shown in one view — no up/down arrows. On desktop the full
   08:00–22:00 range shows with no scroll; on a small phone the
   timeline card may scroll vertically as a last resort if the
   14 hours genuinely don't fit. Timed items before 08:00 or at/after
   22:00 are not hidden: they show as chips above/below the timeline.
   The Week grid keeps its own wider 06:00–23:00 range below. */
const TIMELINE_START_HOUR = 6;
const TIMELINE_END_HOUR = 23;
const DAY_TIMELINE_START_HOUR = 8;
const DAY_TIMELINE_END_HOUR = 22;
const DAY_TIMELINE_HOURS = DAY_TIMELINE_END_HOUR - DAY_TIMELINE_START_HOUR;
const HOUR_PX = 56;

/* Romanian public holidays (fixed dates + Easter Monday), 2026–2027.
   Fixed: 1–2 Jan, 6–7 Jan (Epiphany), 1 May, 1 Jun (Children's Day),
   15 Aug (Assumption), 30 Nov (St Andrew), 1 Dec (National Day),
   25–26 Dec (Christmas). Easter Monday: 13 Apr 2026, 3 May 2027
   (Orthodox Easter Sunday 12 Apr 2026 / 2 May 2027). Whit Monday
   (second day of Pentecost): 8 Jun 2026, 21 Jun 2027. Extend this
   list for later years — do not guess other dates. */
const RO_PUBLIC_HOLIDAYS = new Set([
  "2026-01-01", "2026-01-02", "2026-01-06", "2026-01-07", "2026-04-13",
  "2026-05-01", "2026-06-01", "2026-06-08", "2026-08-15", "2026-11-30",
  "2026-12-01", "2026-12-25", "2026-12-26",
  "2027-01-01", "2027-01-02", "2027-01-06", "2027-01-07", "2027-05-01",
  "2027-05-03", "2027-06-01", "2027-06-21", "2027-08-15", "2027-11-30",
  "2027-12-01", "2027-12-25", "2027-12-26",
]);
/* Names for the holidays above, so a public holiday can be labelled
   on the day — e.g. 1 Dec 2026 is Romanian National Day. */
const RO_PUBLIC_HOLIDAY_NAMES: Record<string, string> = {
  "2026-01-01": "New Year's Day", "2026-01-02": "New Year's Day",
  "2026-01-06": "Epiphany", "2026-01-07": "St John the Baptist",
  "2026-04-13": "Easter Monday", "2026-05-01": "Labour Day",
  "2026-06-01": "Children's Day", "2026-06-08": "Whit Monday",
  "2026-08-15": "Assumption of Mary", "2026-11-30": "St Andrew's Day",
  "2026-12-01": "Romanian National Day",
  "2026-12-25": "Christmas Day", "2026-12-26": "Second Day of Christmas",
  "2027-01-01": "New Year's Day", "2027-01-02": "New Year's Day",
  "2027-01-06": "Epiphany", "2027-01-07": "St John the Baptist",
  "2027-05-01": "Labour Day", "2027-05-03": "Easter Monday",
  "2027-06-01": "Children's Day", "2027-06-21": "Whit Monday",
  "2027-08-15": "Assumption of Mary", "2027-11-30": "St Andrew's Day",
  "2027-12-01": "Romanian National Day",
  "2027-12-25": "Christmas Day", "2027-12-26": "Second Day of Christmas",
};
function publicHolidayName(iso: string): string | null {
  return RO_PUBLIC_HOLIDAY_NAMES[iso] || null;
}

function timeToMinutes(t: string | null | undefined): number | null {
  if (!t) return null;
  const [h, m] = String(t).split(":").map(Number);
  return h * 60 + (m || 0);
}
function minutesToTime(mins: number): string {
  const h = String(Math.floor(mins / 60)).padStart(2, "0");
  const m = String(mins % 60).padStart(2, "0");
  return `${h}:${m}`;
}
/* Does this task fall on the given ISO date? One-off: its due date.
   Daily: every day from its due date onwards. Weekly: the same
   weekday, from its due date onwards. A task with no due date only
   shows on the day it was added / in the untimed list for Today. */
function taskOccursOn(t: EaseTask, iso: string): boolean {
  if (!t.due_date) return true;
  if (iso < t.due_date) return false;
  const rec = t.recurrence || "one-off";
  if (rec === "daily") return true;
  if (rec === "weekly") {
    return new Date(`${iso}T12:00:00`).getDay() === new Date(`${t.due_date}T12:00:00`).getDay();
  }
  return t.due_date === iso;
}
/* One-off tasks use the single done flag. Recurring tasks are done
   per day, tracked in done_dates (an array of ISO dates). */
function isTaskDoneOn(t: EaseTask, iso: string): boolean {
  if ((t.recurrence || "one-off") === "one-off") return !!t.done;
  return Array.isArray(t.done_dates) && t.done_dates.includes(iso);
}
/* Lay out timed items so overlapping ones sit side by side instead
   of hiding behind each other. Returns {item, col, cols, top, height}. */
function layoutTimedItems(items: TimedItem[], startHour: number = TIMELINE_START_HOUR): TimedItem[] {
  const sorted = [...items].sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);
  const columns = []; // end minute of the last item in each column
  const placed = sorted.map((item) => {
    let col = columns.findIndex((end) => end <= item.startMin);
    if (col === -1) { columns.push(item.endMin); col = columns.length - 1; }
    else columns[col] = item.endMin;
    return { ...item, col };
  });
  const cols = Math.max(1, columns.length);
  return placed.map((it) => ({
    ...it,
    cols,
    top: ((it.startMin - startHour * 60) / 60) * HOUR_PX,
    height: Math.max(28, ((it.endMin - it.startMin) / 60) * HOUR_PX - 2),
  }));
}

/* Journal stickers — a small, calm set for a productive day.
   Picked by Nicole, never stuck on automatically: the app may
   suggest one when the day went well, but she chooses / removes
   it herself. Stored per day in journal_entries.stickers. */
const JOURNAL_STICKERS = [
  { id: "star", emoji: "⭐", label: "Star" },
  { id: "flower", emoji: "🌸", label: "Flower" },
  { id: "sun", emoji: "☀️", label: "Sun" },
  { id: "heart", emoji: "💛", label: "Heart" },
  { id: "leaf", emoji: "🍃", label: "Leaf" },
  { id: "medal", emoji: "🏅", label: "Well done" },
];

const REWARDS = [
  "walk Cora",
  "make a cup of tea",
  "stretch for five minutes",
  "step outside for some fresh air",
  "listen to one favourite song",
];

function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function mondayOfWeek(d: Date): Date {
  const copy = new Date(d);
  const dow = (copy.getDay() + 6) % 7; // Monday = 0
  copy.setDate(copy.getDate() - dow);
  copy.setHours(0, 0, 0, 0);
  return copy;
}
function addDays(d: Date, n: number): Date {
  const c = new Date(d);
  c.setDate(c.getDate() + n);
  return c;
}
function isWeekday(d: Date): boolean {
  const g = d.getDay();
  return g >= 1 && g <= 5;
}
function loadLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}
function saveLocal(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage unavailable — in-memory state still works
  }
}

/* Sample / demo data, used only when Supabase is not configured and
   nothing is saved on this device yet. Clearly labelled as samples
   in code, and deletable like any task or event. The story: Nicole
   is in London 27 Nov – 6 Dec 2026, so there are NO Cora walks while
   she is away — the walks start again when she is back in Romania
   on 7 Dec, daily, 15 min in the morning and 30 min in the evening,
   fed right after. The check-in reminder is on Sat 5 Dec at 18:50,
   24 hours before the BA878 flight home on Sun 6 Dec. */
function sampleTasks(): EaseTask[] {
  return [
    { id: "t-sample-morning", title: "Walk Cora (morning)", done: false, due_date: "2026-12-07", area: "Cora", start_time: "08:00", duration_minutes: 15, recurrence: "daily", frequency: "daily", follow_up: "Feed Cora", sort_order: 10, is_sample: true },
    { id: "t-sample-evening", title: "Walk Cora (evening)", done: false, due_date: "2026-12-07", area: "Cora", start_time: "18:30", duration_minutes: 30, recurrence: "daily", frequency: "daily", follow_up: "Feed Cora", sort_order: 20, is_sample: true },
    { id: "t-sample-checkin", title: "Check in for BA878", done: false, due_date: "2026-12-05", area: "Holiday", start_time: "18:50", duration_minutes: 15, recurrence: "one-off", frequency: "one-off", follow_up: null, sort_order: 30, is_sample: true },
    // Sample tasks linked to the Apartment goal (g3), so the goal's
    // next-step dropdown has something to show: one done (past),
    // one current (the next step), one to do (future).
    { id: "t-sample-wardrobes", title: "Clear the old wardrobes", done: true, due_date: "2026-11-20", area: "Chores", start_time: null, duration_minutes: null, recurrence: "one-off", frequency: "one-off", follow_up: null, sort_order: 40, goal_id: "g3", is_sample: true },
    { id: "t-sample-balcony", title: "Turn the balcony into a creative space", done: false, due_date: "2026-12-07", area: "Chores", start_time: null, duration_minutes: null, recurrence: "one-off", frequency: "one-off", follow_up: null, sort_order: 50, goal_id: "g3", is_sample: true },
    { id: "t-sample-balcony-plan", title: "Sketch the balcony layout", done: false, due_date: "2026-12-08", area: "Chores", start_time: null, duration_minutes: null, recurrence: "one-off", frequency: "one-off", follow_up: null, sort_order: 60, goal_id: "g3", is_sample: true },
  ];
}
function sampleEvents(): EaseEvent[] {
  return [
    // London trip: a multi-day, all-day Holiday event, 27 Nov – 6 Dec.
    { id: "e-sample-london", title: "London", day: "2026-11-27", end_day: "2026-12-06", start_time: null, end_time: null, area: "Holiday", is_sample: true },
    // Flight home: BA878, Sun 6 Dec, LHR Terminal 3 → Bucharest (OTP),
    // departing 18:50 London time, arriving 00:05 Mon 7 Dec local time.
    { id: "e-sample-flight", title: "BA878 · London Heathrow → Bucharest", day: "2026-12-06", start_time: "18:50", end_time: null, notes: "Terminal 3. Arrives 00:05 Mon 7 Dec, Bucharest (OTP).", area: "Holiday", is_sample: true },
    // From Nicole's Apple Calendar, 27 Nov – 14 Dec (public holidays
    // are NOT added as events — the public-holiday bar covers them).
    { id: "e-sample-dinner", title: "Dinner kent chris", day: "2026-11-28", start_time: "19:00", end_time: "20:00", area: "Personal events", is_sample: true },
    { id: "e-sample-threesix", title: "Threesix Intermediate (Women's only)", day: "2026-11-30", start_time: "18:30", end_time: "19:20", notes: "32 Shipwright Street, London", area: "Sport", is_sample: true },
    { id: "e-sample-psiho", title: "Psiho", day: "2026-12-14", start_time: "13:00", end_time: "14:00", area: "Health", is_sample: true },
    // Birthdays imported from Nicole's Apple Calendar Birthdays
    // calendar. Only the day and month repeat each year, so the
    // year here (2027) is just a placeholder date. Mamaie's birthday
    // (4 Dec) is deliberately NOT here — Mamaie has died.
    { id: "e-sample-bday-razvan", title: "Razvan Oracle", day: "2027-03-17", start_time: null, area: "Birthdays", is_birthday: true, is_sample: true },
    { id: "e-sample-bday-harry", title: "Harry's 31st Birthday", day: "2027-04-08", start_time: null, area: "Birthdays", is_birthday: true, is_sample: true },
    { id: "e-sample-bday-costin", title: "Costin Ro", day: "2027-05-12", start_time: null, area: "Birthdays", is_birthday: true, is_sample: true },
    { id: "e-sample-bday-rares-oracle", title: "Rares Oracle", day: "2027-05-12", start_time: null, area: "Birthdays", is_birthday: true, is_sample: true },
    { id: "e-sample-bday-irina", title: "Irina", day: "2027-05-16", start_time: null, area: "Birthdays", is_birthday: true, is_sample: true },
    { id: "e-sample-bday-tata", title: "Tata", day: "2027-05-21", start_time: null, area: "Birthdays", is_birthday: true, is_sample: true },
    { id: "e-sample-bday-horatiul", title: "Horatiul", day: "2027-05-24", start_time: null, area: "Birthdays", is_birthday: true, is_sample: true },
    { id: "e-sample-bday-lexi", title: "Lexi", day: "2027-05-26", start_time: null, area: "Birthdays", is_birthday: true, is_sample: true },
    { id: "e-sample-bday-nicole", title: "Nicole Anca's 28th Birthday", day: "2027-06-01", start_time: null, area: "Birthdays", is_birthday: true, is_sample: true },
    { id: "e-sample-bday-natasha", title: "Natasha Mcr", day: "2027-06-14", start_time: null, area: "Birthdays", is_birthday: true, is_sample: true },
    { id: "e-sample-bday-tataru", title: "Tataru", day: "2027-06-17", start_time: null, area: "Birthdays", is_birthday: true, is_sample: true },
    { id: "e-sample-bday-adrian", title: "Adrian G Oracle", day: "2027-07-01", start_time: null, area: "Birthdays", is_birthday: true, is_sample: true },
    { id: "e-sample-bday-iulia", title: "Iulia Margarit", day: "2027-07-04", start_time: null, area: "Birthdays", is_birthday: true, is_sample: true },
    { id: "e-sample-bday-iustina", title: "Iustina Matei Mcr", day: "2027-07-07", start_time: null, area: "Birthdays", is_birthday: true, is_sample: true },
    { id: "e-sample-bday-matei", title: "Matei Manchester", day: "2027-07-30", start_time: null, area: "Birthdays", is_birthday: true, is_sample: true },
    { id: "e-sample-bday-meri", title: "Meri Peri", day: "2027-08-20", start_time: null, area: "Birthdays", is_birthday: true, is_sample: true },
    { id: "e-sample-bday-mama", title: "Mama", day: "2027-08-30", start_time: null, area: "Birthdays", is_birthday: true, is_sample: true },
    { id: "e-sample-bday-ana", title: "Ana", day: "2027-09-10", start_time: null, area: "Birthdays", is_birthday: true, is_sample: true },
    { id: "e-sample-bday-crissy", title: "Crissy", day: "2027-09-26", start_time: null, area: "Birthdays", is_birthday: true, is_sample: true },
    { id: "e-sample-bday-lori", title: "Lori", day: "2027-09-27", start_time: null, area: "Birthdays", is_birthday: true, is_sample: true },
    { id: "e-sample-bday-rares", title: "Rares' 27th Birthday", day: "2027-09-28", start_time: null, area: "Birthdays", is_birthday: true, is_sample: true },
    { id: "e-sample-bday-mihai-anca", title: "Mihai Anca's 37th Birthday", day: "2027-10-13", start_time: null, area: "Birthdays", is_birthday: true, is_sample: true },
    { id: "e-sample-bday-gabriela", title: "Gabriela Bff's 29th Birthday", day: "2027-10-22", start_time: null, area: "Birthdays", is_birthday: true, is_sample: true },
    { id: "e-sample-bday-mihai-vechi", title: "Mihai Vechi's 31st Birthday", day: "2027-10-28", start_time: null, area: "Birthdays", is_birthday: true, is_sample: true },
    { id: "e-sample-bday-dabu", title: "Dabu", day: "2027-10-29", start_time: null, area: "Birthdays", is_birthday: true, is_sample: true },
    { id: "e-sample-bday-sacha", title: "Sacha's 30th Birthday", day: "2027-11-17", start_time: null, area: "Birthdays", is_birthday: true, is_sample: true },
    { id: "e-sample-bday-brind", title: "Brind's 28th Birthday", day: "2027-11-24", start_time: null, area: "Birthdays", is_birthday: true, is_sample: true },
    { id: "e-sample-bday-danutz", title: "Danutz's 29th Birthday", day: "2027-11-25", start_time: null, area: "Birthdays", is_birthday: true, is_sample: true },
  ];
}

const SAMPLE_GOALS: EaseGoal[] = [
  { id: "g1", title: "Creative atelier", description: "Pottery, painting, embroidery, bead bracelets, keychains and tiles — a calm space away from corporate stress.", progress: 10, next_step: "Book one pottery session for myself", area: "Creative", term: "long-term", sort_order: 10 },
  { id: "g2", title: "Psychology degree", description: "A psychology bachelor's (licență) in Bucharest, IFR, at Spiru Haret or Titu Maiorescu — and work with children one day.", progress: 5, next_step: "Compare the IFR timetables for Spiru Haret and Titu Maiorescu", area: "Personal events", term: "long-term", sort_order: 20 },
  { id: "g3", title: "Apartment", description: "My own apartment in Bucharest: reorganising, redecorating, keeping it tidy, and general household chores.", progress: 20, next_step: "Turn the balcony into a creative space", area: "Chores", term: "long-term", sort_order: 30 },
  { id: "g4", title: "Product Owner / Project Manager", description: "Move from engineering into a delivery / product role.", progress: 30, next_step: "Add one GenO Scrum Master story to the CV", area: "Work", term: "long-term", sort_order: 40 },
];

function normaliseGoal(g: EaseGoal): EaseGoal {
  // Every goal belongs to one life-area tile, just like a task.
  // A goal with no (or an unknown) area keeps area null so the UI
  // can flag it as "Needs an area" instead of silently filing it
  // somewhere; it only shows under All.
  return {
    ...g,
    area: AREA_IDS.includes(g.area) ? g.area : null,
    term: g.term === "short-term" ? "short-term" : "long-term",
    // Manual order in the Goals list (10, 20, 30 …). Null sorts last.
    sort_order: Number.isFinite(Number(g.sort_order)) ? Number(g.sort_order) : null,
  };
}
function normaliseTask(t: EaseTask): EaseTask {
  // Every task belongs to one life area — Work, Sport, Creative,
  // Holiday, Personal events, Cora, Birthdays, Chores or Other (Other
  // last — it is the catch-all for tasks that fit nowhere else).
  // A task with no (or an unknown) area keeps area null so the UI can
  // flag it as "Needs an area" instead of silently filing it somewhere.
  // A chore is a task whose area is Chores
  // (is_chore is kept as a marker in the DB for the same thing).
  // Recurrence is one field, not two: `frequency` (chores) and
  // `recurrence` are the same value — one-off / daily / weekly.
  // start_time is the optional time of day (e.g. Cora's walks); a task
  // with no start_time is an untimed to-do, never forced onto the timeline.
  let area = AREA_IDS.includes(t.area) ? t.area : null;
  const isChore = t.is_chore === true || area === "Chores";
  if (isChore && !area) area = "Chores";
  const recurrence = FREQUENCY_IDS.includes(t.recurrence)
    ? t.recurrence
    : FREQUENCY_IDS.includes(t.frequency) ? t.frequency : "one-off";
  return {
    ...t,
    area,
    is_chore: isChore,
    recurrence,
    frequency: recurrence,
    start_time: t.start_time || null,
    // How long the task takes, in minutes — shown on the timeline
    // (e.g. Cora's morning walk is 15 min, the evening walk 30 min).
    duration_minutes: Number.isFinite(Number(t.duration_minutes)) ? Number(t.duration_minutes) : null,
    // "Then …" — the follow-on task right after this one, e.g. "Feed Cora"
    // after a walk. Shown on the timeline and in Today, under the task.
    follow_up: t.follow_up ? String(t.follow_up) : null,
    done_dates: Array.isArray(t.done_dates) ? t.done_dates : [],
    // Manual order on the Tasks list (10, 20, 30 …). Null sorts last.
    sort_order: Number.isFinite(Number(t.sort_order)) ? Number(t.sort_order) : null,
    // The goal this task belongs to, if any — a task linked to a goal
    // shows in that goal's next-step dropdown (past / current / future).
    goal_id: t.goal_id ? String(t.goal_id) : null,
  };
}
/* A free note: a short title + a line or two of text. Not tied to
   a day, and not tied to any tile — Notes have no area. */
function normaliseNote(n: EaseNote): EaseNote {
  // Notes have no area — just a title and some text (used only when
  // merging old titled note cards into the free-writing area).
  return {
    ...n,
    title: n.title ? String(n.title) : "",
    content: n.content ? String(n.content) : "",
  };
}
function normaliseEvent(e: EaseEvent): EaseEvent {
  // A birthday is an event with area "Birthdays" (is_birthday marks the
  // same thing in the DB). Only its month and day recur, every year —
  // the stored year is just the date it was entered with.
  // end_day is the last day of a multi-day event (e.g. a holiday
  // spanning 27 Nov – 6 Dec); a one-day event has no end_day.
  const isBirthday = e.is_birthday === true || e.area === "Birthdays";
  return {
    ...e,
    area: AREA_IDS.includes(e.area) ? e.area : "Personal events",
    is_birthday: isBirthday,
    end_day: e.end_day || null,
    notes: e.notes ? String(e.notes) : null,
  };
}
/* Does this event fall on the given ISO date? Birthdays recur yearly
   by month/day; a multi-day event covers every day from day to
   end_day; a one-day event falls on its day only. */
function eventOccursOn(e: EaseEvent, iso: string): boolean {
  if (e.is_birthday) return isBirthdayOn(e, iso);
  if (e.end_day) return iso >= e.day && iso <= e.end_day;
  return e.day === iso;
}
/* All-day events: no start time (and not a birthday, which gets its
   own 🎂 chip). Shown as a solid bar across the top of the day,
   Outlook all-day-meeting style — e.g. the "London" holiday. */
function isAllDayEvent(e: EaseEvent): boolean {
  return !e.is_birthday && !e.start_time;
}
/* The all-day bars for one day, in display order: the public holiday
   first ("Romanian National Day — public holiday"), then all-day
   events (e.g. "London"). */
function allDayBarsForDay(events: EaseEvent[], iso: string): AllDayBar[] {
  const bars = [];
  const holiday = publicHolidayName(iso);
  if (holiday) {
    bars.push({ key: `holiday-${iso}`, label: `${holiday} — public holiday`, area: null, kind: "public-holiday" });
  }
  events.forEach((e) => {
    if (isAllDayEvent(e) && eventOccursOn(e, iso)) {
      bars.push({ key: `e-${e.id}`, label: e.title, area: e.area, kind: "event" });
    }
  });
  return bars;
}
// Does this birthday fall on the given ISO date, in any year?
function isBirthdayOn(e: EaseEvent, iso: string): boolean {
  if (!e.is_birthday || !e.day) return false;
  return e.day.slice(5) === iso.slice(5);
}
// Next occurrence of a birthday (this year, or next year if it passed).
function nextBirthdayDate(e: EaseEvent): Date | null {
  if (!e.day) return null;
  const [, month, day] = e.day.split("-").map(Number);
  const now = new Date();
  let year = now.getFullYear();
  // 29 Feb birthdays are shown on 28 Feb in non-leap years.
  const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const d = month === 2 && day === 29 && !isLeap(year) ? 28 : day;
  let next = new Date(year, month - 1, d);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (next < today) {
    year += 1;
    const dd = month === 2 && day === 29 && !isLeap(year) ? 28 : day;
    next = new Date(year, month - 1, dd);
  }
  return next;
}

export default function Home() {
  const todayISO = useMemo(() => toISODate(new Date()), []);
  const [selectedDay, setSelectedDay] = useState(todayISO);
  const [weekOffset, setWeekOffset] = useState(0);
  // Week / Month toggle: only one calendar view is shown at a time.
  const [calendarView, setCalendarView] = useState<CalendarView>("today");
  const [monthOffset, setMonthOffset] = useState(0);
  const [activeArea, setActiveArea] = useState("All");
  const [tasks, setTasks] = useState<EaseTask[]>([]);
  const [events, setEvents] = useState<EaseEvent[]>([]);
  const [goals, setGoals] = useState<EaseGoal[]>([]);
  // `notes` is the per-day notes map (day -> text). There is only
  // ONE notes area: the Notes section (40% next to Tasks) IS the
  // per-day note — it shows the selected day's note, and what is
  // written there is saved for that day. The Today tile has no
  // second copy of it. Notes have no area and no title.
  const [notes, setNotes] = useState<Record<string, string>>({});
  // Journal: one entry per day (day -> { id, content, stickers }).
  // A separate, longer-form record from the per-day Notes next to
  // Tasks — Notes stays as it is, Journal is the book at the bottom.
  const [journal, setJournal] = useState<Record<string, JournalEntry>>({});
  const [journalLoaded, setJournalLoaded] = useState(false);
  const [loaded, setLoaded] = useState(false);
  // Auth (Supabase Auth, Google sign-in — Nicole's Gmail, no new
  // password). When Supabase is configured, only a signed-in user
  // sees the planner: unauthenticated visitors get the calm
  // sign-in screen instead of her data (see the return below).
  // authReady is true once the session has been checked, so the
  // page never flashes her data before knowing who is signed in.
  // When Supabase is NOT configured (local preview), there is no
  // sign-in — the app works on this device only, as before.
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [authError, setAuthError] = useState("");
  const [claimNotice, setClaimNotice] = useState("");
  const displayName = user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email || "";
  // Shown at the top when a Supabase write fails, so a save never
  // fails silently — the item stays on this device and Nicole can
  // see it didn't reach the database.
  const [dbError, setDbError] = useState("");
  // Debounced per-day note save: typing updates the map at once,
  // the database write follows 600ms later. Flushed at once when
  // the selected day changes, so switching days never loses text.
  const noteTimerRef = useRef(null);
  const pendingNoteRef = useRef(null);
  // Debounced journal save, same pattern as Notes: typing updates
  // the map at once, the database write follows 600ms later, and
  // switching days flushes any write still waiting.
  const journalTimerRef = useRef(null);
  const pendingJournalRef = useRef(null);
  const [reward, setReward] = useState(null);
  // Fuller edit panel for one task row: time, area, duration,
  // follow-on, due date.
  const [fullEditKey, setFullEditKey] = useState(null);
  const [fullEditDate, setFullEditDate] = useState("");
  const [fullEditTime, setFullEditTime] = useState("");
  const [fullEditDuration, setFullEditDuration] = useState("30");
  const [fullEditArea, setFullEditArea] = useState("");
  const [fullEditFollowUp, setFullEditFollowUp] = useState("");
  const [fullEditGoal, setFullEditGoal] = useState("");
  // Goals: drag-to-reorder.
  const [goalDragId, setGoalDragId] = useState(null);
  const [goalDragOverId, setGoalDragOverId] = useState(null);
  // Which goal is being edited (its area / next-step dropdowns
  // show only then — otherwise a goal is just its area with its
  // colour and its next step as plain text).
  const [editingGoalId, setEditingGoalId] = useState(null);

  // Add section: one place to add things, one step at a time.
  // Tasks and Notes are NOT added here — Tasks has its own "+" row
  // and Notes is its own free area. The section sits at the bottom
  // of the page (after Goals) as a collapsible dropdown, closed by
  // default — tap its header to expand it.
  const [addCollapsed, setAddCollapsed] = useState(true);
  // "Feeling extra productive?" is an optional section for a good
  // day, not a daily nag — it starts collapsed, like Add.
  const [productiveCollapsed, setProductiveCollapsed] = useState(true);
  const [addType, setAddType] = useState(null); // event | birthday | goal | holiday
  const [addStep, setAddStep] = useState(0);
  const [addEventDate, setAddEventDate] = useState(todayISO);
  const [addEventEndDate, setAddEventEndDate] = useState(todayISO);
  const [addError, setAddError] = useState("");
  const [addSaved, setAddSaved] = useState("");
  // Tasks: inline editing, the "+" add row, drag-to-reorder.
  const [editingKey, setEditingKey] = useState(null);
  const [editingText, setEditingText] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [postItInput, setPostItInput] = useState("");
  const [dragKey, setDragKey] = useState(null);
  const [dragOverKey, setDragOverKey] = useState(null);
  // Which task row the hover controls belong to. The controls show
  // while the row is hovered or focused, and hide again as soon as
  // the row loses hover/focus — e.g. clicking somewhere else returns
  // the row to its clean default (circle + text only). React state,
  // not just :hover CSS, so a click elsewhere can clear it even
  // when focus stays inside the row.
  const [hoverRowKey, setHoverRowKey] = useState(null);
  const [focusRowKey, setFocusRowKey] = useState(null);
  const [eventTitle, setEventTitle] = useState("");
  const [eventTime, setEventTime] = useState("");
  const [eventEndTime, setEventEndTime] = useState("");
  const [eventArea, setEventArea] = useState("Personal events");
  const [birthdayName, setBirthdayName] = useState("");
  const [birthdayDate, setBirthdayDate] = useState("");
  const [goalTitle, setGoalTitle] = useState("");
  const [goalNextStep, setGoalNextStep] = useState("");
  // Goal area is required, like a task's — it defaults to the tile
  // open at the time (blank on "All", so the user must pick one).
  const [goalArea, setGoalArea] = useState("");
  const [goalError, setGoalError] = useState("");
  const [goalTerm, setGoalTerm] = useState<GoalTerm>("long-term");

  // Clicking somewhere else (outside any task row) hides the row
  // controls again and drops focus, so the row goes back to its
  // clean default — circle and text only.
  useEffect(() => {
    function onPointerDown(e) {
      if (!e.target.closest || !e.target.closest("[data-task-row]")) {
        setHoverRowKey(null);
        setFocusRowKey(null);
        (document.activeElement as HTMLElement | null)?.blur?.();
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  // Keep the signed-in user in state, live: getSession once, then
  // listen for sign-in / sign-out (including the redirect back from
  // Google, which Supabase reads from the URL for us).
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (alive) { setUser(data?.session?.user ?? null); setAuthReady(true); }
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setAuthReady(true);
    });
    return () => { alive = false; subscription.unsubscribe(); };
  }, []);

  async function handleSignIn() {
    setAuthError("");
    const { error } = await signInWithGoogle();
    if (error) setAuthError(`${error.message || "Google sign-in didn't work."} — check Google is enabled in Supabase Dashboard → Authentication → Providers → Google, and that the site URL is added as a redirect URL (see README).`);
  }
  async function handleSignOut() {
    await signOut();
    // onAuthStateChange clears the user; clear the data at once so
    // nothing of hers flashes on screen after signing out.
    setTasks([]); setEvents([]); setGoals([]); setNotes({});
  }

  // Default the add-goal area to the selected tile (blank on "All").
  useEffect(() => {
    setGoalArea(activeArea === "All" ? "" : activeArea);
    setGoalError("");
  }, [activeArea]);


  /* ---------- load ---------- */
  // Loads only after the session is known, and only for a signed-in
  // user when Supabase is configured. Reads filter to her rows
  // (user_id = her id, or unclaimed rows with no user_id yet — see
  // claimUnclaimed below); if the live DB hasn't run the auth SQL
  // yet and has no user_id column at all, the filtered read fails
  // naming that column and we fall back to the plain read, so the
  // app keeps working and the banner says to run schema.sql.
  async function claimUnclaimed(uid) {
    // Nicole's existing rows were created before auth, so they have
    // no user_id. On first sign-in, claim them for her: set
    // user_id = her id on every row that has none. This runs once
    // per sign-in, before the data loads, so afterwards every row
    // is hers and the tight RLS policies (which only let her update
    // her own rows) let her edit everything. If the column doesn't
    // exist yet (auth SQL not run), this fails naming user_id and
    // we leave the rows alone — the app still works under the old
    // permissive policies, with a banner saying to run schema.sql.
    let claimed = 0;
    let missingColumn = false;
    for (const table of ["tasks", "events", "goals", "notes"]) {
      const { data, error } = await supabase.from(table).update({ user_id: uid }).is("user_id", null).select("id");
      if (error) {
        if (/user_id/.test(error.message || "")) missingColumn = true;
        continue;
      }
      claimed += (data || []).length;
    }
    if (missingColumn) {
      setDbError("Signed in, but your data isn't claimed yet — run supabase/schema.sql in Supabase (it adds the user_id column), then refresh.");
    } else if (claimed > 0) {
      setClaimNotice(`Your existing entries are now yours — ${claimed} row${claimed === 1 ? "" : "s"} claimed to your account.`);
    }
  }
  useEffect(() => {
    if (!authReady) return;
    if (isSupabaseConfigured && !user) { setLoaded(true); return; }
    async function load() {
      if (isSupabaseConfigured) {
        if (user) await claimUnclaimed(user.id);
        async function selectTable(table, orderCol) {
          let q = supabase.from(table).select("*");
          if (user) q = q.or(`user_id.eq.${user.id},user_id.is.null`);
          if (orderCol) q = q.order(orderCol);
          let res = await q;
          if (res.error && user && /user_id/.test(res.error.message || "")) {
            // Live DB without the user_id column yet — plain read.
            setDbError("Signed in, but the database doesn't have the user_id column yet — run supabase/schema.sql in Supabase, then refresh.");
            res = await supabase.from(table).select("*").order(orderCol || "created_at");
          }
          return res;
        }
        const [t, e, g, n] = await Promise.all([
          selectTable("tasks", "created_at"),
          selectTable("events", "start_time"),
          selectTable("goals", "created_at"),
          selectTable("notes", null),
        ]);
        if (t.data) setTasks(t.data.map(normaliseTask));
        if (e.data) setEvents(e.data.map(normaliseEvent));
        if (g.data) setGoals(g.data.map(normaliseGoal));
        if (n.data) {
          // The notes table holds one note per day (day -> content).
          // Old rows from earlier designs — the free-writing area
          // (titled "Notes", no day) and titled note cards — are
          // migrated once into today's note, then removed, so
          // nothing Nicole wrote is lost.
          const map = {};
          const legacy = [];
          n.data.forEach((row) => {
            if (row.day) map[row.day] = row.content || "";
            else if (row.title) legacy.push(normaliseNote(row));
          });
          if (legacy.length > 0) {
            const merged = legacy.map((o) => [o.title, o.content].filter(Boolean).join("\n")).join("\n\n");
            map[todayISO] = [map[todayISO] || "", merged].filter(Boolean).join("\n\n");
            const ids = n.data.filter((row) => !row.day && row.title).map((row) => row.id);
            await supabase.from("notes").delete().in("id", ids);
            const { error: upErr } = await supabase.from("notes").upsert({ day: todayISO, content: map[todayISO], ...(user ? { user_id: user.id } : {}) }, { onConflict: "day" });
            if (upErr) await persistNote(todayISO, map[todayISO]);
          }
          setNotes(map);
        }
      } else {
        setTasks(loadLocal("ease-tasks", sampleTasks()).map(normaliseTask));
        setEvents(loadLocal("ease-events", sampleEvents()).map(normaliseEvent));
        setGoals(loadLocal("ease-goals", SAMPLE_GOALS).map(normaliseGoal));
        setNotes(loadLocal("ease-notes", {}));
        // Old free-writing area and titled note cards (earlier Notes
        // designs) are migrated once into today's note, then removed.
        const oldList = loadLocal("ease-note-list", []).map(normaliseNote);
        const blob = loadLocal("ease-free-notes", "");
        if (oldList.length > 0 || blob) {
          const merged = [blob, ...oldList.map((o) => [o.title, o.content].filter(Boolean).join("\n"))].filter(Boolean).join("\n\n");
          setNotes((prev) => ({ ...prev, [todayISO]: [prev[todayISO] || "", merged].filter(Boolean).join("\n\n") }));
          try { localStorage.removeItem("ease-note-list"); localStorage.removeItem("ease-free-notes"); } catch {}
        }
      }
      setLoaded(true);
    }
    load();
  }, [authReady, user]);

  useEffect(() => { if (loaded && !isSupabaseConfigured) saveLocal("ease-tasks", tasks); }, [tasks, loaded]);
  useEffect(() => { if (loaded && !isSupabaseConfigured) saveLocal("ease-events", events); }, [events, loaded]);
  useEffect(() => { if (loaded && !isSupabaseConfigured) saveLocal("ease-goals", goals); }, [goals, loaded]);
  useEffect(() => { if (loaded && !isSupabaseConfigured) saveLocal("ease-notes", notes); }, [notes, loaded]);
  // Journal entries load separately from the main data load above
  // (which also handles sign-in / claiming rows) — this effect only
  // reads journal_entries, keyed by day, and never touches auth.
  useEffect(() => {
    if (!authReady) return;
    if (isSupabaseConfigured && !user) { setJournal({}); setJournalLoaded(true); return; }
    async function loadJournal() {
      if (isSupabaseConfigured) {
        const { data, error } = await supabase.from("journal_entries").select("*");
        if (!error && data) {
          // Rows with no user_id are pre-auth rows; only keep hers
          // (or unclaimed ones) — the same rule as the other tables.
          const map = {};
          data.forEach((row) => {
            if (!row.day) return;
            if (user && row.user_id && row.user_id !== user.id) return;
            map[row.day] = {
              id: row.id,
              content: row.content || "",
              stickers: Array.isArray(row.stickers) ? row.stickers : [],
            };
          });
          setJournal(map);
        }
        // If the table doesn't exist yet (schema.sql not run), the
        // select fails — leave the journal empty on this device and
        // let the save below say so, instead of banner-spamming here.
      } else {
        setJournal(loadLocal("ease-journal", {}));
      }
      setJournalLoaded(true);
    }
    loadJournal();
  }, [authReady, user]);
  useEffect(() => { if (journalLoaded && !isSupabaseConfigured) saveLocal("ease-journal", journal); }, [journal, journalLoaded]);
  // Switching days flushes any note save still waiting for its
  // debounce, so the old day's text is written before the new
  // day's note shows.
  useEffect(() => () => { flushNoteSave(); flushJournalSave(); }, [selectedDay]);

  /* ---------- derived data ---------- */
  const weekDays = useMemo(() => {
    const monday = mondayOfWeek(addDays(new Date(), weekOffset * 7));
    return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  }, [weekOffset]);
  const weekLabel = useMemo(() => {
    const first = weekDays[0];
    const last = weekDays[6];
    const fmt = (d) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
    return `${fmt(first)} – ${fmt(last)} ${last.getFullYear()}`;
  }, [weekDays]);

  const monthCursor = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  }, [monthOffset]);
  const monthLabel = monthCursor.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const monthCells = useMemo(() => {
    const year = monthCursor.getFullYear();
    const month = monthCursor.getMonth();
    const first = new Date(year, month, 1);
    const leading = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = Array.from({ length: leading }, () => null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
    return cells;
  }, [monthCursor]);

  const selectedDate = useMemo(() => new Date(`${selectedDay}T12:00:00`), [selectedDay]);
  const selectedLabel = selectedDate.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  const isToday = selectedDay === todayISO;
  const isWeekdaySelected = isWeekday(selectedDate);
  // Work line (not a block): a thin sage line on the right of the
  // timeline, 9:00–18:00, no text. Weekdays only, and never on a
  // Romanian public holiday or on a day with a Holiday-area event
  // (Nicole's own holiday / time off). Other events during 9–18
  // still show on the timeline, in front of the line.
  const isPublicHoliday = RO_PUBLIC_HOLIDAYS.has(selectedDay);
  // A Holiday-area event covers every day in its span (a multi-day
  // event has an end_day) — so the Work line is off for the whole
  // London trip, 27 Nov – 6 Dec, not just its first day.
  const hasHolidayEvent = events.some((e) => e.area === "Holiday" && eventOccursOn(e, selectedDay));
  const showWorkLine = isWeekdaySelected && !isPublicHoliday && !hasHolidayEvent
    && (activeArea === "All" || activeArea === "Work");
  const nowMinutes = isToday ? new Date().getHours() * 60 + new Date().getMinutes() : null;

  const inArea = (area) => activeArea === "All" || area === activeArea;
  // Birthdays recur yearly, so a birthday shows on its month/day in any year.
  // Multi-day events (e.g. the London holiday) show on every day in their span.
  const dayEvents = events.filter(
    (e) => inArea(e.area) && eventOccursOn(e, selectedDay)
  );
  // Chores are tasks with area "Chores", so they show up here like any
  // other task when the Chores tab (or All) is selected. Recurring
  // tasks (e.g. walking Cora twice a day) appear on every day they fall.
  const dayTasks = tasks.filter((t) => taskOccursOn(t, selectedDay) && inArea(t.area));
  const timedDayTasks = dayTasks.filter((t) => t.start_time);
  // Timed items for the day timeline: events with a time + timed tasks.
  // Birthdays are all-day — they get a chip above the timeline, not a slot.
  const timedItems = useMemo(() => {
    const items = [];
    dayEvents.forEach((ev) => {
      if (ev.is_birthday || !ev.start_time) return;
      const startMin = timeToMinutes(ev.start_time);
      if (startMin === null) return;
      const endMin = ev.end_time ? timeToMinutes(ev.end_time) : startMin + 60;
      items.push({ key: `e-${ev.id}`, kind: "event", ref: ev, title: ev.title, area: ev.area, startMin, endMin });
    });
    timedDayTasks.forEach((t) => {
      const startMin = timeToMinutes(t.start_time);
      if (startMin === null) return;
      const duration = t.duration_minutes || 30;
      items.push({ key: `t-${t.id}`, kind: "task", ref: t, title: t.title, area: t.area, startMin, endMin: startMin + duration, duration, follow_up: t.follow_up, done: isTaskDoneOn(t, selectedDay), recurrence: t.recurrence });
    });
    return layoutTimedItems(items, DAY_TIMELINE_START_HOUR);
  }, [dayEvents, timedDayTasks, selectedDay]);
  // Timed items for the day timeline, split by the 08:00–22:00 range:
  // items in range sit on the timeline; items before 08:00 or at/after
  // 22:00 show as chips above/below it, never hidden.
  const inRangeTimedItems = timedItems.filter((it) => it.startMin >= DAY_TIMELINE_START_HOUR * 60 && it.startMin < DAY_TIMELINE_END_HOUR * 60);
  const beforeTimedItems = timedItems.filter((it) => it.startMin < DAY_TIMELINE_START_HOUR * 60);
  const afterTimedItems = timedItems.filter((it) => it.startMin >= DAY_TIMELINE_END_HOUR * 60);
  // Timed items for any day (used by the Week grid): events with a time
  // + timed tasks that fall on that day, laid out side by side when
  // they overlap. Birthdays are all-day and are never timed items.
  const timedItemsForDay = (iso) => {
    const items = [];
    events.forEach((ev) => {
      if (!inArea(ev.area) || !eventOccursOn(ev, iso) || ev.is_birthday || !ev.start_time) return;
      const startMin = timeToMinutes(ev.start_time);
      if (startMin === null) return;
      const endMin = ev.end_time ? timeToMinutes(ev.end_time) : startMin + 60;
      items.push({ key: `e-${ev.id}`, kind: "event", ref: ev, title: ev.title, area: ev.area, startMin, endMin });
    });
    tasks.forEach((t) => {
      if (!taskOccursOn(t, iso) || !inArea(t.area) || !t.start_time) return;
      const startMin = timeToMinutes(t.start_time);
      if (startMin === null) return;
      const duration = t.duration_minutes || 30;
      items.push({ key: `t-${t.id}`, kind: "task", ref: t, title: t.title, area: t.area, startMin, endMin: startMin + duration, duration, follow_up: t.follow_up, done: isTaskDoneOn(t, iso), recurrence: t.recurrence });
    });
    return layoutTimedItems(items);
  };
  // Work line for any day (used by the Week grid): weekdays only,
  // never on a Romanian public holiday or a Holiday-area day.
  const showWorkLineForDay = (iso) => {
    const d = new Date(`${iso}T12:00:00`);
    return isWeekday(d) && !RO_PUBLIC_HOLIDAYS.has(iso)
      && !events.some((e) => e.area === "Holiday" && eventOccursOn(e, iso))
      && (activeArea === "All" || activeArea === "Work");
  };
  // Goals, in the order Nicole arranged them (sort_order), then title.
  const filteredGoals = goals
    .filter((g) => inArea(g.area))
    .sort((a, b) => (a.sort_order ?? 9999) - (b.sort_order ?? 9999) || a.title.localeCompare(b.title));
  // Tasks for the selected period, listed under the calendar: the
  // selected day (Today), the week shown (Week, Mon–Sun) or the month
  // shown (Month). Recurring tasks appear on every day they fall;
  // a task with no due date appears once, on the selected day.
  const periodDays = useMemo(() => {
    if (calendarView === "week") return weekDays.map((d) => toISODate(d));
    if (calendarView === "month") {
      const y = monthCursor.getFullYear();
      const m = monthCursor.getMonth();
      const daysInMonth = new Date(y, m + 1, 0).getDate();
      return Array.from({ length: daysInMonth }, (_, i) => toISODate(new Date(y, m, i + 1)));
    }
    return [selectedDay];
  }, [calendarView, weekDays, monthCursor, selectedDay]);
  const periodEntries = useMemo(() => {
    const entries = [];
    tasks
      .filter((t) => inArea(t.area))
      .forEach((t) => {
        periodDays.forEach((iso) => {
          if (!t.due_date && iso !== selectedDay) return;
          if (taskOccursOn(t, iso)) entries.push({ task: t, iso });
        });
      });
    // Day first, then the post-it order (sort_order), then time.
    entries.sort((a, b) =>
      a.iso.localeCompare(b.iso) ||
      (a.task.sort_order ?? 9999) - (b.task.sort_order ?? 9999) ||
      (a.task.start_time || "99").localeCompare(b.task.start_time || "99") ||
      a.task.title.localeCompare(b.task.title)
    );
    return entries;
  }, [tasks, periodDays, selectedDay, activeArea]);
  const firstGoal = filteredGoals[0];
  // Today tile follows the selected period (Today / Week / Month):
  // it shows ONLY the events, birthdays and todos inside that
  // period — never items from outside it. Week and Month group the
  // tile's items by day; days with nothing on them are left out, so
  // the tile stays small. A task with no due date belongs to the
  // selected day only (the same rule periodEntries uses).
  const periodCountLabel = calendarView === "week" ? "this week" : calendarView === "month" ? "this month" : "today";
  const periodDayGroups = useMemo(() => {
    return periodDays.map((iso) => {
      const d = new Date(`${iso}T12:00:00`);
      const label = d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
      const untimedTasks = tasks.filter((t) =>
        inArea(t.area) && !t.start_time && taskOccursOn(t, iso) && (t.due_date || iso === selectedDay));
      const untimedEvents = events.filter((e) =>
        inArea(e.area) && eventOccursOn(e, iso) && !e.is_birthday && !e.start_time);
      const group = {
        iso, label,
        bars: allDayBarsForDay(events, iso),
        // A timed task with no due date belongs to the selected day
        // only — without this it would show on every day of the period.
        timed: timedItemsForDay(iso).filter((it) => it.kind !== "task" || it.ref.due_date || iso === selectedDay),
        untimedTasks, untimedEvents,
      };
      return group;
    }).filter((g) => g.bars.length > 0 || g.timed.length > 0 || g.untimedTasks.length > 0 || g.untimedEvents.length > 0);
  }, [periodDays, tasks, events, activeArea, selectedDay]);
  // Birthdays inside the selected period only — never an empty state,
  // and never a birthday from outside the period.
  const periodBirthdays = useMemo(() => {
    if (activeArea !== "All" && activeArea !== "Birthdays") return [];
    const found = [];
    periodDays.forEach((iso) => {
      events.forEach((e) => {
        if (e.is_birthday && isBirthdayOn(e, iso)) {
          const d = new Date(`${iso}T12:00:00`);
          found.push({ event: e, iso, label: d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "long" }) });
        }
      });
    });
    found.sort((a, b) => a.iso.localeCompare(b.iso));
    return found;
  }, [periodDays, events, activeArea]);

  // Areas present on a given day (for the colour-coded dots).
  // Birthdays count on their month/day in any year, not just the stored year.
  const areasForDay = (iso) => {
    const set = new Set<string>();
    events.forEach((e) => { if (eventOccursOn(e, iso) && e.area) set.add(e.area); });
    tasks.forEach((t) => { if (taskOccursOn(t, iso) && t.area) set.add(t.area); });
    const d = new Date(`${iso}T12:00:00`);
    // The Work dot shows only when work actually happens that day —
    // not on a public holiday or a Holiday-area day (e.g. London).
    if (isWeekday(d) && !RO_PUBLIC_HOLIDAYS.has(iso)
      && !events.some((e) => e.area === "Holiday" && eventOccursOn(e, iso))) set.add("Work");
    return [...set].filter((a) => AREA_IDS.includes(a));
  };
  const hasBirthdayOn = (iso) => events.some((e) => isBirthdayOn(e, iso));

  // Progress + streak (Atomic Habits: small wins, visible progress).
  // The counts follow the selected period — today, this week or this
  // month — the same items the Today tile above shows.
  const doneToday = periodEntries.filter((e) => isTaskDoneOn(e.task, e.iso)).length;
  const totalToday = periodEntries.length;
  const todayPct = totalToday === 0 ? 0 : Math.round((doneToday / totalToday) * 100);
  const streak = useMemo(() => {
    let count = 0;
    for (let i = 0; i < 30; i++) {
      const iso = toISODate(addDays(new Date(), -i));
      const done = tasks.some((t) => taskOccursOn(t, iso) && isTaskDoneOn(t, iso));
      if (done) count += 1;
      else if (i > 0) break;
      else break;
    }
    return count;
  }, [tasks]);
  const RING_C = 2 * Math.PI * 26;

  /* ---------- Supabase helpers ---------- */
  // Insert, with one targeted retry. If the live DB hasn't run a
  // migration yet, the insert fails naming the missing column
  // ("Could not find the 'sort_order' column … in the schema cache"
  // from PostgREST, or `column "x" of relation "y" does not exist`
  // from Postgres) — retry without just that one column, never
  // without the title: the old retry stripped almost every column
  // including the title, so a failed first insert silently produced
  // a row with no title (or nothing at all), the item showed on
  // this device only, and vanished on refresh. If even the retry
  // fails, the error is shown at the top of the page (dbError) and
  // the caller keeps the item on this device instead of dropping it.
  // The live DB was missing 'area' on tasks (and 'area' on events)
  // because it was built from individual SQL lines, never the whole
  // schema.sql — so several columns can be missing at once, and the
  // retry loops, dropping one named column at a time.
  function missingColumn(msg) {
    const m = /Could not find the '([^']+)' column/.exec(msg || "")
      || /column "([^"]+)" of relation/.exec(msg || "");
    return m ? m[1] : null;
  }
  async function insertRow(table, row) {
    // Every new row belongs to the signed-in user. If the live DB
    // hasn't run the auth SQL yet, user_id is the missing column
    // the retry below drops — the row still saves under the old
    // permissive policies, with a banner naming the column.
    let stripped = user ? { ...row, user_id: user.id } : { ...row };
    const dropped = [];
    for (let attempt = 0; attempt < 6; attempt++) {
      const { data, error } = await supabase.from(table).insert(stripped).select().single();
      if (!error) {
        if (dropped.length > 0) setDbError(`Saved to Supabase, but ${dropped.map((c) => `'${c}'`).join(", ")} didn't reach the database (those columns are missing). Run supabase/schema.sql in Supabase, then refresh.`);
        return data;
      }
      const missing = missingColumn(error.message);
      if (!missing || missing === "title" || !(missing in stripped)) break;
      delete stripped[missing];
      dropped.push(missing);
    }
    setDbError(`Couldn't save to Supabase — kept on this device only. Run supabase/schema.sql in Supabase, then refresh.`);
    return null;
  }

  // Update one row. Returns { ok, dropped }: ok is false only when
  // nothing could be saved — then the caller reverts its optimistic
  // change, so the screen never claims a change the database doesn't
  // have. Dropped lists columns that had to be left out because the
  // live DB doesn't have them yet: the rest of the edit DID save, so
  // the caller keeps the new values on screen (row colour, time and
  // day all update at once) and the banner names the missing column,
  // instead of the whole edit silently reverting — which is what
  // used to happen when 'area' was missing: one absent column
  // rejected the entire update, the edit vanished, and the task
  // kept its old colour and its old place on the calendar.
  async function updateRow(table, patch, id) {
    let stripped = { ...patch };
    const dropped = [];
    for (let attempt = 0; attempt < 6; attempt++) {
      const { error } = await supabase.from(table).update(stripped).eq("id", id);
      if (!error) {
        if (dropped.length > 0) setDbError(`Saved to Supabase, but the ${dropped.map((c) => `'${c}'`).join(", ")} change didn't reach the database (those columns are missing). Run supabase/schema.sql in Supabase, then refresh.`);
        return { ok: true, dropped };
      }
      const missing = missingColumn(error.message);
      if (!missing || !(missing in stripped)) break;
      delete stripped[missing];
      dropped.push(missing);
    }
    setDbError(`Couldn't save to Supabase — change kept on this device only. Run supabase/schema.sql in Supabase, then refresh.`);
    return { ok: false, dropped };
  }

  /* ---------- actions ---------- */
  async function toggleTask(task, iso = selectedDay) {
    // Recurring tasks are ticked off per day (morning walk done does not
    // tick off tomorrow's walk); one-off tasks use the single done flag.
    const recurring = (task.recurrence || "one-off") !== "one-off";
    const currentlyDone = isTaskDoneOn(task, iso);
    let next;
    if (recurring) {
      const doneDates = currentlyDone
        ? (task.done_dates || []).filter((d) => d !== iso)
        : [...(task.done_dates || []), iso];
      next = { ...task, done_dates: doneDates };
    } else {
      next = { ...task, done: !task.done };
    }
    setTasks((prev) => prev.map((t) => (t.id === task.id ? next : t)));
    if (isSupabaseConfigured) {
      const res = recurring
        ? await updateRow("tasks", { done_dates: next.done_dates }, task.id)
        : await updateRow("tasks", { done: next.done }, task.id);
      if (!res.ok) setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
    }
    // Atomic Habits: reward the bite-sized win straight away.
    if (!currentlyDone) {
      setReward(REWARDS[Math.floor(Math.random() * REWARDS.length)]);
    }
  }

  async function deleteTask(task) {
    setHoverRowKey(null);
    setFocusRowKey(null);
    setTasks((prev) => prev.filter((t) => t.id !== task.id));
    if (isSupabaseConfigured) {
      const { error } = await supabase.from("tasks").delete().eq("id", task.id);
      if (error) {
        setDbError(`Couldn't delete in Supabase (${error.message || "delete failed"}) — the task is back on this device. Run supabase/schema.sql in Supabase, then refresh.`);
        setTasks((prev) => [...prev, task]);
      }
    }
  }

  // Post-it: edit a task's title right on the row.
  async function saveTaskTitle(task, newTitle) {
    const title = newTitle.trim();
    setEditingKey(null);
    setHoverRowKey(null);
    setFocusRowKey(null);
    if (!title || title === task.title) return;
    const next = { ...task, title };
    setTasks((prev) => prev.map((t) => (t.id === task.id ? next : t)));
    if (isSupabaseConfigured) {
      const res = await updateRow("tasks", { title }, task.id);
      if (!res.ok) setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
    }
  }

  // Fuller edit panel for one task row: due date, time, duration,
  // area and follow-on. Saving updates the task itself (so a
  // recurring task's details change on every day it falls on).
  async function saveFullEdit(task) {
    setHoverRowKey(null);
    setFocusRowKey(null);
    // The area is resolved first, then is_chore follows it — so a
    // Chores task stays a chore even if the area field is left blank
    // (it falls back to the task's current area).
    const area = fullEditArea || task.area;
    const next = {
      ...task,
      due_date: fullEditDate || task.due_date,
      start_time: fullEditTime || null,
      duration_minutes: fullEditTime ? Number(fullEditDuration) : null,
      area,
      is_chore: area === "Chores",
      follow_up: fullEditFollowUp.trim() || null,
      goal_id: fullEditGoal || null,
    };
    setFullEditKey(null);
    setTasks((prev) => prev.map((t) => (t.id === task.id ? normaliseTask(next) : t)));
    if (isSupabaseConfigured) {
      const res = await updateRow("tasks", {
        due_date: next.due_date,
        start_time: next.start_time,
        duration_minutes: next.duration_minutes,
        area: next.area,
        is_chore: next.is_chore,
        follow_up: next.follow_up,
        goal_id: next.goal_id,
      }, task.id);
      if (!res.ok) setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
    }
  }

  // The "+" row adds a task for the selected day — just type
  // some text and press Enter. No area/time form up front: the area
  // defaults to the open tile (or Other, the catch-all, when All is
  // open), so creating from "+" never fails for a missing area. The
  // other details (time, area, etc.) can be added afterwards with
  // the edit control on the row. The row stays open after Enter, so
  // another task can be typed straight away; Escape or × closes it.
  async function addPostItTask(e) {
    e.preventDefault();
    const title = postItInput.trim();
    if (!title) return;
    const area = activeArea === "All" ? "Other" : activeArea;
    const row: EaseTask = {
      title,
      done: false,
      due_date: selectedDay,
      area,
      start_time: null,
      recurrence: "one-off",
      frequency: "one-off",
      duration_minutes: null,
      follow_up: null,
      sort_order: tasks.reduce((m, t) => Math.max(m, t.sort_order ?? 0), 0) + 10,
      ...(area === "Chores" ? { is_chore: true } : {}),
    };
    if (isSupabaseConfigured) {
      const data = await insertRow("tasks", row);
      // If the save fails, keep the task on this device instead of
      // losing it silently — it still shows up in the list.
      setTasks((prev) => [...prev, normaliseTask(data || { ...row, id: `t-${Date.now()}` })]);
    } else {
      setTasks((prev) => [...prev, normaliseTask({ ...row, id: `t-${Date.now()}` })]);
    }
    setPostItInput("");
  }

  // Post-it: reorder within one day's group (drag-and-drop, or the
  // ↑ / ↓ buttons). The new order is saved as sort_order per task.
  async function persistTaskOrder(orderMap) {
    setTasks((prev) => prev.map((t) => (orderMap[t.id] !== undefined ? { ...t, sort_order: orderMap[t.id] } : t)));
    if (isSupabaseConfigured) {
      const results = await Promise.all(
        Object.entries(orderMap).map(([id, sort_order]) =>
          supabase.from("tasks").update({ sort_order }).eq("id", id)
        )
      );
      if (results.some((r) => r.error)) setDbError("Couldn't save the new task order to Supabase — it will be back to the old order on refresh. Run supabase/schema.sql in Supabase, then refresh.");
    }
  }
  function moveTaskInDay(iso, fromKey, toKey) {
    const dayKeys = periodEntries.filter((e) => e.iso === iso).map((e) => `${e.task.id}-${e.iso}`);
    const from = dayKeys.indexOf(fromKey);
    const to = toKey === null ? dayKeys.length - 1 : dayKeys.indexOf(toKey);
    if (from < 0 || to < 0 || from === to) return;
    const next = [...dayKeys];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    // Keys are `${task.id}-${iso}`; task ids are uuids, so strip the
    // trailing -YYYY-MM-DD (11 chars) to get the task id back.
    const map = {};
    next.forEach((key, i) => { map[key.slice(0, -11)] = (i + 1) * 10; });
    persistTaskOrder(map);
  }

  // Move a task from one day to another (Week view): change its due
  // date, so it immediately appears under the new day. Saved to
  // Supabase with the same updateRow pattern as other edits — if
  // the save fails, the task goes back to its old day on screen and
  // the banner at the top says so, instead of the move silently
  // vanishing on refresh. One-off tasks only: a recurring task
  // (daily / weekly) falls on every day it repeats on, so there is
  // no single day to move it from — change its date in Edit to move
  // the whole series.
  async function moveTaskToDay(task, fromIso, toIso) {
    if (!toIso || toIso === fromIso) return;
    if ((task.recurrence || "one-off") !== "one-off") return;
    const next = { ...task, due_date: toIso };
    setHoverRowKey(null);
    setFocusRowKey(null);
    setDragKey(null);
    setDragOverKey(null);
    setTasks((prev) => prev.map((t) => (t.id === task.id ? next : t)));
    if (isSupabaseConfigured) {
      const res = await updateRow("tasks", { due_date: toIso }, task.id);
      if (!res.ok) setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
    }
  }

  // Add an event, from the Add section: title, day, optional time
  // and end time, area. Returns true when it saved.
  async function addEvent() {
    const title = eventTitle.trim();
    if (!title) return false;
    const row = {
      title,
      day: addEventDate || selectedDay,
      start_time: eventTime || null,
      end_time: eventEndTime || null,
      area: eventArea,
      // An event filed under Birthdays is a birthday, so it recurs yearly.
      ...(eventArea === "Birthdays" ? { is_birthday: true } : {}),
    };
    if (isSupabaseConfigured) {
      const data = await insertRow("events", row);
      // If the save failed, the item still shows on this device
      // (insertRow already put the error at the top of the page).
      setEvents((prev) => [...prev, normaliseEvent(data || { ...row, id: `e-${Date.now()}` })]);
    } else {
      setEvents((prev) => [...prev, { ...row, id: `e-${Date.now()}` }]);
    }
    setEventTitle("");
    setEventTime("");
    setEventEndTime("");
    return true;
  }

  // Add a holiday: a multi-day, all-day event (e.g. London, 27 Nov –
  // 6 Dec). No time, area Holiday, so it shows as an all-day bar on
  // every day in its span and the Work line is off for the whole trip.
  async function addHoliday() {
    const title = eventTitle.trim();
    if (!title || !addEventDate || !addEventEndDate) return false;
    const row = { title, day: addEventDate, end_day: addEventEndDate, start_time: null, end_time: null, area: "Holiday" };
    if (isSupabaseConfigured) {
      const data = await insertRow("events", row);
      setEvents((prev) => [...prev, normaliseEvent(data || { ...row, id: `e-${Date.now()}` })]);
    } else {
      setEvents((prev) => [...prev, { ...row, id: `e-${Date.now()}` }]);
    }
    setEventTitle("");
    return true;
  }

  // Add a loved one's birthday: name + date. Only the day and month
  // recur, every year — the year entered is just the date it was added
  // with, so any year works (use the birth year if you know it).
  async function addBirthday() {
    const name = birthdayName.trim();
    if (!name || !birthdayDate) return false;
    const row = { title: name, day: birthdayDate, start_time: null, area: "Birthdays", is_birthday: true };
    if (isSupabaseConfigured) {
      const data = await insertRow("events", row);
      setEvents((prev) => [...prev, normaliseEvent(data || { ...row, id: `e-${Date.now()}` })]);
    } else {
      setEvents((prev) => [...prev, { ...row, id: `e-${Date.now()}` }]);
    }
    setBirthdayName("");
    setBirthdayDate("");
    return true;
  }

  async function deleteEvent(event) {
    setEvents((prev) => prev.filter((x) => x.id !== event.id));
    if (isSupabaseConfigured) {
      const { error } = await supabase.from("events").delete().eq("id", event.id);
      if (error) {
        setDbError(`Couldn't delete in Supabase (${error.message || "delete failed"}) — the event is back on this device. Run supabase/schema.sql in Supabase, then refresh.`);
        setEvents((prev) => [...prev, event]);
      }
    }
  }

  async function addGoal() {
    const title = goalTitle.trim();
    if (!title) {
      setGoalError("Write the goal name first.");
      return false;
    }
    if (!goalArea) {
      setGoalError("Choose an area.");
      return false;
    }
    setGoalError("");
    const row = { title, description: "", progress: 0, next_step: goalNextStep.trim() || null, area: goalArea, term: goalTerm, sort_order: goals.reduce((m, g) => Math.max(m, g.sort_order ?? 0), 0) + 10 };
    if (isSupabaseConfigured) {
      const data = await insertRow("goals", row);
      setGoals((prev) => [...prev, normaliseGoal(data || { ...row, id: `g-${Date.now()}` })]);
    } else {
      setGoals((prev) => [...prev, { ...row, id: `g-${Date.now()}` }]);
    }
    setGoalTitle("");
    setGoalNextStep("");
    return true;
  }


  /* ---------- Add section: one place to add things ------------ */
  // One tile, one step at a time: first pick what you're adding
  // (Event, Birthday, Goal, Holiday), then one question per step,
  // then Save. Tasks and Notes stay out of it — Tasks has its own
  // "+" row and Notes is its own free area.
  const ADD_TYPES = [
    { id: "event", label: "Event", hint: "One thing at a time" },
    { id: "birthday", label: "Birthday", hint: "Comes back every year" },
    { id: "goal", label: "Goal", hint: "Long-term or short-term" },
    { id: "holiday", label: "Holiday", hint: "Days off, over days" },
  ];
  const ADD_STEPS = {
    event: [
      { key: "title", label: "What is it?" },
      { key: "date", label: "Which day?" },
      { key: "time", label: "What time?" },
      { key: "area", label: "Which tile?" },
    ],
    birthday: [
      { key: "name", label: "Whose birthday?" },
      { key: "date", label: "When?" },
    ],
    goal: [
      { key: "title", label: "What is the goal?" },
      { key: "next", label: "First small step?" },
      { key: "area", label: "Which tile?" },
      { key: "term", label: "Long-term or short-term?" },
    ],
    holiday: [
      { key: "title", label: "Where are you off to?" },
      { key: "start", label: "First day off?" },
      { key: "end", label: "Last day off?" },
    ],
  };
  function startAdd(type) {
    setAddType(type);
    setAddStep(0);
    setAddError("");
    setAddSaved("");
    setEventTitle("");
    setEventTime("");
    setEventEndTime("");
    setEventArea(activeArea !== "All" && activeArea !== "Birthdays" ? activeArea : "Personal events");
    setAddEventDate(selectedDay);
    setAddEventEndDate(selectedDay);
    setBirthdayName("");
    setBirthdayDate("");
    setGoalTitle("");
    setGoalNextStep("");
    setGoalArea(activeArea === "All" ? "" : activeArea);
    setGoalError("");
    setGoalTerm("long-term");
  }
  function resetAdd() {
    setAddType(null);
    setAddStep(0);
    setAddError("");
  }
  function addStepValid() {
    const step = ADD_STEPS[addType][addStep];
    if (!step) return true;
    if (step.key === "title") return eventTitle.trim().length > 0 || goalTitle.trim().length > 0;
    if (step.key === "name") return birthdayName.trim().length > 0;
    if (step.key === "date") return birthdayDate.length > 0;
    if (step.key === "start" || step.key === "end") return addEventDate.length > 0 && addEventEndDate.length > 0;
    if (step.key === "area") return addType === "goal" ? goalArea.length > 0 : eventArea.length > 0;
    return true; // time, next step and term are optional / always set
  }
  function addStepError() {
    const step = ADD_STEPS[addType][addStep];
    if (!step) return "";
    if (step.key === "title" || step.key === "name") return "Write it first.";
    if (step.key === "date") return "Pick a date.";
    if (step.key === "start" || step.key === "end") return "Pick both days.";
    if (step.key === "area") return "Choose a tile.";
    return "";
  }
  async function saveAdd() {
    let ok = false;
    let label = "";
    if (addType === "event") { ok = await addEvent(); label = "Event"; }
    else if (addType === "birthday") { ok = await addBirthday(); label = "Birthday"; }
    else if (addType === "goal") { ok = await addGoal(); label = "Goal"; }
    else if (addType === "holiday") { ok = await addHoliday(); label = "Holiday"; }
    if (!ok) { setAddError("Couldn't save that — try again."); return; }
    setAddSaved(`${label} added.`);
    resetAdd();
  }
  function handleAddSubmit(e) {
    e.preventDefault();
    if (!addStepValid()) { setAddError(addStepError()); return; }
    // Holiday: the last day can't be before the first.
    if (addType === "holiday" && addEventEndDate < addEventDate) { setAddError("The last day can't be before the first day."); return; }
    setAddError("");
    const steps = ADD_STEPS[addType];
    if (addStep < steps.length - 1) setAddStep((n) => n + 1);
    else saveAdd();
  }

  async function setGoalProgress(goal, progress) {
    const next = { ...goal, progress };
    setGoals((prev) => prev.map((g) => (g.id === goal.id ? next : g)));
    if (isSupabaseConfigured) {
      const res = await updateRow("goals", { progress }, goal.id);
      if (!res.ok) setGoals((prev) => prev.map((g) => (g.id === goal.id ? goal : g)));
    }
  }

  // Change a goal's tile: updates its colour and which tile filter
  // it appears under.
  async function saveGoalArea(goal, area) {
    if (!AREA_IDS.includes(area)) return;
    const next = { ...goal, area };
    setGoals((prev) => prev.map((g) => (g.id === goal.id ? next : g)));
    if (isSupabaseConfigured) {
      const res = await updateRow("goals", { area }, goal.id);
      if (!res.ok) setGoals((prev) => prev.map((g) => (g.id === goal.id ? goal : g)));
    }
  }

  // Pick a different task as the goal's current next step.
  async function saveGoalNextStep(goal, nextStep) {
    const next = { ...goal, next_step: nextStep || null };
    setGoals((prev) => prev.map((g) => (g.id === goal.id ? next : g)));
    if (isSupabaseConfigured) {
      const res = await updateRow("goals", { next_step: next.next_step }, goal.id);
      if (!res.ok) setGoals((prev) => prev.map((g) => (g.id === goal.id ? goal : g)));
    }
  }

  // Link a task to a goal, so it shows in the goal's next-step
  // dropdown (past / current / future). goalId null unlinks it.
  async function linkTaskToGoal(task, goalId) {
    const next = { ...task, goal_id: goalId || null };
    setTasks((prev) => prev.map((t) => (t.id === task.id ? next : t)));
    if (isSupabaseConfigured) {
      const res = await updateRow("tasks", { goal_id: next.goal_id }, task.id);
      if (!res.ok) setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
    }
  }

  async function deleteGoal(goal) {
    setEditingGoalId((id) => (id === goal.id ? null : id));
    setGoals((prev) => prev.filter((g) => g.id !== goal.id));
    if (isSupabaseConfigured) {
      const { error } = await supabase.from("goals").delete().eq("id", goal.id);
      if (error) {
        setDbError(`Couldn't delete in Supabase (${error.message || "delete failed"}) — the goal is back on this device. Run supabase/schema.sql in Supabase, then refresh.`);
        setGoals((prev) => [...prev, goal]);
      }
    }
  }

  // Reorder goals within one term (long-term / short-term), by drag
  // and drop or the ↑ / ↓ buttons. The order is saved as sort_order.
  async function persistGoalOrder(orderMap) {
    setGoals((prev) => prev.map((g) => (orderMap[g.id] !== undefined ? { ...g, sort_order: orderMap[g.id] } : g)));
    if (isSupabaseConfigured) {
      const results = await Promise.all(
        Object.entries(orderMap).map(([id, sort_order]) =>
          supabase.from("goals").update({ sort_order }).eq("id", id)
        )
      );
      if (results.some((r) => r.error)) setDbError("Couldn't save the new goal order to Supabase — it will be back to the old order on refresh. Run supabase/schema.sql in Supabase, then refresh.");
    }
  }
  function moveGoal(term, fromId, toId) {
    const list = filteredGoals.filter((g) => g.term === term).map((g) => g.id);
    const from = list.indexOf(fromId);
    const to = toId === null ? list.length - 1 : list.indexOf(toId);
    if (from < 0 || to < 0 || from === to) return;
    const next = [...list];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    const map = {};
    next.forEach((id, i) => { map[id] = (i + 1) * 10; });
    persistGoalOrder(map);
  }

  /* ---------- Notes: one per-day area, saved as you type ------ */
  // The Notes section IS the selected day's note: typing updates
  // the map at once, the database write follows 600ms later, and
  // switching days flushes any write still waiting, so no text is
  // lost. The Today tile has no second copy of this note.
  function flushNoteSave() {
    if (noteTimerRef.current) { clearTimeout(noteTimerRef.current); noteTimerRef.current = null; }
    const pending = pendingNoteRef.current;
    pendingNoteRef.current = null;
    if (pending) persistNote(pending.day, pending.content);
  }
  async function persistNote(day, content) {
    if (!isSupabaseConfigured) return;
    const noteRow = user ? { day, content, user_id: user.id } : { day, content };
    let { error } = await supabase.from("notes").upsert(noteRow as any, { onConflict: "day" });
    // Live DB without the user_id column yet: retry without it, and
    // remember to leave it out of the select-then-insert fallback too.
    let noUserId = false;
    if (error && user && /user_id/.test(error.message || "")) {
      noUserId = true;
      ({ error } = await supabase.from("notes").upsert({ day, content }, { onConflict: "day" }));
    }
    if (!error) return;
    // Live databases created with the v1 schema have no unique(day)
    // constraint, so upsert … onConflict fails ("no unique or
    // exclusion constraint matching the ON CONFLICT specification").
    // Fall back to select-then-update/insert — and schema.sql now
    // adds the unique index, so this is only for old databases.
    const found = await supabase.from("notes").select("id").eq("day", day).maybeSingle();
    if (found.data) {
      const r = await supabase.from("notes").update({ content }).eq("id", found.data.id);
      if (r.error) setDbError(`Couldn't save the note to Supabase (${r.error.message || "save failed"}) — kept on this device only. Run supabase/schema.sql in Supabase, then refresh.`);
    } else {
      const r = await supabase.from("notes").insert((noUserId ? { day, content } : noteRow) as any);
      if (r.error) setDbError(`Couldn't save the note to Supabase (${r.error.message || "save failed"}) — kept on this device only. Run supabase/schema.sql in Supabase, then refresh.`);
    }
  }
  function saveNote(content) {
    setNotes((prev) => ({ ...prev, [selectedDay]: content }));
    if (!isSupabaseConfigured) return;
    pendingNoteRef.current = { day: selectedDay, content };
    if (noteTimerRef.current) clearTimeout(noteTimerRef.current);
    noteTimerRef.current = setTimeout(() => {
      noteTimerRef.current = null;
      const pending = pendingNoteRef.current;
      pendingNoteRef.current = null;
      if (pending) persistNote(pending.day, pending.content);
    }, 600);
  }

  /* ---------- Journal: one entry per day, saved as you type -- */
  // Same pattern as Notes: typing updates the map at once, the
  // database write follows 600ms later, and switching days flushes
  // any write still waiting — a journal entry is never silently
  // lost. If the entry already has an id it is updated, otherwise
  // it is inserted (insertRow retries without a missing column and
  // shows the banner if the save can't reach Supabase at all).
  function flushJournalSave() {
    if (journalTimerRef.current) { clearTimeout(journalTimerRef.current); journalTimerRef.current = null; }
    const pending = pendingJournalRef.current;
    pendingJournalRef.current = null;
    if (pending) persistJournal(pending.day, pending.content, pending.stickers);
  }
  async function persistJournal(day, content, stickers) {
    if (!isSupabaseConfigured) return;
    const entry = journal[day];
    if (entry && entry.id) {
      // Stamp the owner too, so a row created before sign-in (no
      // user_id yet) is claimed for her on first save, like the
      // other tables — updateRow drops user_id if the column is
      // missing, so this still works on an old database.
      const res = await updateRow("journal_entries", { content, stickers, ...(user ? { user_id: user.id } : {}) }, entry.id);
      if (!res.ok) setDbError("Couldn't save the journal entry to Supabase — kept on this device only. Run supabase/schema.sql in Supabase, then refresh.");
      return;
    }
    const data = await insertRow("journal_entries", { day, content, stickers });
    if (data && data.id) {
      setJournal((prev) => ({ ...prev, [day]: { ...(prev[day] || { content, stickers: [] }), id: data.id } }));
    }
  }
  function saveJournal(content, stickers) {
    setJournal((prev) => ({ ...prev, [selectedDay]: { ...(prev[selectedDay] || {}), content, stickers } as JournalEntry }));
    if (!isSupabaseConfigured) return;
    pendingJournalRef.current = { day: selectedDay, content, stickers };
    if (journalTimerRef.current) clearTimeout(journalTimerRef.current);
    journalTimerRef.current = setTimeout(() => {
      journalTimerRef.current = null;
      const pending = pendingJournalRef.current;
      pendingJournalRef.current = null;
      if (pending) persistJournal(pending.day, pending.content, pending.stickers);
    }, 600);
  }
  // Stickers are Nicole's choice, never automatic: tapping one
  // adds it to the day, tapping it again takes it off. Each sticker
  // can only be on a day once.
  function toggleJournalSticker(stickerId) {
    const entry = journal[selectedDay] || { content: "", stickers: [] };
    const has = (entry.stickers || []).includes(stickerId);
    const stickers = has
      ? entry.stickers.filter((x) => x !== stickerId)
      : [...(entry.stickers || []), stickerId];
    saveJournal(entry.content || "", stickers);
  }

  // Notes — titled only "Notes". One big free area to write
  // random thoughts in, saved as you type. Same size and place as
  // before (40% next to Tasks), just no titled cards, no add/edit/
  // delete per note.
  // Add — one big section, one tile, one step at a time. First pick
  // what you're adding, then one question per step, then save.
  // Tasks and Notes are NOT here: Tasks has its own "+" row and
  // Notes is its own free area.
  /* ---------- Feeling extra productive? ---------- */
  // A calm, optional section for a good day, when Nicole feels like
  // putting her life together — not a daily nag, so it starts
  // collapsed. Its suggestions are computed from her actual data,
  // using ALL goals / tasks / events (not the tile filter — this is
  // about her whole life), and only the ones that apply show up:
  //  1. life areas with no long-term goal yet,
  //  2. long-term goals to review — lowest progress first. There is
  //     no "last updated" timestamp on goals, so progress + age is
  //     the honest proxy for "hasn't moved in a while" (never an
  //     invented date), and the review hint is two months after the
  //     goal was created,
  //  3. areas with nothing in them lately — no task or event in the
  //     last 30 days, and nothing coming up in the next 7 — gently
  //     flagged, no guilt. Work is left out (it happens every
  //     weekday anyway), Birthdays too (they only come once a year),
  //     and Holiday (trips are occasional, not weekly).
  // If nothing applies, one calm line says so.
  function renderProductive() {
    const longTermAreas = new Set(goals.filter((g) => g.term === "long-term" && g.area).map((g) => g.area));
    const areasWithoutLongTerm = AREAS.filter((a) => !longTermAreas.has(a.id));
    const reviewGoals = goals
      .filter((g) => g.term === "long-term")
      .sort((a, b) => (a.progress ?? 0) - (b.progress ?? 0)
        || String(a.created_at || "").localeCompare(String(b.created_at || ""))
        || a.title.localeCompare(b.title))
      .slice(0, 3);
    const neglectedAreas = AREAS
      .filter((a) => !["Work", "Birthdays", "Holiday"].includes(a.id))
      .filter((a) => {
        for (let i = -7; i <= 30; i++) {
          const iso = toISODate(addDays(new Date(), -i));
          // Undated tasks don't count: taskOccursOn says they fall
          // on every day, so they would make every area "active".
          if (tasks.some((t) => t.area === a.id && t.due_date && taskOccursOn(t, iso))) return false;
          if (events.some((e) => e.area === a.id && eventOccursOn(e, iso))) return false;
        }
        return true;
      });
    const reviewHint = (g) => {
      if (!g.created_at) return "Review in a couple of months";
      const created = new Date(g.created_at);
      if (Number.isNaN(created.getTime())) return "Review in a couple of months";
      const due = new Date(created.getFullYear(), created.getMonth() + 2, created.getDate());
      const label = due.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
      return due < new Date() ? `Due a review (since ${label})` : `Review by ${label}`;
    };
    const scrollTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    // One-tap actions: each suggestion jumps to the right place,
    // with the Add flow already set up for that area and term.
    const addLongTermGoalFor = (areaId) => {
      setAddCollapsed(false);
      startAdd("goal");
      setGoalArea(areaId);
      setGoalTerm("long-term");
      scrollTo("add-heading");
    };
    const reviewGoal = (g) => {
      // The goal has to be visible: clear the tile filter first.
      setActiveArea("All");
      setEditingGoalId(g.id);
      scrollTo("goals-heading");
    };
    const addSomethingFor = (areaId) => {
      setAddCollapsed(false);
      startAdd("event");
      setEventArea(areaId);
      scrollTo("add-heading");
    };
    const nothingApplies = areasWithoutLongTerm.length === 0 && reviewGoals.length === 0 && neglectedAreas.length === 0;
    const suggestionRow = (key, dotColor, title, hint, buttonLabel, buttonAria, onClick) => (
      <li key={key} className="flex min-h-[44px] flex-wrap items-center gap-2 border-b border-cream-300 py-2 last:border-0">
        <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: dotColor }} aria-hidden="true" />
        <span className="min-w-0 flex-1 text-ink">
          <span className="font-medium">{title}</span>
          {hint && <span className="block text-sm text-mutedink">{hint}</span>}
        </span>
        <button type="button" onClick={onClick} aria-label={buttonAria} className="min-h-[44px] shrink-0 rounded-full border border-cream-300 bg-white px-4 text-sm font-medium text-ink hover:bg-cream-200">{buttonLabel}</button>
      </li>
    );
    return (
      <section key="productive" aria-labelledby="productive-heading" className="mt-7">
        <h2 id="productive-heading" className="text-lg font-semibold text-ink">
          <button
            type="button"
            onClick={() => setProductiveCollapsed((c) => !c)}
            aria-expanded={!productiveCollapsed}
            aria-controls="productive-panel"
            className="flex min-h-[44px] w-full items-center justify-between rounded-xl text-left"
          >
            <span>Feeling extra productive?</span>
            <span aria-hidden="true" className="text-mutedink">{productiveCollapsed ? "＋" : "－"}</span>
          </button>
        </h2>
        {!productiveCollapsed && (
        <div id="productive-panel" className="mt-3 rounded-card border border-cream-300 bg-white p-4 shadow-sm sm:p-5">
          <p className="text-sm text-mutedink">For a good day, when you feel like putting your life together. Only the bits that need a look show up here.</p>
          {nothingApplies ? (
            <p className="mt-3 text-sm text-ink">Everything&apos;s covered — enjoy the good day.</p>
          ) : (
            <>
              {areasWithoutLongTerm.length > 0 && (
                <div className="mt-4">
                  <h3 className="text-base font-semibold text-ink">Add a long-term goal</h3>
                  <ul className="mt-1 list-none p-0">
                    {areasWithoutLongTerm.map((a) => suggestionRow(
                      `goal-${a.id}`, areaColor(a.id), a.id, "No long-term goal yet",
                      "Add one", `Add a long-term goal for ${a.id}`, () => addLongTermGoalFor(a.id)
                    ))}
                  </ul>
                </div>
              )}
              {reviewGoals.length > 0 && (
                <div className="mt-4">
                  <h3 className="text-base font-semibold text-ink">Review a goal</h3>
                  <ul className="mt-1 list-none p-0">
                    {reviewGoals.map((g) => suggestionRow(
                      `review-${g.id}`, areaColor(g.area), g.title, `${g.progress ?? 0}% · ${reviewHint(g)}${g.next_step ? ` · Next step: ${g.next_step}` : ""}`,
                      "Review", `Review ${g.title}`, () => reviewGoal(g)
                    ))}
                  </ul>
                </div>
              )}
              {neglectedAreas.length > 0 && (
                <div className="mt-4">
                  <h3 className="text-base font-semibold text-ink">An area you haven&apos;t touched lately</h3>
                  <ul className="mt-1 list-none p-0">
                    {neglectedAreas.map((a) => suggestionRow(
                      `neglected-${a.id}`, areaColor(a.id), a.id, "Nothing here in the last month — one small thing counts",
                      "Add something", `Add something small in ${a.id}`, () => addSomethingFor(a.id)
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>
        )}
      </section>
    );
  }

  /* ---------- Journal: an open book at the bottom ------------- */
  // The last section on the page, after Add. It looks like an open
  // book: two pages side by side on desktop (left — what she did
  // that day; right — her notes / thoughts), stacked on a phone,
  // warm paper, ruled lines, a spine down the middle. It follows
  // the selected day, like Notes — ‹ › turn the page to another
  // day. The left page is a gentle, read-only record of the day:
  // the tasks she ticked off and the events that happened, pulled
  // from her actual data (all areas, not the tile filter — this is
  // the record of the whole day). The right page is hers to write
  // in, saved per day as she types. Stickers are for a productive
  // day: a small row to pick from, shown on the page, saved with
  // the entry, removable by tapping again. If most of the day's
  // tasks are done, the book suggests a sticker — it never sticks
  // one on by itself.
  function renderJournal() {
    const entry = journal[selectedDay] || { content: "", stickers: [] };
    const stickers = entry.stickers || [];
    // What she did that day — all areas, not the tile filter.
    const journalTasks = tasks.filter((t) => taskOccursOn(t, selectedDay));
    const doneTasks = journalTasks.filter((t) => isTaskDoneOn(t, selectedDay));
    const journalEvents = events.filter((e) => eventOccursOn(e, selectedDay) && !e.is_birthday);
    const journalBirthdays = events.filter((e) => isBirthdayOn(e, selectedDay));
    const totalTasks = journalTasks.length;
    const productiveDay = totalTasks >= 3 && doneTasks.length / totalTasks >= 0.8;
    const turnDay = (n) => setSelectedDay(toISODate(addDays(selectedDate, n)));
    return (
      <section key="journal" aria-labelledby="journal-heading" className="mt-7">
        <h2 id="journal-heading" className="text-lg font-semibold text-ink">Journal</h2>
        <div className="mt-3 flex items-center justify-between gap-2">
          <button type="button" onClick={() => turnDay(-1)} aria-label="Previous day in the journal" className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-cream-300 bg-white text-xl text-ink hover:bg-cream-200">‹</button>
          <p className="text-sm font-medium text-mutedink">{selectedLabel}</p>
          <button type="button" onClick={() => turnDay(1)} aria-label="Next day in the journal" className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-cream-300 bg-white text-xl text-ink hover:bg-cream-200">›</button>
        </div>
        <div className="journal-book mt-3">
          {/* Left page — what she did that day (read-only). */}
          <div className="journal-page journal-page-left">
            <h3 className="text-base font-semibold text-ink">What I did</h3>
            {doneTasks.length === 0 && journalEvents.length === 0 && journalBirthdays.length === 0 ? (
              <p className="mt-3 text-sm text-mutedink">Nothing ticked off yet — the day isn&apos;t over.</p>
            ) : (
              <ul className="mt-3 list-none space-y-1 p-0">
                {doneTasks.map((t) => (
                  <li key={`done-${t.id}`} className="flex items-start gap-2 text-sm text-ink">
                    <span className="shrink-0" style={{ color: t.area ? areaColor(t.area) : "#6f675c" }} aria-hidden="true">✓</span>
                    <span>{t.title}{t.start_time ? <span className="text-mutedink"> · {t.start_time.slice(0, 5)}</span> : null}</span>
                  </li>
                ))}
                {journalEvents.map((e) => (
                  <li key={`ev-${e.id}`} className="flex items-start gap-2 text-sm text-ink">
                    <span className="shrink-0" style={{ color: areaColor(e.area) }} aria-hidden="true">●</span>
                    <span>{e.title}{e.start_time ? <span className="text-mutedink"> · {e.start_time.slice(0, 5)}</span> : null}</span>
                  </li>
                ))}
                {journalBirthdays.map((e) => (
                  <li key={`bd-${e.id}`} className="flex items-start gap-2 text-sm text-ink">
                    <span className="shrink-0" aria-hidden="true">🎂</span>
                    <span>{e.title}&apos;s birthday</span>
                  </li>
                ))}
              </ul>
            )}
            {productiveDay && stickers.length === 0 && (
              <p className="mt-4 rounded-2xl bg-cream-100 p-3 text-sm text-ink">
                Looks like a productive day — fancy a sticker?
                <button type="button" onClick={() => toggleJournalSticker("star")} className="ml-2 min-h-[44px] rounded-full border border-cream-300 bg-white px-3 font-medium text-ink hover:bg-cream-200">Add a ⭐</button>
              </p>
            )}
          </div>
          {/* Right page — her notes / thoughts for the day. */}
          <div className="journal-page journal-page-right">
            <h3 className="text-base font-semibold text-ink">Thoughts</h3>
            <label htmlFor="journal-entry" className="sr-only">Journal for {selectedLabel}</label>
            <textarea
              id="journal-entry"
              value={entry.content || ""}
              onChange={(e) => saveJournal(e.target.value, stickers)}
              placeholder="What stood out today? How did it feel? …"
              className="journal-lines mt-3 min-h-[240px] w-full rounded-xl border border-transparent bg-transparent px-3 py-2"
            />
            <p className="mt-1 text-sm text-mutedink">Saved as you type, for this day.</p>
            <div className="mt-3">
              <p className="text-sm font-medium text-ink">Stickers for a productive day</p>
              <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Add a sticker to this day">
                {JOURNAL_STICKERS.map((st) => {
                  const on = stickers.includes(st.id);
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => toggleJournalSticker(st.id)}
                      aria-pressed={on}
                      aria-label={on ? `Remove the ${st.label} sticker` : `Add the ${st.label} sticker`}
                      title={st.label}
                      className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border text-2xl"
                      style={{
                        borderColor: on ? "#5f7f52" : "#e5ddd1",
                        backgroundColor: on ? "#e2eadd" : "#ffffff",
                      }}
                    >{st.emoji}</button>
                  );
                })}
              </div>
              {stickers.length > 0 && (
                <p className="mt-3 text-3xl leading-relaxed" aria-label={`Stickers on this day: ${stickers.map((id) => (JOURNAL_STICKERS.find((x) => x.id === id) || {}).label || id).join(", ")}`}>
                  {stickers.map((id) => {
                    const st = JOURNAL_STICKERS.find((x) => x.id === id);
                    return st ? <span key={id} className="journal-sticker" title={st.label}>{st.emoji}</span> : null;
                  })}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  function renderAdd() {
    const steps = addType ? ADD_STEPS[addType] : [];
    const step = addType ? steps[addStep] : null;
    const isLast = addType && addStep === steps.length - 1;
    return (
      <section aria-labelledby="add-heading" className="mt-7">
        <h2 id="add-heading" className="text-lg font-semibold text-ink">
          <button
            type="button"
            onClick={() => setAddCollapsed((c) => !c)}
            aria-expanded={!addCollapsed}
            aria-controls="add-panel"
            className="flex min-h-[44px] w-full items-center justify-between rounded-xl text-left"
          >
            <span>Add</span>
            <span aria-hidden="true" className="text-mutedink">{addCollapsed ? "＋" : "－"}</span>
          </button>
        </h2>
        {!addCollapsed && (
        <div id="add-panel" className="mt-3 rounded-card border border-cream-300 bg-white p-4 shadow-sm sm:p-5">
          {addSaved && (<p className="mb-3 text-sm font-medium text-sage-700" role="status">✓ {addSaved}</p>)}
          {!addType ? (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4" role="group" aria-label="What do you want to add?">
              {ADD_TYPES.map((t) => (
                <button key={t.id} type="button" onClick={() => startAdd(t.id)} className="flex min-h-[64px] flex-col items-start justify-center rounded-2xl border border-cream-300 bg-cream-100 px-4 py-3 text-left hover:bg-cream-200">
                  <span className="text-base font-semibold text-ink">{t.label}</span>
                  <span className="text-sm text-mutedink">{t.hint}</span>
                </button>
              ))}
            </div>
          ) : (
            <form onSubmit={handleAddSubmit}>
              <p className="text-sm text-mutedink">Step {addStep + 1} of {steps.length} — {ADD_TYPES.find((t) => t.id === addType).label}</p>
              <div className="mt-2 flex gap-1" aria-hidden="true">
                {steps.map((st, i) => (<span key={st.key} className={cn("h-1.5 flex-1 rounded-full", i <= addStep ? "bg-sage-500" : "bg-cream-200")} />))}
              </div>
              <label htmlFor="add-field" className="mt-4 block text-base font-semibold text-ink">{step.label}</label>
              <div className="mt-2">
                {step.key === "title" && addType === "goal" ? (
                  <input id="add-field" autoFocus type="text" value={goalTitle} onChange={(e) => setGoalTitle(e.target.value)} placeholder="Goal name…" className="min-h-[44px] w-full rounded-xl border border-cream-300 bg-white px-3" />
                ) : step.key === "title" ? (
                  <input id="add-field" autoFocus type="text" value={eventTitle} onChange={(e) => setEventTitle(e.target.value)} placeholder={addType === "holiday" ? "e.g. London" : "e.g. Dentist"} className="min-h-[44px] w-full rounded-xl border border-cream-300 bg-white px-3" />
                ) : step.key === "name" ? (
                  <input id="add-field" autoFocus type="text" value={birthdayName} onChange={(e) => setBirthdayName(e.target.value)} placeholder="Loved one's name…" className="min-h-[44px] w-full rounded-xl border border-cream-300 bg-white px-3" />
                ) : step.key === "date" && addType === "birthday" ? (
                  <input id="add-field" type="date" value={birthdayDate} onChange={(e) => setBirthdayDate(e.target.value)} className="min-h-[44px] rounded-xl border border-cream-300 bg-white px-3" />
                ) : step.key === "date" ? (
                  <input id="add-field" type="date" value={addEventDate} onChange={(e) => setAddEventDate(e.target.value)} className="min-h-[44px] rounded-xl border border-cream-300 bg-white px-3" />
                ) : step.key === "start" ? (
                  <input id="add-field" type="date" value={addEventDate} onChange={(e) => setAddEventDate(e.target.value)} className="min-h-[44px] rounded-xl border border-cream-300 bg-white px-3" />
                ) : step.key === "end" ? (
                  <input id="add-field" type="date" value={addEventEndDate} onChange={(e) => setAddEventEndDate(e.target.value)} className="min-h-[44px] rounded-xl border border-cream-300 bg-white px-3" />
                ) : step.key === "time" ? (
                  <span className="flex flex-wrap items-center gap-2">
                    <input id="add-field" type="time" value={eventTime} onChange={(e) => setEventTime(e.target.value)} aria-label="Start time" className="min-h-[44px] rounded-xl border border-cream-300 bg-white px-3" />
                    <span className="text-sm text-mutedink">to</span>
                    <input type="time" value={eventEndTime} onChange={(e) => setEventEndTime(e.target.value)} aria-label="End time (optional)" className="min-h-[44px] rounded-xl border border-cream-300 bg-white px-3" />
                    <span className="text-sm text-mutedink">(optional)</span>
                  </span>
                ) : step.key === "next" ? (
                  <input id="add-field" type="text" value={goalNextStep} onChange={(e) => setGoalNextStep(e.target.value)} placeholder="First small step (optional)" className="min-h-[44px] w-full rounded-xl border border-cream-300 bg-white px-3" />
                ) : step.key === "area" && addType === "goal" ? (
                  <AreaSelect id="add-field" value={goalArea} onChange={(e) => { setGoalArea(e.target.value); setGoalError(""); }} label="Goal area" placeholder="Choose a tile…" ariaInvalid={addError ? true : undefined} />
                ) : step.key === "area" ? (
                  <AreaSelect id="add-field" value={eventArea} onChange={(e) => setEventArea(e.target.value)} label="Event area" placeholder="Choose a tile…" ariaInvalid={addError ? true : undefined} />
                ) : step.key === "term" ? (
                  <span className="flex gap-2" role="group" aria-label="Long-term or short-term?">
                    {["long-term", "short-term"].map((term) => (
                      <button key={term} type="button" onClick={() => setGoalTerm(term as GoalTerm)} aria-pressed={goalTerm === term} className={cn("min-h-[44px] rounded-full px-4 text-sm font-medium", goalTerm === term ? "bg-sage-600 text-white" : "border border-cream-300 bg-white text-ink")}>{term === "long-term" ? "Long-term" : "Short-term"}</button>
                    ))}
                  </span>
                ) : null}
              </div>
              {step.key === "date" && addType === "birthday" && (<p className="mt-2 text-sm text-mutedink">Only the day and month repeat each year.</p>)}
              {step.key === "time" && (<p className="mt-2 text-sm text-mutedink">Leave it blank and it stays untimed.</p>)}
              {addError && (<p className="mt-2 text-sm font-medium text-[#a04a3e]" role="alert">{addError}</p>)}
              <span className="mt-4 flex gap-2">
                <button type="button" onClick={() => { if (addStep > 0) { setAddStep((n) => n - 1); setAddError(""); } else resetAdd(); }} className="min-h-[44px] rounded-xl border border-cream-300 bg-white px-4 font-medium text-ink">Back</button>
                <button type="submit" className="min-h-[44px] rounded-xl bg-sage-600 px-4 font-medium text-white hover:bg-sage-700">{isLast ? "Save" : "Next"}</button>
              </span>
            </form>
          )}
        </div>
        )}
      </section>
    );
  }

  function renderNotes() {
    // Notes are per-day: this textarea shows the selected day's
    // note, and what is written here is saved for that day. Change
    // the day and it shows that day's note instead. One free area,
    // no title, no tile.
    return (
      <section aria-labelledby="notes-heading">
        <h2 id="notes-heading" className="text-lg font-semibold text-ink">Notes</h2>
        <div className="mt-3 rounded-card border border-cream-300 bg-white p-4 shadow-sm sm:p-5">
          <label htmlFor="day-notes" className="text-sm font-medium text-mutedink">{selectedLabel}</label>
          <textarea id="day-notes" value={notes[selectedDay] || ""} onChange={(e) => saveNote(e.target.value)} placeholder="Random thoughts, ideas, anything…" className="mt-2 min-h-[240px] w-full rounded-xl border border-cream-300 bg-white px-3 py-2" />
          <p className="mt-1 text-sm text-mutedink">Saved as you type, for this day.</p>
        </div>
      </section>
    );
  }

  function goToToday() {
    setWeekOffset(0);
    setMonthOffset(0);
    setSelectedDay(todayISO);
  }

  /* ---------- day timeline: 08:00–22:00, whole day, no arrows ---- */
  // The timeline shows the full 08:00–22:00 day in one view. No
  // window state, no arrows: the hours are fixed, items are laid out
  // relative to 08:00, and the Work line and now line use the same
  // fixed range. Timed items that start in range but run past 22:00
  // are clipped at the bottom of the timeline.
  const dayTimelineHours = Array.from({ length: DAY_TIMELINE_HOURS }, (_, i) => DAY_TIMELINE_START_HOUR + i);
  const workLineTop = (9 - DAY_TIMELINE_START_HOUR) * HOUR_PX;
  const workLineHeight = (18 - 9) * HOUR_PX;

  /* ---------- modules ---------- */
  /* Tasks for the selected period, after the calendar + tiles block.
     Today: the selected day. Week: the week shown, grouped by day.
     Month: the month shown, grouped by day. Plain beige, like the
     other sections — titled only "Tasks", one task per row, a simple
     line under each row (a bottom border, no ruled background). */
  function renderPeriodTasks() {
    // Tasks — titled only "Tasks". One task per row, a little circle
    // at the start of each row to tick (and cross through). Each row
    // is coloured by its tile, with a line under it.
    const isGrouped = calendarView === "week" || calendarView === "month";
    const dayIsos = isGrouped
      ? [...new Set(periodEntries.map((e) => e.iso))]
      : periodEntries.map((e) => e.iso).slice(0, 1);
    // The days of the week shown, for the "Move to…" picker: each
    // task row in the Week view can be moved to any of these days.
    const weekDayOptions = weekDays.map((wd) => ({
      iso: toISODate(wd),
      label: wd.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }),
    }));
    const row = ({ task: t, iso: d }, dayKeys) => {
      const key = `${t.id}-${d}`;
      const done = isTaskDoneOn(t, d);
      const editing = editingKey === key;
      const fullEditing = fullEditKey === key;
      const idx = dayKeys.indexOf(key);
      // The row controls (drag, ↑ / ↓, edit, delete) show only
      // while this row is hovered or focused, and hide again when
      // it loses hover/focus or you click elsewhere — back to the
      // clean default, circle + text only. Never while editing.
      const rowActive = (hoverRowKey === key || focusRowKey === key) && !editing && !fullEditing;
      return (
        <li
          key={key}
          data-task-row={key}
          onMouseEnter={() => setHoverRowKey(key)}
          onMouseLeave={() => setHoverRowKey(null)}
          onFocus={() => setFocusRowKey(key)}
          onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setFocusRowKey(null); }}
          draggable={!editing && !fullEditing}
          onDragStart={(e) => { setDragKey(key); e.dataTransfer.effectAllowed = "move"; }}
          onDragEnd={() => { setDragKey(null); setDragOverKey(null); }}
          onDragOver={(e) => { e.preventDefault(); if (dragKey && dragKey !== key) setDragOverKey(key); }}
          onDrop={(e) => {
            e.preventDefault();
            if (dragKey) {
              // Dropped onto a row under a different day: move the
              // task to that day (its due date changes). Same day:
              // reorder within the day, as before.
              const dragIso = dragKey.slice(-10);
              if (dragIso !== d) {
                const dragged = tasks.find((x) => x.id === dragKey.slice(0, -11));
                if (dragged) moveTaskToDay(dragged, dragIso, d);
              } else moveTaskInDay(d, dragKey, key);
            }
            setDragKey(null); setDragOverKey(null);
          }}
          className={cn(
            "group border-b py-1",
            dragOverKey === key && "bg-[#fff3a3]",
            dragKey === key && "opacity-50"
          )}
          style={{ borderColor: "rgba(43, 38, 32, 0.18)", borderLeft: `4px solid ${t.area ? areaColor(t.area) : "#6f675c"}` }}
        >
          <div className="flex min-h-[44px] items-center gap-2">
          <span
            draggable
            onDragStart={(e) => { setDragKey(key); e.dataTransfer.effectAllowed = "move"; }}
            className={cn("row-actions flex min-h-[44px] w-6 shrink-0 cursor-grab touch-none items-center justify-center text-lg text-mutedink", rowActive ? "opacity-100" : "opacity-0")}
            role="button"
            tabIndex={0}
            aria-label={`Drag ${t.title} to reorder`}
            title="Drag to reorder"
          >⠿</span>
          <button
            type="button"
            onClick={() => toggleTask(t, d)}
            aria-label={done ? `Untick ${t.title}` : `Tick ${t.title} off`}
            aria-pressed={done}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 bg-white text-base leading-none"
            style={{ borderColor: t.area ? areaColor(t.area) : "#6f675c", color: t.area ? areaColor(t.area) : "#6f675c" }}
          >{done ? "✓" : ""}</button>
          {editing ? (
            <input
              autoFocus
              value={editingText}
              onChange={(e) => setEditingText(e.target.value)}
              onBlur={() => saveTaskTitle(t, editingText)}
              onKeyDown={(e) => {
                if (e.key === "Enter") saveTaskTitle(t, editingText);
                if (e.key === "Escape") setEditingKey(null);
              }}
              aria-label="Edit task"
              className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-cream-300 bg-white px-2"
            />
          ) : (
            <button
              type="button"
              onClick={() => { setEditingKey(key); setEditingText(t.title); }}
              aria-label={`Edit ${t.title}`}
              className="min-w-0 flex-1 truncate rounded-lg px-1 py-2 text-left text-ink"
            >
              <span className={cn(done && "text-mutedink line-through")}>{t.title}</span>
              {t.start_time ? <span className="ml-2 text-xs text-mutedink">{t.start_time.slice(0, 5)}</span> : null}
              {t.recurrence && t.recurrence !== "one-off" ? <span className="ml-1 text-xs text-mutedink">↻</span> : null}
            </button>
          )}
          {/* Only the circle and the text show by default — the drag
              handle, reorder, edit and delete controls appear while
              the row is hovered or focused, and hide again when you
              click elsewhere; always visible on touch devices
              (no hover there). Cleaner by default, still reachable. */}
          <span className={cn("row-actions flex shrink-0 items-center", rowActive ? "opacity-100" : "opacity-0")}>
            <button type="button" onClick={() => moveTaskInDay(d, key, dayKeys[idx - 1] ?? null)} disabled={idx <= 0} aria-label={`Move ${t.title} up`} className="flex min-h-[44px] w-8 items-center justify-center rounded-full text-lg text-mutedink disabled:opacity-30">↑</button>
            <button type="button" onClick={() => { const next = dayKeys[idx + 1]; if (next) moveTaskInDay(d, key, dayKeys[idx + 2] ?? null); }} disabled={idx < 0 || idx >= dayKeys.length - 1} aria-label={`Move ${t.title} down`} className="flex min-h-[44px] w-8 items-center justify-center rounded-full text-lg text-mutedink disabled:opacity-30">↓</button>
            {/* Week view only: move the task to another day of the
                week. One small dropdown, in with the other hover
                controls — pick a day and the task moves there at
                once. Recurring tasks repeat on every day, so there
                is no single day to move — the picker is disabled
                for them, and the whole series moves from Edit. */}
            {calendarView === "week" && (
              <select
                value=""
                onChange={(e) => moveTaskToDay(t, d, e.target.value)}
                disabled={(t.recurrence || "one-off") !== "one-off"}
                aria-label={`Move ${t.title} to another day this week`}
                title={(t.recurrence || "one-off") !== "one-off" ? "Repeats every day — change the date in Edit to move the whole series" : "Move to another day this week"}
                className="min-h-[44px] max-w-[118px] rounded-xl border border-cream-300 bg-white px-1 text-sm text-ink disabled:opacity-40"
              >
                <option value="" disabled>Move to…</option>
                {weekDayOptions.filter((o) => o.iso !== d).map((o) => (
                  <option key={o.iso} value={o.iso}>{o.label}</option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => {
                setFullEditKey(key);
                setFullEditDate(t.due_date || "");
                setFullEditTime(t.start_time || "");
                setFullEditDuration(String(t.duration_minutes || 30));
                setFullEditArea(t.area || "");
                setFullEditFollowUp(t.follow_up || "");
                setFullEditGoal(t.goal_id || "");
              }}
              aria-label={`Edit details for ${t.title}`}
              title="Edit details"
              className="flex min-h-[44px] w-8 items-center justify-center rounded-full text-lg text-mutedink"
            >✎</button>
            <button type="button" onClick={() => deleteTask(t)} aria-label={`Delete ${t.title}`} className="flex min-h-[44px] w-8 items-center justify-center rounded-full text-lg text-[#a04a3e]">×</button>
          </span>
          </div>
          {/* Fuller edit panel: due date, time, duration, area, follow-on. */}
          {fullEditing && (
            <div className="mt-1 rounded-xl border border-cream-300 bg-white p-3">
              <div className="flex flex-wrap gap-2">
                <label className="flex min-h-[44px] flex-col justify-center text-sm font-medium text-ink">
                  Due date
                  <input type="date" value={fullEditDate} onChange={(e) => setFullEditDate(e.target.value)} aria-label={`Due date for ${t.title}`} className="mt-1 min-h-[44px] rounded-xl border border-cream-300 bg-white px-3 font-normal" />
                </label>
                <label className="flex min-h-[44px] flex-col justify-center text-sm font-medium text-ink">
                  Time
                  <input type="time" value={fullEditTime} onChange={(e) => setFullEditTime(e.target.value)} aria-label={`Time for ${t.title}`} className="mt-1 min-h-[44px] rounded-xl border border-cream-300 bg-white px-3 font-normal" />
                </label>
                <label className="flex min-h-[44px] flex-col justify-center text-sm font-medium text-ink">
                  Lasts
                  <select value={fullEditDuration} onChange={(e) => setFullEditDuration(e.target.value)} aria-label={`Duration for ${t.title}`} className="mt-1 min-h-[44px] rounded-xl border border-cream-300 bg-white px-3 font-normal">
                    {[15, 30, 45, 60, 90].map((m) => (<option key={m} value={String(m)}>{m} min</option>))}
                  </select>
                </label>
                <div className="flex min-h-[44px] flex-col justify-center text-sm font-medium text-ink">
                  Area
                  <AreaSelect value={fullEditArea} onChange={(e) => setFullEditArea(e.target.value)} label={`Area for ${t.title}`} placeholder="Choose an area…" className="mt-1" />
                </div>
                <label className="flex min-h-[44px] flex-col justify-center text-sm font-medium text-ink">
                  Then
                  <input type="text" value={fullEditFollowUp} onChange={(e) => setFullEditFollowUp(e.target.value)} placeholder="e.g. Feed Cora" aria-label={`Follow-on for ${t.title}`} className="mt-1 min-h-[44px] min-w-[120px] rounded-xl border border-cream-300 bg-white px-3 font-normal" />
                </label>
                <label className="flex min-h-[44px] flex-col justify-center text-sm font-medium text-ink">
                  Goal
                  <select value={fullEditGoal} onChange={(e) => setFullEditGoal(e.target.value)} aria-label={`Goal for ${t.title}`} className="mt-1 min-h-[44px] rounded-xl border border-cream-300 bg-white px-3 font-normal">
                    <option value="">No goal</option>
                    {goals.map((g) => (<option key={g.id} value={g.id}>{g.title}</option>))}
                  </select>
                </label>
              </div>
              <span className="mt-3 flex gap-2">
                <button type="button" onClick={() => saveFullEdit(t)} className="min-h-[44px] rounded-xl bg-sage-600 px-4 font-medium text-white hover:bg-sage-700">Save</button>
                <button type="button" onClick={() => setFullEditKey(null)} className="min-h-[44px] rounded-xl border border-cream-300 bg-white px-4 font-medium text-ink">Cancel</button>
              </span>
            </div>
          )}
        </li>
      );
    };
    return (
      <section aria-labelledby="period-tasks-heading">
        <h2 id="period-tasks-heading" className="text-lg font-semibold text-ink">Tasks</h2>
        <div className="mt-3 rounded-card border border-cream-300 bg-cream-200 p-4 shadow-sm sm:p-5">
          {dayIsos.map((iso) => {
            const dayEntries = periodEntries.filter((e) => e.iso === iso);
            const dayKeys = dayEntries.map((e) => `${e.task.id}-${e.iso}`);
            const dayLabel = new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
            return (
              <div key={iso}>
                {isGrouped && dayEntries.length > 0 && (
                  <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-mutedink first:mt-0">{dayLabel}</p>
                )}
                <ul className="list-none p-0">
                  {dayEntries.map((entry) => row(entry, dayKeys))}
                </ul>
              </div>
            );
          })}
          {addOpen ? (
            <form onSubmit={addPostItTask} className="mt-1 flex min-h-[44px] flex-wrap items-center gap-2 border-b border-transparent py-1">
              {/* Spacer the width of the drag handle, so the "+" sits
                  in exactly the same column as the tick circles above. */}
              <span className="w-6 shrink-0" aria-hidden="true" />
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-cream-300 bg-white text-base leading-none" aria-hidden="true">+</span>
              <label htmlFor="postit-task" className="sr-only">New task — type and press Enter</label>
              <input id="postit-task" autoFocus type="text" value={postItInput} onChange={(e) => setPostItInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") setAddOpen(false); }} placeholder="New task…" className="min-h-[44px] min-w-[120px] flex-1 rounded-lg border border-cream-300 bg-white px-2" />
              <button type="button" onClick={() => setAddOpen(false)} aria-label="Cancel adding a task" className="flex min-h-[44px] w-8 items-center justify-center rounded-full text-lg text-mutedink">×</button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              aria-label="Add a task"
              className="flex min-h-[44px] w-full items-center gap-2 py-1 text-left"
            >
              {/* Same spacer as the add form: the "+" lines up with
                  the tick circles on the rows above. */}
              <span className="w-6 shrink-0" aria-hidden="true" />
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-mutedink bg-white text-lg leading-none text-mutedink" aria-hidden="true">+</span>
              <span className="sr-only">Add a task</span>
            </button>
          )}
        </div>
      </section>
    );
  }

  function renderModule(id) {
    if (id === "tasks") return renderPeriodTasks();
    if (id === "notes") return renderNotes();
    if (id === "calendar") {
      return (
        <section key="calendar" aria-labelledby="calendar-heading" className="mt-0">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="calendar-heading" className="text-lg font-semibold text-ink">{calendarView === "month" ? "Month" : calendarView === "week" ? "Week" : "Today"}</h2>
            <div className="flex min-h-[44px] rounded-full border border-cream-300 bg-white p-1" role="group" aria-label="Calendar view">
              <button
                type="button"
                onClick={() => { goToToday(); setCalendarView("today"); }}
                aria-pressed={calendarView === "today"}
                className={cn(
                  "min-h-[36px] rounded-full px-4 text-sm font-medium",
                  calendarView === "today" ? "bg-sage-600 text-white" : "text-ink hover:bg-cream-200"
                )}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setCalendarView("week")}
                aria-pressed={calendarView === "week"}
                className={cn(
                  "min-h-[36px] rounded-full px-4 text-sm font-medium",
                  calendarView === "week" ? "bg-sage-600 text-white" : "text-ink hover:bg-cream-200"
                )}
              >
                Week
              </button>
              <button
                type="button"
                onClick={() => setCalendarView("month")}
                aria-pressed={calendarView === "month"}
                className={cn(
                  "min-h-[36px] rounded-full px-4 text-sm font-medium",
                  calendarView === "month" ? "bg-sage-600 text-white" : "text-ink hover:bg-cream-200"
                )}
              >
                Month
              </button>
            </div>
          </div>
          {calendarView === "today" ? null : calendarView === "week" ? (
            <>
          {/* ---- Week grid: the main focus. Hours down the left, ---- */}
          {/* ---- one column per day, timed items placed at their ---- */}
          {/* ---- time in their day's column. Much taller than the ---- */}
          {/* ---- old week strip: the full 06:00-23:00 day, 48px ---- */}
          {/* ---- per hour, so the week dominates the page. On a ---- */}
          {/* ---- phone the grid scrolls sideways; the hours stay ---- */}
          {/* ---- listed on the left of the grid. ---- */}
          <div className="mt-3 flex items-center justify-between gap-2">
            <button type="button" onClick={() => setWeekOffset((o) => o - 1)} aria-label="Previous week" className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-cream-300 bg-white text-xl text-ink hover:bg-cream-200">‹</button>
            <p className="text-sm font-medium text-mutedink">{weekLabel}</p>
            <button type="button" onClick={() => setWeekOffset((o) => o + 1)} aria-label="Next week" className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-cream-300 bg-white text-xl text-ink hover:bg-cream-200">›</button>
          </div>
          <div className="mt-3 overflow-x-auto rounded-2xl border border-cream-300 bg-white p-3 shadow-sm" role="group" aria-label={`Week calendar with hours, ${weekLabel}`}>
            <div className="min-w-[640px]">
              <div className="grid" style={{ gridTemplateColumns: "48px repeat(7, minmax(0, 1fr))" }}>
                <span aria-hidden="true" />
                {weekDays.map((d) => {
                  const iso = toISODate(d);
                  const areas = areasForDay(iso);
                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => { setSelectedDay(iso); setCalendarView("today"); }}
                      aria-current={iso === todayISO ? "date" : undefined}
                      aria-pressed={iso === selectedDay}
                      aria-label={`${d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}${areas.length ? `, ${areas.join(", ")}` : ""}${hasBirthdayOn(iso) ? ", birthday" : ""} — tap to open its day timeline`}
                      className={cn(
                        "min-h-[56px] rounded-2xl border px-1 py-2 text-center",
                        iso === selectedDay ? "border-sage-500 bg-sage-100 ring-2 ring-sage-500" : "border-transparent",
                        iso === todayISO && "font-semibold"
                      )}
                    >
                      <span className="block text-[0.7rem] uppercase tracking-wide text-mutedink">{DOW[(d.getDay() + 6) % 7]}</span>
                      <span className="block text-lg font-semibold leading-tight text-ink">{d.getDate()}{hasBirthdayOn(iso) ? " 🎂" : ""}</span>
                      <span className="mt-1 flex min-h-[8px] items-center justify-center gap-1" aria-hidden="true">
                        {areas.map((a) => (
                          <span key={a} className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: areaColor(a) }} />
                        ))}
                      </span>
                    </button>
                  );
                })}
              </div>
              {/* All-day bars across the top of each day column,
                  Outlook style — public holiday first, then all-day
                  events (e.g. London) for that day. */}
              <div className="grid" style={{ gridTemplateColumns: "48px repeat(7, minmax(0, 1fr))" }}>
                <span aria-hidden="true" />
                {weekDays.map((d) => {
                  const iso = toISODate(d);
                  const bars = allDayBarsForDay(events, iso);
                  return (
                    <div key={iso} className="flex flex-col gap-1 pb-1">
                      {bars.map((bar) => (
                        <div key={bar.key} role="note" aria-label={bar.label} title={bar.label} className="truncate rounded px-1.5 py-0.5 text-[10px] font-medium leading-tight text-white" style={{ backgroundColor: bar.kind === "public-holiday" ? "#a04a3e" : areaColor(bar.area) }}>{bar.label}</div>
                      ))}
                    </div>
                  );
                })}
              </div>
              <div className="grid" style={{ gridTemplateColumns: "48px repeat(7, minmax(0, 1fr))" }}>
                <div aria-hidden="true">
                  {Array.from({ length: TIMELINE_END_HOUR - TIMELINE_START_HOUR + 1 }, (_, i) => TIMELINE_START_HOUR + i).map((h) => (
                    <div key={h} className="flex items-start justify-end pr-2 text-xs text-mutedink" style={{ height: "48px" }}>{h}:00</div>
                  ))}
                </div>
                {weekDays.map((d) => {
                  const iso = toISODate(d);
                  const items = timedItemsForDay(iso);
                  const showWork = showWorkLineForDay(iso);
                  return (
                    <div key={iso} className="relative border-l border-cream-200" style={{ height: `${(TIMELINE_END_HOUR - TIMELINE_START_HOUR + 1) * 48}px` }} aria-label={`${d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}`}>
                      {Array.from({ length: TIMELINE_END_HOUR - TIMELINE_START_HOUR + 1 }, (_, i) => TIMELINE_START_HOUR + i).map((h) => (
                        <div key={h} className="border-b border-cream-200" style={{ height: "48px" }} aria-hidden="true" />
                      ))}
                      {showWork && (
                        <div aria-hidden="true" className="absolute right-1 w-1 rounded-full" style={{ top: `${(9 - TIMELINE_START_HOUR) * 48}px`, height: `${(18 - 9) * 48}px`, backgroundColor: areaColor("Work") }} />
                      )}
                      <span className="sr-only">{showWork ? "Work, 9:00 to 18:00." : ""}</span>
                      {items.map((it) => (
                        <button
                          key={it.key}
                          type="button"
                          onClick={() => { setSelectedDay(iso); if (it.kind === "task") toggleTask(it.ref, iso); setCalendarView("today"); }}
                          aria-label={`${it.title}, ${d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })} ${minutesToTime(it.startMin)}${it.kind === "task" ? ", tap to open the day and tick off" : ""}${it.done ? ", done" : ""}`}
                          className="absolute overflow-hidden rounded-lg border px-1 py-0.5 text-left"
                          style={{
                            top: `${it.top * (48 / HOUR_PX)}px`, height: `${Math.max(24, it.height * (48 / HOUR_PX))}px`,
                            left: `${it.col * (100 / it.cols)}%`, width: `calc(${100 / it.cols}% - 3px)`,
                            backgroundColor: areaSoft(it.area), borderColor: areaColor(it.area),
                          }}
                        >
                          <span className="block text-[0.65rem] font-semibold leading-tight text-ink">{minutesToTime(it.startMin)}</span>
                          <span className={`block truncate text-xs leading-tight text-ink ${it.done ? "line-through" : ""}`}>{it.title}</span>
                        </button>
                      ))}
                    </div>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-mutedink">Tap a day to open its day timeline. Thin sage line on a day&apos;s right edge: Work, 9:00–18:00 — it skips public holidays and your own holidays.</p>
            </div>
          </div>
            </>
          ) : (
            <div className="mt-3 rounded-2xl border border-cream-300 bg-white p-4">
              <div className="flex items-center justify-between gap-3">
                <button type="button" onClick={() => setMonthOffset((o) => o - 1)} aria-label="Previous month" className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-cream-300 text-xl hover:bg-cream-200">‹</button>
                <h3 className="text-base font-semibold text-ink">{MONTHS[monthCursor.getMonth()]} {monthCursor.getFullYear()}</h3>
                <button type="button" onClick={() => setMonthOffset((o) => o + 1)} aria-label="Next month" className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-cream-300 text-xl hover:bg-cream-200">›</button>
              </div>
              <div className="mt-3 grid grid-cols-7 gap-1 text-center text-xs font-medium uppercase text-mutedink" aria-hidden="true">
                {DOW.map((d) => (<span key={d}>{d}</span>))}
              </div>
              <div className="mt-1 grid grid-cols-7 gap-1" role="group" aria-label={`Calendar for ${MONTHS[monthCursor.getMonth()]} ${monthCursor.getFullYear()}`}>
                {monthCells.map((d, i) => {
                  if (!d) return <span key={`blank-${i}`} aria-hidden="true" />;
                  const iso = toISODate(d);
                  const areas = areasForDay(iso);
                  const bars = allDayBarsForDay(events, iso);
                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => { setSelectedDay(iso); setWeekOffset(Math.round((mondayOfWeek(d).getTime() - mondayOfWeek(new Date()).getTime()) / (7 * 24 * 60 * 60 * 1000))); setCalendarView("today"); }}
                      aria-current={iso === todayISO ? "date" : undefined}
                      aria-pressed={iso === selectedDay}
                      aria-label={`${d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}${hasBirthdayOn(iso) ? ", birthday" : ""}${bars.length ? `, ${bars.map((b) => b.label).join(", ")}` : ""}`}
                      className={cn(
                        "flex min-h-[44px] flex-col items-center justify-center rounded-xl border px-1 py-1 text-sm",
                        iso === selectedDay ? "border-sage-500 bg-sage-100 ring-2 ring-sage-500" : "border-transparent hover:bg-cream-200",
                        iso === todayISO && "font-bold"
                      )}
                    >
                      <span>{d.getDate()}{hasBirthdayOn(iso) ? " 🎂" : ""}</span>
                      <span className="flex min-h-[6px] gap-0.5" aria-hidden="true">
                        {areas.slice(0, 3).map((a) => (
                          <span key={a} className="inline-block h-1.5 w-1.5 rounded-full" style={{ backgroundColor: areaColor(a) }} />
                        ))}
                      </span>
                      {bars.map((bar) => (
                        <span key={bar.key} title={bar.label} className="mt-0.5 w-full truncate rounded px-1 text-[9px] font-medium leading-tight text-white" style={{ backgroundColor: bar.kind === "public-holiday" ? "#a04a3e" : areaColor(bar.area) }}>{bar.label}</span>
                      ))}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {calendarView === "today" && (
          <>
          {/* ---- Day timeline: the focal point. Hours of the day, ---- */}
          {/* ---- timed events/tasks at their time; untimed to-dos ---- */}
          {/* ---- stay in the Today tile below, never forced here. ---- */}
          <div className="mt-6">
            <h3 className="text-base font-semibold text-ink">{selectedLabel} — day timeline</h3>
            {dayEvents.filter((e) => e.is_birthday).length > 0 && (
              <p className="mt-1 text-sm font-medium text-ink" role="status">
                🎂 {dayEvents.filter((e) => e.is_birthday).map((e) => e.title).join(" and ")} — Birthday today
              </p>
            )}
            {/* All-day bars, Outlook style: a solid bar across the top
                of the day — the public holiday, labelled with its name,
                and any all-day event (e.g. London). Shown whatever
                tile is selected: they describe the day itself. */}
            {allDayBarsForDay(events, selectedDay).map((bar) => (
              <div key={bar.key} role="note" aria-label={bar.label} className="mt-2 flex min-h-[32px] items-center rounded-lg px-3 py-1.5 text-sm font-medium text-white" style={{ backgroundColor: bar.kind === "public-holiday" ? "#a04a3e" : areaColor(bar.area) }}>
                {bar.label}
              </div>
            ))}
            {/* Timed items before 08:00 — shown as chips, never hidden. */}
            {beforeTimedItems.length > 0 && (
              <div className="mt-3" role="group" aria-label="Before 08:00">
                <p className="text-xs font-medium text-mutedink">Before 08:00</p>
                <div className="mt-1 flex flex-wrap gap-2">
                  {beforeTimedItems.map((it) => (
                    <button
                      key={it.key}
                      type="button"
                      onClick={() => { if (it.kind === "task") toggleTask(it.ref, selectedDay); }}
                      aria-label={`${it.title}, ${minutesToTime(it.startMin)}${it.kind === "task" ? ", tap to tick off" : ""}${it.done ? ", done" : ""}`}
                      className="flex min-h-[44px] items-center gap-2 rounded-full border bg-white px-3 text-sm text-ink"
                      style={{ borderColor: areaColor(it.area) }}
                    >
                      <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: areaColor(it.area) }} aria-hidden="true" />
                      <span className="font-semibold">{minutesToTime(it.startMin)}</span>
                      <span className={it.done ? "line-through" : ""}>{it.title}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <p className="mt-3 text-sm font-medium text-mutedink" aria-label="Timeline hours, 08:00 to 22:00">08:00 – 22:00</p>
            {/* Whole day in one view: 08:00–22:00, no arrows. On desktop
                the full range shows with no scroll; on a small phone
                the card scrolls vertically only if the 14 hours
                genuinely don't fit (max-h + overflow-y-auto below
                the lg breakpoint, overflow visible above it). */}
            <div className="mt-3 max-h-[70vh] overflow-y-auto rounded-2xl border border-cream-300 bg-white p-3 shadow-sm lg:max-h-none lg:overflow-visible" aria-label={`Timeline for ${selectedLabel}`}>
              <div className="relative" style={{ height: `${DAY_TIMELINE_HOURS * HOUR_PX}px` }}>
                {dayTimelineHours.map((h) => (
                  <div key={h} className="flex border-b border-cream-200" style={{ height: `${HOUR_PX}px` }}>
                    <span className="w-12 shrink-0 -translate-y-2 pr-2 text-right text-xs text-mutedink">{h}:00</span>
                    <span className="flex-1" aria-hidden="true" />
                  </div>
                ))}
                {/* Work: a thin sage line on the right edge, 9:00–18:00, no text. */}
                {showWorkLine && workLineHeight > 0 && (
                  <div aria-hidden="true" className="absolute right-1 w-1 rounded-full" style={{ top: `${workLineTop}px`, height: `${workLineHeight}px`, backgroundColor: areaColor("Work") }} />
                )}
                <span className="sr-only">
                  {showWorkLine ? "Work, 9:00 to 18:00." : isPublicHoliday ? "No work today — Romanian public holiday." : hasHolidayEvent ? "No work today — on holiday." : ""}
                </span>
                {/* "Now" line, only on today and only if now is inside 08:00–22:00. */}
                {nowMinutes !== null && nowMinutes >= DAY_TIMELINE_START_HOUR * 60 && nowMinutes < DAY_TIMELINE_END_HOUR * 60 && (
                  <div aria-hidden="true" className="absolute left-12 right-0 h-0.5 bg-[#a04a3e]" style={{ top: `${((nowMinutes - DAY_TIMELINE_START_HOUR * 60) / 60) * HOUR_PX}px` }}>
                    <span className="absolute -left-1 -top-[5px] inline-block h-3 w-3 rounded-full bg-[#a04a3e]" />
                  </div>
                )}
                {/* Timed items, side by side when they overlap. */}
                <div className="absolute bottom-0 left-12 right-2 top-0">
                  {inRangeTimedItems.map((it) => (
                    <button
                      key={it.key}
                      type="button"
                      onClick={() => { if (it.kind === "task") toggleTask(it.ref, selectedDay); }}
                      aria-label={`${it.title}, ${minutesToTime(it.startMin)}${it.kind === "task" ? ", tap to tick off" : ""}${it.done ? ", done" : ""}`}
                      className="absolute overflow-hidden rounded-xl border px-2 py-1 text-left"
                      style={{
                        top: `${it.top}px`, height: `${Math.max(24, Math.min(it.height, DAY_TIMELINE_HOURS * HOUR_PX - it.top))}px`,
                        left: `${it.col * (100 / it.cols)}%`, width: `calc(${100 / it.cols}% - 4px)`,
                        backgroundColor: areaSoft(it.area), borderColor: areaColor(it.area),
                      }}
                    >
                      <span className="block text-xs font-semibold text-ink">{minutesToTime(it.startMin)}{it.duration ? ` · ${it.duration} min` : it.endMin ? ` – ${minutesToTime(it.endMin)}` : ""}</span>
                      <span className={`block truncate text-sm text-ink ${it.done ? "line-through" : ""}`}>{it.title}</span>
                      {it.follow_up && (
                        <span className="block truncate text-xs text-mutedink">then: {it.follow_up}</span>
                      )}
                      {it.recurrence && it.recurrence !== "one-off" && (
                        <span className="block text-xs text-mutedink">↻ {frequencyLabel(it.recurrence)}</span>
                      )}
                    </button>
                  ))}
                  {inRangeTimedItems.length === 0 && (
                    <p className="absolute left-1 top-3 text-sm text-mutedink">
                      {timedItems.length === 0
                        ? "No timed events today — add one in Add below."
                        : "No timed events between 08:00 and 22:00."}
                    </p>
                  )}
                </div>
              </div>
            </div>
            {/* Timed items at/after 22:00 — shown as chips, never hidden. */}
            {afterTimedItems.length > 0 && (
              <div className="mt-3" role="group" aria-label="After 22:00">
                <p className="text-xs font-medium text-mutedink">After 22:00</p>
                <div className="mt-1 flex flex-wrap gap-2">
                  {afterTimedItems.map((it) => (
                    <button
                      key={it.key}
                      type="button"
                      onClick={() => { if (it.kind === "task") toggleTask(it.ref, selectedDay); }}
                      aria-label={`${it.title}, ${minutesToTime(it.startMin)}${it.kind === "task" ? ", tap to tick off" : ""}${it.done ? ", done" : ""}`}
                      className="flex min-h-[44px] items-center gap-2 rounded-full border bg-white px-3 text-sm text-ink"
                      style={{ borderColor: areaColor(it.area) }}
                    >
                      <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: areaColor(it.area) }} aria-hidden="true" />
                      <span className="font-semibold">{minutesToTime(it.startMin)}</span>
                      <span className={it.done ? "line-through" : ""}>{it.title}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <p className="mt-2 text-xs text-mutedink">
              {showWorkLine
                ? "Thin sage line on the right: Work, 9:00–18:00. Events during work still show on the timeline."
                : isPublicHoliday
                  ? "No Work line today — Romanian public holiday."
                  : hasHolidayEvent
                    ? "No Work line today — you're on holiday."
                    : isWeekdaySelected
                      ? "No Work line today."
                      : "Weekend — no Work line."}
            </p>
          </div>
          </>
          )}
        </section>
      );
    }

    if (id === "today") {
      return (
        <section key="today" aria-labelledby="today-heading" className="mt-6">
          <h2 id="today-heading" className="text-lg font-semibold text-ink">
            {calendarView === "week" ? `Week ${weekLabel}` : calendarView === "month" ? monthLabel : isToday ? "Today" : selectedLabel} — one tile, one step at a time
          </h2>
          <div className="mt-3 rounded-card border border-cream-300 bg-white p-3 shadow-sm sm:p-4">
            <div className="flex items-center gap-3">
              <svg width="48" height="48" viewBox="0 0 64 64" role="img" aria-label={`${doneToday} of ${totalToday} tasks done ${periodCountLabel}`}>
                <circle cx="32" cy="32" r="26" fill="none" stroke="#f3efe4" strokeWidth="7" />
                <circle cx="32" cy="32" r="26" fill="none" stroke="#5f7f52" strokeWidth="7" strokeLinecap="round"
                  strokeDasharray={RING_C} strokeDashoffset={RING_C - (RING_C * todayPct) / 100}
                  transform="rotate(-90 32 32)" />
                <text x="32" y="37" textAnchor="middle" fontSize="12" fontWeight="700" fill="#2b2620">{todayPct}%</text>
              </svg>
              <div>
                <p className="font-medium text-ink">{doneToday} of {totalToday} done {periodCountLabel}</p>
                <p className="text-sm text-mutedink">
                  {streak > 0 ? `🔥 ${streak}-day streak — small wins add up.` : "Tick off one small step to start your streak."}
                </p>
              </div>
            </div>

            {reward && (
              <div className="mt-4 rounded-2xl border border-sage-200 bg-sage-50 p-3" role="status">
                <p className="reward-stars text-lg" aria-hidden="true">✦ Nice work ✦</p>
                <p className="text-sm text-ink">
                  One bite-sized task done — that trains your brain to do more.
                  Reward yourself: {reward}.
                </p>
                <button type="button" onClick={() => setReward(null)} className="mt-2 min-h-[44px] rounded-full px-3 text-sm font-medium text-sage-700 underline">Done, thanks</button>
              </div>
            )}

            {/* Items for the selected period only — Today shows the
                selected day, Week its 7 days grouped by day, Month its
                days grouped by day. Days with nothing on them are left
                out, so the tile stays small. The full 08:00–22:00
                timeline lives in the calendar's Today view, above. */}
            {periodDayGroups.length === 0 ? (
              <p className="mt-3 text-sm text-mutedink">Nothing planned for {periodCountLabel}.</p>
            ) : periodDayGroups.map((group) => (
              <div key={group.iso}>
                {calendarView !== "today" && (
                  <h3 className="mt-4 text-sm font-semibold text-ink">{group.label}</h3>
                )}
                {/* All-day bars, Outlook style — only when there is one. */}
                {group.bars.map((bar) => (
                  <div key={bar.key} role="note" aria-label={bar.label} className="mt-2 flex min-h-[32px] items-center rounded-lg px-3 py-1.5 text-sm font-medium text-white" style={{ backgroundColor: bar.kind === "public-holiday" ? "#a04a3e" : areaColor(bar.area) }}>
                    {bar.label}
                  </div>
                ))}
                <ul className="mt-1 list-none p-0">
                  {group.timed.map((it) => (
                    <li key={it.key} className="flex min-h-[44px] items-center gap-2 border-b border-cream-200 py-1.5 last:border-0">
                      {it.kind === "task" ? (
                        <input type="checkbox" checked={it.done} onChange={() => toggleTask(it.ref, group.iso)} aria-label={`Mark ${it.title} as done`} className="h-6 w-6 shrink-0 accent-[#5f7f52]" />
                      ) : (
                        <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: areaColor(it.area) }} aria-hidden="true" />
                      )}
                      <span className="w-11 shrink-0 text-sm font-semibold text-mutedink">{minutesToTime(it.startMin)}</span>
                      <span className={cn("min-w-0 flex-1 truncate text-ink", it.done && "text-mutedink line-through")}>{it.title}{it.duration ? ` (${it.duration} min)` : ""}{it.follow_up ? ` — then ${it.follow_up}` : ""}</span>
                      {it.kind === "task" && it.area ? (
                        <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: areaColor(it.area) }} title={it.area} aria-hidden="true" />
                      ) : null}
                    </li>
                  ))}
                  {group.untimedTasks.map((t) => (
                    <li key={t.id} className="flex min-h-[44px] items-center gap-2 border-b border-cream-200 py-1.5 last:border-0">
                      <input type="checkbox" checked={isTaskDoneOn(t, group.iso)} onChange={() => toggleTask(t, group.iso)} aria-label={`Mark ${t.title} as done`} className="h-6 w-6 shrink-0 accent-[#5f7f52]" />
                      <span className="w-11 shrink-0 text-sm font-semibold text-mutedink">—</span>
                      <span className={cn("min-w-0 flex-1 truncate text-ink", isTaskDoneOn(t, group.iso) && "text-mutedink line-through")}>{t.title}{t.follow_up ? ` — then ${t.follow_up}` : ""}</span>
                      {t.area ? (
                        <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: areaColor(t.area) }} title={t.area} aria-hidden="true" />
                      ) : (
                        <span className="rounded-full bg-[#fdf3d7] px-2 py-0.5 text-xs font-medium text-[#7a5b12]">Needs an area</span>
                      )}
                    </li>
                  ))}
                  {group.untimedEvents.map((ev) => (
                    <li key={ev.id} className="flex min-h-[44px] items-center gap-2 border-b border-cream-200 py-1.5 last:border-0">
                      <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: areaColor(ev.area) }} aria-hidden="true" />
                      <span className="w-11 shrink-0 text-sm font-semibold text-mutedink">—</span>
                      <span className="min-w-0 flex-1 truncate text-ink">{ev.title}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}

            {/* Birthdays inside the selected period only — no empty state. */}
            {periodBirthdays.length > 0 && (
              <div className="mt-4 rounded-2xl bg-cream-100 p-3">
                <h3 className="text-base font-semibold text-ink">Birthdays 🎂</h3>
                {calendarView === "today" && (
                  <p className="mt-2 text-sm font-medium text-ink" role="status">
                    🎂 Happy birthday, {periodBirthdays.map((b) => b.event.title).join(" and ")}!
                  </p>
                )}
                <ul className="mt-1 list-none p-0">
                  {periodBirthdays.map((b) => (
                    <li key={`${b.event.id}-${b.iso}`} className="flex min-h-[44px] items-center gap-2 border-b border-cream-300 py-2 last:border-0">
                      <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: areaColor("Birthdays") }} aria-hidden="true" />
                      <span className="flex-1 text-ink">🎂 {b.event.title} — {calendarView === "today" ? "today" : b.label}</span>
                      <button type="button" onClick={() => deleteEvent(b.event)} aria-label={`Delete birthday ${b.event.title}`} className="min-h-[44px] rounded-full px-3 text-sm text-[#a04a3e] hover:bg-cream-200">Delete</button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {calendarView === "today" && (
              <button
                type="button"
                onClick={() => { setCalendarView("today"); document.getElementById("calendar-heading")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}
                className="mt-3 min-h-[44px] rounded-full border border-cream-300 bg-white px-4 text-sm font-medium text-ink hover:bg-cream-200"
              >
                See the full day timeline, 08:00–22:00 ↓
              </button>
            )}
{firstGoal && firstGoal.next_step && (
              <div className="mt-4 rounded-2xl bg-cream-100 p-3">
                <h3 className="text-base font-semibold text-ink">One small step</h3>
                <p className="mt-1 text-sm text-ink"><strong>{firstGoal.title}:</strong> {firstGoal.next_step}</p>
              </div>
            )}

            {/* Notes for this day live in Notes, next to Tasks —
                there is only one per-day notes area, not two. */}
            <p className="mt-4 text-sm text-mutedink">Notes for this day live in Notes, next to Tasks.</p>
          </div>
        </section>
      );
    }

    if (id === "add") return renderAdd();
    if (id === "journal") return renderJournal();
    if (id === "productive") return renderProductive();
    if (id === "goals") {
      const longGoals = filteredGoals.filter((g) => g.term === "long-term");
      const shortGoals = filteredGoals.filter((g) => g.term === "short-term");
      // Tasks linked to this goal, split into past (done), current
      // (the next step) and future (to do) — shown as groups in the
      // next-step dropdown, so Nicole can see the whole story of
      // the goal and pick a different task as the current step.
      const goalCard = (g, list, idx) => {
        const linked = tasks.filter((t) => t.goal_id === g.id);
        const past = linked.filter((t) => isTaskDoneOn(t, todayISO));
        const current = linked.filter((t) => !isTaskDoneOn(t, todayISO) && g.next_step && t.title === g.next_step);
        const future = linked.filter((t) => !isTaskDoneOn(t, todayISO) && !(g.next_step && t.title === g.next_step));
        const nextStepIsFreeText = g.next_step && !linked.some((t) => t.title === g.next_step);
        const unlinked = tasks.filter((t) => !t.goal_id);
        return (
        <article
          key={g.id}
          draggable
          onDragStart={(e) => { setGoalDragId(g.id); e.dataTransfer.effectAllowed = "move"; }}
          onDragEnd={() => { setGoalDragId(null); setGoalDragOverId(null); }}
          onDragOver={(e) => { e.preventDefault(); if (goalDragId && goalDragId !== g.id) setGoalDragOverId(g.id); }}
          onDrop={(e) => { e.preventDefault(); if (goalDragId) moveGoal(g.term, goalDragId, g.id); setGoalDragId(null); setGoalDragOverId(null); }}
          className={cn(
            "group rounded-card border border-cream-300 bg-white p-4 shadow-sm",
            goalDragOverId === g.id && "bg-[#fff3a3]",
            goalDragId === g.id && "opacity-50"
          )}
          style={{ borderLeft: `4px solid ${g.area ? areaColor(g.area) : "#6f675c"}` }}
        >
          <div className="flex items-start gap-2">
            <span
              className="row-actions flex min-h-[44px] w-6 shrink-0 cursor-grab touch-none items-center justify-center text-lg text-mutedink opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
              role="button"
              tabIndex={0}
              aria-label={`Drag ${g.title} to reorder`}
              title="Drag to reorder"
            >⠿</span>
            <h3 className="min-w-0 flex-1 text-base font-semibold text-ink">{g.title}</h3>
            <span className="whitespace-nowrap text-sm text-mutedink">{g.progress}%</span>
            {/* Like a Tasks row: clean by default — the reorder
                arrows, edit and delete only appear on hover or
                keyboard focus, and are always visible on touch. */}
            <span className="row-actions flex shrink-0 items-center opacity-0 group-hover:opacity-100 group-focus-within:opacity-100">
              <button type="button" onClick={() => moveGoal(g.term, g.id, list[idx - 1]?.id ?? null)} disabled={idx <= 0} aria-label={`Move ${g.title} up`} className="flex min-h-[44px] w-8 items-center justify-center rounded-full text-lg text-mutedink disabled:opacity-30">↑</button>
              <button type="button" onClick={() => { const next = list[idx + 1]; if (next) moveGoal(g.term, g.id, list[idx + 2]?.id ?? null); }} disabled={idx < 0 || idx >= list.length - 1} aria-label={`Move ${g.title} down`} className="flex min-h-[44px] w-8 items-center justify-center rounded-full text-lg text-mutedink disabled:opacity-30">↓</button>
              <button type="button" onClick={() => setEditingGoalId(editingGoalId === g.id ? null : g.id)} aria-label={editingGoalId === g.id ? `Close editing ${g.title}` : `Edit ${g.title}`} aria-pressed={editingGoalId === g.id} title="Edit goal" className="flex min-h-[44px] w-8 items-center justify-center rounded-full text-lg text-mutedink">✎</button>
              <button type="button" onClick={() => deleteGoal(g)} aria-label={`Delete goal ${g.title}`} className="flex min-h-[44px] w-8 items-center justify-center rounded-full text-lg text-[#a04a3e]">×</button>
            </span>
          </div>
          <p className="mt-1">
            <span className="text-xs text-mutedink">{g.term === "short-term" ? "Short-term" : "Long-term"}</span>
          </p>
          {g.description && <p className="mt-2 text-sm text-mutedink">{g.description}</p>}
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-cream-200" role="progressbar" aria-valuenow={g.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`Progress for ${g.title}`}>
            <div className="h-full rounded-full bg-sage-500" style={{ width: `${g.progress}%` }} />
          </div>
          <label htmlFor={`progress-${g.id}`} className="sr-only">Progress for {g.title}</label>
          <input id={`progress-${g.id}`} type="range" min="0" max="100" value={g.progress} onChange={(e) => setGoalProgress(g, Number(e.target.value))} className="mt-2 w-full accent-[#5f7f52]" />
          {/* By default a goal just shows its area, in its colour,
              and its next step as plain text — no dropdowns. Tap
              the ✎ edit button and the dropdowns appear, to choose
              the area and the next step (past / current / future). */}
          <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-ink">
            {g.area ? (
              <>
                <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: areaColor(g.area) }} aria-hidden="true" />
                <span>{g.area}</span>
              </>
            ) : (
              <span className="rounded-full bg-[#fdf3d7] px-2 py-0.5 text-xs font-medium text-[#7a5b12]">Needs an area</span>
            )}
            {g.next_step && <span className="text-mutedink">· Next step: <span className="text-ink">{g.next_step}</span></span>}
          </p>
          {editingGoalId === g.id && (
          <div className="mt-3 rounded-xl border border-cream-300 bg-cream-100 p-3">
            <div className="flex flex-wrap gap-2">
              <div className="flex min-h-[44px] flex-col justify-center text-sm font-medium text-ink">
                Area
                <AreaSelect value={g.area || ""} onChange={(e) => saveGoalArea(g, e.target.value)} label={`Area for ${g.title}`} placeholder="Choose an area…" className="mt-1" />
              </div>
              <label className="flex min-h-[44px] min-w-[200px] flex-1 flex-col justify-center text-sm font-medium text-ink">
                Next step
                <select
                  value={g.next_step || ""}
                  onChange={(e) => saveGoalNextStep(g, e.target.value)}
                  aria-label={`Next step for ${g.title}`}
                  disabled={linked.length === 0 && !g.next_step}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-cream-300 bg-white px-3 font-normal"
                >
                  {linked.length === 0 && !g.next_step && <option value="">No tasks linked yet</option>}
                  {!g.next_step && linked.length > 0 && <option value="">Choose the next step…</option>}
                  {nextStepIsFreeText && <optgroup label="Current"><option value={g.next_step}>{g.next_step}</option></optgroup>}
                  {current.length > 0 && (
                    <optgroup label="Current">
                      {current.map((t) => (<option key={t.id} value={t.title}>{t.title}</option>))}
                    </optgroup>
                  )}
                  {past.length > 0 && (
                    <optgroup label="Past — done">
                      {past.map((t) => (<option key={t.id} value={t.title}>✓ {t.title}</option>))}
                    </optgroup>
                  )}
                  {future.length > 0 && (
                    <optgroup label="Future — to do">
                      {future.map((t) => (<option key={t.id} value={t.title}>{t.title}</option>))}
                    </optgroup>
                  )}
                </select>
              </label>
            </div>
            {unlinked.length > 0 && (
              <label className="mt-3 flex min-h-[44px] flex-col justify-center text-sm font-medium text-ink">
                Link a task to this goal
                <select
                  value=""
                  onChange={(e) => { const t = tasks.find((x) => x.id === e.target.value); if (t) linkTaskToGoal(t, g.id); }}
                  aria-label={`Link a task to ${g.title}`}
                  className="mt-1 min-h-[44px] rounded-xl border border-cream-300 bg-white px-3 font-normal"
                >
                  <option value="">Choose a task…</option>
                  {unlinked.map((t) => (<option key={t.id} value={t.id}>{t.title}</option>))}
                </select>
              </label>
            )}
            <button type="button" onClick={() => setEditingGoalId(null)} className="mt-3 min-h-[44px] rounded-xl bg-sage-600 px-4 font-medium text-white hover:bg-sage-700">Done</button>
          </div>
          )}
        </article>
        );
      };
      return (
        <section key="goals" aria-labelledby="goals-heading" className="mt-7">
          <h2 id="goals-heading" className="text-lg font-semibold text-ink">Goals</h2>
          <h3 className="mt-4 text-base font-semibold text-ink">Long-term</h3>
          <div className="mt-2 space-y-3">
            {longGoals.length === 0 ? <p className="text-sm text-mutedink">No long-term goals yet — add one in Add below.</p> : longGoals.map((g, i) => goalCard(g, longGoals, i))}
          </div>
          <h3 className="mt-6 text-base font-semibold text-ink">Short-term</h3>
          <div className="mt-2 space-y-3">
            {shortGoals.length === 0 ? <p className="text-sm text-mutedink">No short-term goals yet — add one in Add below.</p> : shortGoals.map((g, i) => goalCard(g, shortGoals, i))}
          </div>
        </section>
      );
    }
    return null;
  }

  // Not signed in yet (and Supabase is configured): a calm
  // sign-in screen, not her data. Nothing below this point loads
  // or renders until there is a session.
  if (isSupabaseConfigured && !authReady) {
    return (
      <main className="mx-auto max-w-[1020px] px-4 pb-16 pt-5">
        <svg width="200" height="80" viewBox="0 0 200 80" role="img" aria-label="ease logo" className="block">
          <text x="8" y="58" className="logo-draw">ease</text>
        </svg>
        <p className="text-mutedink">Big days, bite-sized</p>
        <p className="mt-6 text-ink">Opening ease…</p>
      </main>
    );
  }
  if (isSupabaseConfigured && !user) {
    return (
      <main className="mx-auto max-w-[1020px] px-4 pb-16 pt-5">
        <svg width="200" height="80" viewBox="0 0 200 80" role="img" aria-label="ease logo" className="block">
          <text x="8" y="58" className="logo-draw">ease</text>
        </svg>
        <p className="text-mutedink">Big days, bite-sized</p>
        <div className="mt-8 max-w-[420px] rounded-card border border-cream-300 bg-white p-5 shadow-sm sm:p-6">
          <h1 className="text-lg font-semibold text-ink">Sign in to ease</h1>
          <p className="mt-2 text-sm text-mutedink">Your planner is private — sign in with Google to open it. No new password, just your Gmail.</p>
          <button type="button" onClick={handleSignIn} className="mt-4 flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-sage-600 px-5 font-medium text-white hover:bg-sage-700">
            Sign in with Google
          </button>
          {authError && (
            <p className="mt-3 text-sm font-medium text-[#a04a3e]" role="alert">{authError}</p>
          )}
          <p className="mt-4 text-xs text-mutedink">Only you can see your tasks, events, goals and notes.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-[1020px] px-4 pb-16 pt-5">
      <header>
        <svg width="200" height="80" viewBox="0 0 200 80" role="img" aria-label="ease logo" className="block">
          <text x="8" y="58" className="logo-draw">ease</text>
        </svg>
        <p className="text-mutedink">Big days, bite-sized</p>
        {isSupabaseConfigured && user && (
          <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-mutedink">
            <span>Signed in as <strong className="text-ink">{displayName}</strong></span>
            <button type="button" onClick={handleSignOut} className="min-h-[44px] rounded-full border border-cream-300 bg-white px-4 font-medium text-ink hover:bg-cream-200">Sign out</button>
          </p>
        )}
        {claimNotice && (
          <p className="mt-4 rounded-2xl border border-sage-200 bg-sage-50 p-3 text-sm text-ink" role="status">
            {claimNotice}
            <button type="button" onClick={() => setClaimNotice("")} className="ml-2 min-h-[44px] rounded-full px-3 font-medium underline">Dismiss</button>
          </p>
        )}
        {dbError && (
          <p className="mt-4 rounded-2xl border border-[#e0b3ab] bg-[#fbe9e5] p-3 text-sm text-ink" role="alert">
            {dbError}
            <button type="button" onClick={() => setDbError("")} className="ml-2 min-h-[44px] rounded-full px-3 font-medium underline">Dismiss</button>
          </p>
        )}
        {!isSupabaseConfigured && loaded && (
          <p className="mt-4 rounded-2xl border border-[#ead9a0] bg-[#fdf3d7] p-3 text-sm text-ink" role="note">
            Supabase isn&apos;t connected yet — your entries are saved on this
            device only for now. Add the Supabase URL and anon key in Vercel
            and run <code>supabase/schema.sql</code> to sync everywhere.
          </p>
        )}
      </header>

      {/* Calendar + tiles side by side: the calendar (wide, the focal
          point) on the left, the coloured life-area tiles in a
          vertical column on its right. On a phone there is no room
          for a side column, so the tiles sit below the calendar as
          a horizontal scroll row instead. */}
      <div className="mt-5 flex flex-col gap-4 lg:flex-row lg:items-start">
        <div className="min-w-0 flex-1">{renderModule("calendar")}</div>
        {/* Right-hand column: the coloured life-area tiles. Tasks
            follows the calendar + tiles block, below it. */}
        <div className="lg:w-80 lg:shrink-0">
        <nav aria-label="Life areas">
          <h2 className="mb-2 hidden text-sm font-semibold text-ink lg:block">Life areas</h2>
          <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0" role="tablist" aria-label="Filter by life area">
            {["All", ...AREA_IDS].map((a) => {
              const isAll = a === "All";
              const isActive = activeArea === a;
              return (
                <button
                  key={a}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveArea(a)}
                  className={cn(
                    "flex min-h-[44px] shrink-0 items-center gap-2 rounded-full border-2 px-4 text-sm font-medium text-ink lg:w-full lg:justify-start",
                    isActive ? "font-semibold" : "hover:bg-cream-200"
                  )}
                  style={{
                    backgroundColor: isAll ? (isActive ? "#e2eadd" : "#ffffff") : isActive ? areaSoft(a) : "#ffffff",
                    borderColor: isAll ? "#5f7f52" : areaColor(a),
                  }}
                >
                  {!isAll && (
                    <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: areaColor(a) }} aria-hidden="true" />
                  )}
                  {a}
                </button>
              );
            })}
          </div>
          <p className="mt-2 hidden text-xs text-mutedink lg:block">Tap a tile to filter the calendar, Today, tasks and goals.</p>
        </nav>
        </div>
      </div>

      {/* Sections after the calendar + tiles share the calendar's
          width: one shared page width, so the left and right edges
          line up all the way down. Today comes first, compact, then
          Tasks (60%) and Notes (40%) side by side; on a phone they
          stack, Tasks first. Goals, "Feeling extra productive?" and
          Add follow, full width. */}
      {renderModule("today")}

      <div className="mt-7 flex flex-col gap-6 lg:flex-row lg:items-start">
        <div className="min-w-0 lg:w-[60%]">{renderModule("tasks")}</div>
        <div className="min-w-0 lg:w-[40%]">{renderModule("notes")}</div>
      </div>

      {MODULES.filter((id) => id !== "calendar" && id !== "today" && id !== "tasks" && id !== "notes").map((id) => renderModule(id))}

      <footer className="mt-10 text-center text-sm text-mutedink">
        Ease — big days, bite-sized · Untangle your day, one small step at a time.
        <br />
        Built with Muse, Meta&apos;s personal AI agent.
      </footer>
    </main>
  );
}
