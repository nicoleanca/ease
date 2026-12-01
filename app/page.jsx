"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import { cn } from "../lib/utils";

/* ------------------------------------------------------------------ */
/* Ease v2 — Warm Minimal. Home page is modular: the MODULES array    */
/* below is the single source of truth for section order (after the    */
/* calendar, which is always first — it is the focal point). To       */
/* reorder, hide or customise a section later, edit that one array.   */
/* Order down the page: calendar + tiles together, then Tasks (60%)
   and Notes (40%) side by side, then Today, then Goals. Chores is
   NOT a module — it is a life-area tab (see AREAS), just like Work,
   Sport or Cora. Tapping it filters the whole page. */
const MODULES = ["calendar", "tasks", "notes", "today", "goals"];

const FREQUENCIES = [
  { id: "daily", label: "Daily" },
  { id: "weekly", label: "Weekly" },
  { id: "one-off", label: "One-off" },
];
const FREQUENCY_IDS = FREQUENCIES.map((f) => f.id);
const frequencyLabel = (id) => (FREQUENCIES.find((f) => f.id === id) || {}).label || "";

const AREAS = [
  { id: "Work", color: "#5f7f52", soft: "#e2eadd" },
  { id: "Sport", color: "#4a7a8c", soft: "#ddeaf0" },
  { id: "Creative", color: "#b06a8a", soft: "#f6e3ec" },
  { id: "Holiday", color: "#a5762e", soft: "#f5e9d3" },
  { id: "Personal events", color: "#7a6ab0", soft: "#e9e4f6" },
  { id: "Cora", color: "#3f8f6a", soft: "#dff0e7" },
  { id: "Birthdays", color: "#5b7fa8", soft: "#e0e9f2" },
  { id: "Chores", color: "#a15c3f", soft: "#f3e2d9" },
  // Other always goes last: it is the catch-all for tasks that fit
  // nowhere else, so it sits at the end of the tabs, not in the middle.
  { id: "Other", color: "#8a7f6d", soft: "#efe9dc" },
];
const AREA_IDS = AREAS.map((a) => a.id);
const areaColor = (id) => (AREAS.find((a) => a.id === id) || {}).color || "#6f675c";
const areaSoft = (id) => (AREAS.find((a) => a.id === id) || {}).soft || "#f3efe4";

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/* Day timeline: 06:00–23:00, one 56px row per hour. The timeline does
   NOT scroll: it shows only the hours that fit in its box, and up/down
   arrows move the visible window one hour at a time. On load, a day
   that is not today starts at 08:00; today starts with "now" about
   one third down the box, clamped to the 06:00–23:00 range. */
const TIMELINE_START_HOUR = 6;
const TIMELINE_END_HOUR = 23;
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
const RO_PUBLIC_HOLIDAY_NAMES = {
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
function publicHolidayName(iso) {
  return RO_PUBLIC_HOLIDAY_NAMES[iso] || null;
}

function timeToMinutes(t) {
  if (!t) return null;
  const [h, m] = String(t).split(":").map(Number);
  return h * 60 + (m || 0);
}
function minutesToTime(mins) {
  const h = String(Math.floor(mins / 60)).padStart(2, "0");
  const m = String(mins % 60).padStart(2, "0");
  return `${h}:${m}`;
}
/* Does this task fall on the given ISO date? One-off: its due date.
   Daily: every day from its due date onwards. Weekly: the same
   weekday, from its due date onwards. A task with no due date only
   shows on the day it was added / in the untimed list for Today. */
function taskOccursOn(t, iso) {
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
function isTaskDoneOn(t, iso) {
  if ((t.recurrence || "one-off") === "one-off") return !!t.done;
  return Array.isArray(t.done_dates) && t.done_dates.includes(iso);
}
/* Lay out timed items so overlapping ones sit side by side instead
   of hiding behind each other. Returns {item, col, cols, top, height}. */
function layoutTimedItems(items, startHour = TIMELINE_START_HOUR) {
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

const REWARDS = [
  "walk Cora",
  "make a cup of tea",
  "stretch for five minutes",
  "step outside for some fresh air",
  "listen to one favourite song",
];

function toISODate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function mondayOfWeek(d) {
  const copy = new Date(d);
  const dow = (copy.getDay() + 6) % 7; // Monday = 0
  copy.setDate(copy.getDate() - dow);
  copy.setHours(0, 0, 0, 0);
  return copy;
}
function addDays(d, n) {
  const c = new Date(d);
  c.setDate(c.getDate() + n);
  return c;
}
function isWeekday(d) {
  const g = d.getDay();
  return g >= 1 && g <= 5;
}
function loadLocal(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}
function saveLocal(key, value) {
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
function sampleTasks() {
  return [
    { id: "t-sample-morning", title: "Walk Cora (morning)", done: false, due_date: "2026-12-07", area: "Cora", start_time: "08:00", duration_minutes: 15, recurrence: "daily", frequency: "daily", follow_up: "Feed Cora", sort_order: 10, is_sample: true },
    { id: "t-sample-evening", title: "Walk Cora (evening)", done: false, due_date: "2026-12-07", area: "Cora", start_time: "18:30", duration_minutes: 30, recurrence: "daily", frequency: "daily", follow_up: "Feed Cora", sort_order: 20, is_sample: true },
    { id: "t-sample-checkin", title: "Check in for BA878", done: false, due_date: "2026-12-05", area: "Holiday", start_time: "18:50", duration_minutes: 15, recurrence: "one-off", frequency: "one-off", follow_up: null, sort_order: 30, is_sample: true },
  ];
}
function sampleEvents() {
  return [
    // London trip: a multi-day, all-day Holiday event, 27 Nov – 6 Dec.
    { id: "e-sample-london", title: "London", day: "2026-11-27", end_day: "2026-12-06", start_time: null, end_time: null, area: "Holiday", is_sample: true },
    // Flight home: BA878, Sun 6 Dec, LHR Terminal 3 → Bucharest (OTP),
    // departing 18:50 London time, arriving 00:05 Mon 7 Dec local time.
    { id: "e-sample-flight", title: "BA878 · London Heathrow → Bucharest", day: "2026-12-06", start_time: "18:50", end_time: null, notes: "Terminal 3. Arrives 00:05 Mon 7 Dec, Bucharest (OTP).", area: "Holiday", is_sample: true },
  ];
}

const SAMPLE_GOALS = [
  { id: "g1", title: "Creative atelier", description: "Pottery, painting, embroidery, bead bracelets, keychains and tiles — a calm space away from corporate stress.", progress: 10, next_step: "Book one pottery session for myself", area: "Creative", term: "long-term" },
  { id: "g2", title: "Psychology degree", description: "A psychology bachelor's (licență) in Bucharest, IFR, at Spiru Haret or Titu Maiorescu — and work with children one day.", progress: 5, next_step: "Compare the IFR timetables for Spiru Haret and Titu Maiorescu", area: "Personal events", term: "long-term" },
  { id: "g3", title: "Apartment", description: "My own apartment in Bucharest: reorganising, redecorating, keeping it tidy, and general household chores.", progress: 20, next_step: "Turn the balcony into a creative space", area: "Chores", term: "long-term" },
  { id: "g4", title: "Product Owner / Project Manager", description: "Move from engineering into a delivery / product role.", progress: 30, next_step: "Add one GenO Scrum Master story to the CV", area: "Work", term: "long-term" },
];

function normaliseGoal(g) {
  // Every goal belongs to one life-area tile, just like a task.
  // A goal with no (or an unknown) area keeps area null so the UI
  // can flag it as "Needs an area" instead of silently filing it
  // somewhere; it only shows under All.
  return {
    ...g,
    area: AREA_IDS.includes(g.area) ? g.area : null,
    term: g.term === "short-term" ? "short-term" : "long-term",
  };
}
function normaliseTask(t) {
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
  };
}
/* A free note: a short title + a line or two of text. Not tied to
   a day — just a note. Area is optional; a note with an area shows
   under its tile, a note without one only under All. */
function normaliseNote(n) {
  return {
    ...n,
    title: n.title ? String(n.title) : "",
    content: n.content ? String(n.content) : "",
    area: AREA_IDS.includes(n.area) ? n.area : null,
  };
}
function normaliseEvent(e) {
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
function eventOccursOn(e, iso) {
  if (e.is_birthday) return isBirthdayOn(e, iso);
  if (e.end_day) return iso >= e.day && iso <= e.end_day;
  return e.day === iso;
}
/* All-day events: no start time (and not a birthday, which gets its
   own 🎂 chip). Shown as a solid bar across the top of the day,
   Outlook all-day-meeting style — e.g. the "London" holiday. */
function isAllDayEvent(e) {
  return !e.is_birthday && !e.start_time;
}
/* The all-day bars for one day, in display order: the public holiday
   first ("Romanian National Day — public holiday"), then all-day
   events (e.g. "London"). */
function allDayBarsForDay(events, iso) {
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
function isBirthdayOn(e, iso) {
  if (!e.is_birthday || !e.day) return false;
  return e.day.slice(5) === iso.slice(5);
}
// Next occurrence of a birthday (this year, or next year if it passed).
function nextBirthdayDate(e) {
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
  const [calendarView, setCalendarView] = useState("today");
  const [monthOffset, setMonthOffset] = useState(0);
  const [activeArea, setActiveArea] = useState("All");
  const [tasks, setTasks] = useState([]);
  const [events, setEvents] = useState([]);
  const [goals, setGoals] = useState([]);
  // `notes` is the per-day "How the day went" map (day -> text) used
  // by the Today tile. `noteList` is the free Notes section: short
  // notes, not tied to a day.
  const [notes, setNotes] = useState({});
  const [noteList, setNoteList] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [reward, setReward] = useState(null);
  // Notes section: adding + editing in place.
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [noteArea, setNoteArea] = useState("");
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [editingNoteTitle, setEditingNoteTitle] = useState("");
  const [editingNoteContent, setEditingNoteContent] = useState("");
  const [editingNoteArea, setEditingNoteArea] = useState("");
  // Fuller edit panel for one task row: time, area, duration,
  // follow-on, due date.
  const [fullEditKey, setFullEditKey] = useState(null);
  const [fullEditDate, setFullEditDate] = useState("");
  const [fullEditTime, setFullEditTime] = useState("");
  const [fullEditDuration, setFullEditDuration] = useState("30");
  const [fullEditArea, setFullEditArea] = useState("");
  const [fullEditFollowUp, setFullEditFollowUp] = useState("");

  const [taskInput, setTaskInput] = useState("");
  const [taskDate, setTaskDate] = useState(todayISO);
  // Area is required for every task — no uncategorised tasks. It defaults
  // to the currently selected tab (see the effect below); on "All" the
  // user must pick one in the form.
  const [taskArea, setTaskArea] = useState("");
  const [taskRepeat, setTaskRepeat] = useState("one-off");
  const [taskTime, setTaskTime] = useState("");
  const [taskDuration, setTaskDuration] = useState("30");
  const [taskFollowUp, setTaskFollowUp] = useState("");
  const [taskError, setTaskError] = useState("");
  // Tasks: inline editing, the "+" add row, drag-to-reorder.
  const [editingKey, setEditingKey] = useState(null);
  const [editingText, setEditingText] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [postItInput, setPostItInput] = useState("");
  const [postItArea, setPostItArea] = useState("");
  const [postItError, setPostItError] = useState("");
  const [dragKey, setDragKey] = useState(null);
  const [dragOverKey, setDragOverKey] = useState(null);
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
  const [goalTerm, setGoalTerm] = useState("long-term");

  // Default the add-task and add-goal areas to the selected tile
  // (blank on "All").
  useEffect(() => {
    setGoalArea(activeArea === "All" ? "" : activeArea);
    setGoalError("");
  }, [activeArea]);
  // Notes area is optional, but defaults to the tile open at the time.
  useEffect(() => {
    setNoteArea(activeArea === "All" ? "" : activeArea);
  }, [activeArea]);
  useEffect(() => {
    if (addOpen) setPostItArea(activeArea === "All" ? "" : activeArea);
  }, [activeArea, addOpen]);

  // Default the add-task area to the selected tab (blank on "All").
  useEffect(() => {
    setTaskArea(activeArea === "All" ? "" : activeArea);
    setTaskError("");
  }, [activeArea]);

  /* ---------- load ---------- */
  useEffect(() => {
    async function load() {
      if (isSupabaseConfigured) {
        const [t, e, g, n] = await Promise.all([
          supabase.from("tasks").select("*").order("created_at"),
          supabase.from("events").select("*").order("start_time"),
          supabase.from("goals").select("*").order("created_at"),
          supabase.from("notes").select("*"),
        ]);
        if (t.data) setTasks(t.data.map(normaliseTask));
        if (e.data) setEvents(e.data.map(normaliseEvent));
        if (g.data) setGoals(g.data.map(normaliseGoal));
        if (n.data) {
          // The notes table holds two things: per-day notes (a day,
          // no title — the Today tile's "How the day went") and free
          // notes (a title, no day — the Notes section).
          const map = {};
          const list = [];
          n.data.forEach((row) => {
            if (row.title) list.push(normaliseNote(row));
            else if (row.day) map[row.day] = row.content;
          });
          setNotes(map);
          setNoteList(list);
        }
      } else {
        setTasks(loadLocal("ease-tasks", sampleTasks()).map(normaliseTask));
        setEvents(loadLocal("ease-events", sampleEvents()).map(normaliseEvent));
        setGoals(loadLocal("ease-goals", SAMPLE_GOALS).map(normaliseGoal));
        setNotes(loadLocal("ease-notes", {}));
        setNoteList(loadLocal("ease-note-list", []).map(normaliseNote));
      }
      setLoaded(true);
    }
    load();
  }, []);

  useEffect(() => { if (loaded && !isSupabaseConfigured) saveLocal("ease-tasks", tasks); }, [tasks, loaded]);
  useEffect(() => { if (loaded && !isSupabaseConfigured) saveLocal("ease-events", events); }, [events, loaded]);
  useEffect(() => { if (loaded && !isSupabaseConfigured) saveLocal("ease-goals", goals); }, [goals, loaded]);
  useEffect(() => { if (loaded && !isSupabaseConfigured) saveLocal("ease-notes", notes); }, [notes, loaded]);
  useEffect(() => { if (loaded && !isSupabaseConfigured) saveLocal("ease-note-list", noteList); }, [noteList, loaded]);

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
  // Upcoming birthdays, soonest first (next occurrence of each one).
  const upcomingBirthdays = useMemo(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return events
      .filter((e) => e.is_birthday)
      .map((e) => ({ event: e, next: nextBirthdayDate(e) }))
      .filter((x) => x.next)
      .sort((a, b) => a.next - b.next)
      .slice(0, 5)
      .map(({ event, next }) => ({
        event,
        nextISO: toISODate(next),
        daysAway: Math.round((next - today) / (24 * 60 * 60 * 1000)),
        label: next.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "long" }),
      }));
  }, [events]);
  const birthdaysToday = upcomingBirthdays.filter((b) => b.daysAway === 0);
  // Chores are tasks with area "Chores", so they show up here like any
  // other task when the Chores tab (or All) is selected. Recurring
  // tasks (e.g. walking Cora twice a day) appear on every day they fall.
  const dayTasks = tasks.filter((t) => taskOccursOn(t, selectedDay) && inArea(t.area));
  const timedDayTasks = dayTasks.filter((t) => t.start_time);
  const untimedDayTasks = dayTasks.filter((t) => !t.start_time);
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
    return layoutTimedItems(items);
  }, [dayEvents, timedDayTasks, selectedDay]);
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
  const untimedDayEvents = dayEvents.filter((e) => !e.is_birthday && !e.start_time);
  const filteredGoals = goals.filter((g) => inArea(g.area));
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
  const dayNote = notes[selectedDay] || "";
  const firstGoal = filteredGoals[0];

  // Areas present on a given day (for the colour-coded dots).
  // Birthdays count on their month/day in any year, not just the stored year.
  const areasForDay = (iso) => {
    const set = new Set();
    events.forEach((e) => { if (eventOccursOn(e, iso)) set.add(e.area); });
    tasks.forEach((t) => { if (taskOccursOn(t, iso)) set.add(t.area); });
    const d = new Date(`${iso}T12:00:00`);
    if (isWeekday(d)) set.add("Work");
    return [...set].filter((a) => AREA_IDS.includes(a));
  };
  const hasBirthdayOn = (iso) => events.some((e) => isBirthdayOn(e, iso));

  // Today progress + streak (Atomic Habits: small wins, visible progress).
  const doneToday = dayTasks.filter((t) => isTaskDoneOn(t, selectedDay)).length;
  const totalToday = dayTasks.length;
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

  /* ---------- Supabase helpers (area/term columns may not exist yet on a
     live DB that hasn't run the new migration — retry without them) ------ */
  async function insertRow(table, row) {
    const { data, error } = await supabase.from(table).insert(row).select().single();
    if (!error) return data;
    const stripped = { ...row };
    delete stripped.area;
    delete stripped.term;
    delete stripped.title;
    delete stripped.is_chore;
    delete stripped.is_birthday;
    delete stripped.end_day;
    delete stripped.frequency;
    delete stripped.recurrence;
    delete stripped.start_time;
    delete stripped.done_dates;
    delete stripped.duration_minutes;
    delete stripped.follow_up;
    delete stripped.sort_order;
    const retry = await supabase.from(table).insert(stripped).select().single();
    return retry.data || null;
  }

  /* ---------- actions ---------- */
  async function addTask(e) {
    e.preventDefault();
    const title = taskInput.trim();
    if (!title) return;
    if (!taskArea) {
      setTaskError("Please choose an area for this task — every task belongs to Work, Sport, Creative, Holiday, Personal events, Cora, Birthdays, Chores or Other.");
      return;
    }
    setTaskError("");
    const row = {
      title,
      done: false,
      due_date: taskDate,
      area: taskArea,
      // Time is optional: with a time the task shows on the day timeline
      // at that time; without one it stays an untimed to-do. Repeat is
      // one field for every task (chores included): one-off / daily /
      // weekly. `frequency` is kept as the same value for chores.
      start_time: taskTime || null,
      recurrence: taskRepeat,
      frequency: taskRepeat,
      duration_minutes: taskTime && taskDuration ? Number(taskDuration) : null,
      follow_up: taskFollowUp.trim() || null,
      sort_order: tasks.reduce((m, t) => Math.max(m, t.sort_order ?? 0), 0) + 10,
      ...(taskArea === "Chores" ? { is_chore: true } : {}),
    };
    if (isSupabaseConfigured) {
      const data = await insertRow("tasks", row);
      if (data) setTasks((prev) => [...prev, normaliseTask(data)]);
    } else {
      setTasks((prev) => [...prev, normaliseTask({ ...row, id: `t-${Date.now()}` })]);
    }
    setTaskInput("");
    setTaskTime("");
    setTaskRepeat("one-off");
    setTaskDuration("30");
    setTaskFollowUp("");
  }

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
      if (isSupabaseConfigured) {
        await supabase.from("tasks").update({ done_dates: doneDates }).eq("id", task.id);
      }
    } else {
      next = { ...task, done: !task.done };
      if (isSupabaseConfigured) {
        await supabase.from("tasks").update({ done: next.done }).eq("id", task.id);
      }
    }
    setTasks((prev) => prev.map((t) => (t.id === task.id ? next : t)));
    // Atomic Habits: reward the bite-sized win straight away.
    if (!currentlyDone) {
      setReward(REWARDS[Math.floor(Math.random() * REWARDS.length)]);
    }
  }

  async function deleteTask(task) {
    setTasks((prev) => prev.filter((t) => t.id !== task.id));
    if (isSupabaseConfigured) {
      await supabase.from("tasks").delete().eq("id", task.id);
    }
  }

  // Post-it: edit a task's title right on the row.
  async function saveTaskTitle(task, newTitle) {
    const title = newTitle.trim();
    setEditingKey(null);
    if (!title || title === task.title) return;
    const next = { ...task, title };
    setTasks((prev) => prev.map((t) => (t.id === task.id ? next : t)));
    if (isSupabaseConfigured) {
      await supabase.from("tasks").update({ title }).eq("id", task.id);
    }
  }

  // Fuller edit panel for one task row: due date, time, duration,
  // area and follow-on. Saving updates the task itself (so a
  // recurring task's details change on every day it falls on).
  async function saveFullEdit(task) {
    const next = {
      ...task,
      due_date: fullEditDate || task.due_date,
      start_time: fullEditTime || null,
      duration_minutes: fullEditTime ? Number(fullEditDuration) : null,
      area: fullEditArea || task.area,
      is_chore: fullEditArea === "Chores",
      follow_up: fullEditFollowUp.trim() || null,
    };
    setFullEditKey(null);
    setTasks((prev) => prev.map((t) => (t.id === task.id ? normaliseTask(next) : t)));
    if (isSupabaseConfigured) {
      await supabase.from("tasks").update({
        due_date: next.due_date,
        start_time: next.start_time,
        duration_minutes: next.duration_minutes,
        area: next.area,
        is_chore: next.is_chore,
        follow_up: next.follow_up,
      }).eq("id", task.id);
    }
  }

  // Post-it: the "+" row adds a task for the selected day.
  async function addPostItTask(e) {
    e.preventDefault();
    const title = postItInput.trim();
    if (!title) return;
    if (!postItArea) {
      setPostItError("Choose an area.");
      return;
    }
    setPostItError("");
    const row = {
      title,
      done: false,
      due_date: selectedDay,
      area: postItArea,
      start_time: null,
      recurrence: "one-off",
      frequency: "one-off",
      duration_minutes: null,
      follow_up: null,
      sort_order: tasks.reduce((m, t) => Math.max(m, t.sort_order ?? 0), 0) + 10,
      ...(postItArea === "Chores" ? { is_chore: true } : {}),
    };
    if (isSupabaseConfigured) {
      const data = await insertRow("tasks", row);
      if (data) setTasks((prev) => [...prev, normaliseTask(data)]);
    } else {
      setTasks((prev) => [...prev, normaliseTask({ ...row, id: `t-${Date.now()}` })]);
    }
    setPostItInput("");
    setAddOpen(false);
  }

  // Post-it: reorder within one day's group (drag-and-drop, or the
  // ↑ / ↓ buttons). The new order is saved as sort_order per task.
  async function persistTaskOrder(orderMap) {
    setTasks((prev) => prev.map((t) => (orderMap[t.id] !== undefined ? { ...t, sort_order: orderMap[t.id] } : t)));
    if (isSupabaseConfigured) {
      await Promise.all(
        Object.entries(orderMap).map(([id, sort_order]) =>
          supabase.from("tasks").update({ sort_order }).eq("id", id)
        )
      );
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

  async function addEvent(e) {
    e.preventDefault();
    const title = eventTitle.trim();
    if (!title) return;
    const row = {
      title,
      day: selectedDay,
      start_time: eventTime || null,
      end_time: eventEndTime || null,
      area: eventArea,
      // An event filed under Birthdays is a birthday, so it recurs yearly.
      ...(eventArea === "Birthdays" ? { is_birthday: true } : {}),
    };
    if (isSupabaseConfigured) {
      const data = await insertRow("events", row);
      if (data) setEvents((prev) => [...prev, normaliseEvent(data)]);
    } else {
      setEvents((prev) => [...prev, { ...row, id: `e-${Date.now()}` }]);
    }
    setEventTitle("");
    setEventTime("");
    setEventEndTime("");
  }

  // Add a loved one's birthday: name + date. Only the day and month
  // recur, every year — the year entered is just the date it was added
  // with, so any year works (use the birth year if you know it).
  async function addBirthday(e) {
    e.preventDefault();
    const name = birthdayName.trim();
    if (!name || !birthdayDate) return;
    const row = { title: name, day: birthdayDate, start_time: null, area: "Birthdays", is_birthday: true };
    if (isSupabaseConfigured) {
      const data = await insertRow("events", row);
      if (data) setEvents((prev) => [...prev, normaliseEvent(data)]);
    } else {
      setEvents((prev) => [...prev, { ...row, id: `e-${Date.now()}` }]);
    }
    setBirthdayName("");
    setBirthdayDate("");
  }

  async function deleteEvent(event) {
    setEvents((prev) => prev.filter((x) => x.id !== event.id));
    if (isSupabaseConfigured) {
      await supabase.from("events").delete().eq("id", event.id);
    }
  }

  async function addGoal(e) {
    e.preventDefault();
    const title = goalTitle.trim();
    if (!title) return;
    if (!goalArea) {
      setGoalError("Choose an area.");
      return;
    }
    setGoalError("");
    const row = { title, description: "", progress: 0, next_step: goalNextStep.trim() || null, area: goalArea, term: goalTerm };
    if (isSupabaseConfigured) {
      const data = await insertRow("goals", row);
      if (data) setGoals((prev) => [...prev, normaliseGoal(data)]);
    } else {
      setGoals((prev) => [...prev, { ...row, id: `g-${Date.now()}` }]);
    }
    setGoalTitle("");
    setGoalNextStep("");
  }

  async function setGoalProgress(goal, progress) {
    const next = { ...goal, progress };
    setGoals((prev) => prev.map((g) => (g.id === goal.id ? next : g)));
    if (isSupabaseConfigured) {
      await supabase.from("goals").update({ progress }).eq("id", goal.id);
    }
  }

  async function saveNote(content) {
    setNotes((prev) => ({ ...prev, [selectedDay]: content }));
    if (isSupabaseConfigured) {
      await supabase.from("notes").upsert({ day: selectedDay, content }, { onConflict: "day" });
    }
  }

  /* ---------- Notes section: short notes, not tied to a day ------- */
  async function addNote(e) {
    e.preventDefault();
    const title = noteTitle.trim();
    const content = noteContent.trim();
    if (!title && !content) return;
    const row = { title: title || null, content, area: noteArea || null, day: null };
    const tempId = `n-${Date.now()}`;
    setNoteList((prev) => [...prev, normaliseNote({ ...row, id: tempId })]);
    setNoteTitle("");
    setNoteContent("");
    setNoteArea(activeArea === "All" ? "" : activeArea);
    if (isSupabaseConfigured) {
      const data = await insertRow("notes", row);
      if (data) setNoteList((prev) => prev.map((n) => (n.id === tempId ? normaliseNote(data) : n)));
    }
  }

  async function saveNoteItem(note) {
    const title = editingNoteTitle.trim();
    const content = editingNoteContent.trim();
    const area = editingNoteArea || null;
    setEditingNoteId(null);
    if (!title && !content) return;
    if (title === note.title && content === note.content && area === note.area) return;
    const next = { ...note, title, content, area };
    setNoteList((prev) => prev.map((n) => (n.id === note.id ? next : n)));
    if (isSupabaseConfigured) {
      await supabase.from("notes").update({ title, content, area }).eq("id", note.id);
    }
  }

  async function deleteNoteItem(note) {
    setNoteList((prev) => prev.filter((n) => n.id !== note.id));
    if (isSupabaseConfigured) {
      await supabase.from("notes").delete().eq("id", note.id);
    }
  }

  // Notes — titled only "Notes". A short title + a line or two of
  // text, not tied to a day. Tap the text to edit it in place, × to
  // delete it. An area is optional; a note with an area shows under
  // its tile, one without only under All.
  function renderNotes() {
    const visibleNotes = noteList.filter((n) => activeArea === "All" || n.area === activeArea);
    return (
      <section aria-labelledby="notes-heading">
        <h2 id="notes-heading" className="text-lg font-semibold text-ink">Notes</h2>
        <div className="mt-3 rounded-card border border-cream-300 bg-white p-4 shadow-sm sm:p-5">
          {visibleNotes.length === 0 ? (
            <p className="text-sm text-mutedink">No notes yet — add one below.</p>
          ) : (
            <ul className="list-none p-0">
              {visibleNotes.map((n) => {
                const editing = editingNoteId === n.id;
                return (
                  <li key={n.id} className="group flex min-h-[44px] items-start gap-2 border-b border-cream-200 py-2 last:border-0" style={{ borderLeft: n.area ? `4px solid ${areaColor(n.area)}` : undefined, paddingLeft: n.area ? "8px" : undefined }}>
                    {editing ? (
                      <div className="min-w-0 flex-1">
                        <label htmlFor={`note-title-${n.id}`} className="sr-only">Note title</label>
                        <input id={`note-title-${n.id}`} autoFocus type="text" value={editingNoteTitle} onChange={(e) => setEditingNoteTitle(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") setEditingNoteId(null); }} placeholder="Title" className="min-h-[44px] w-full rounded-lg border border-cream-300 bg-white px-2" />
                        <label htmlFor={`note-content-${n.id}`} className="sr-only">Note text</label>
                        <textarea id={`note-content-${n.id}`} value={editingNoteContent} onChange={(e) => setEditingNoteContent(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") setEditingNoteId(null); }} placeholder="A line or two…" className="mt-2 min-h-[64px] w-full rounded-lg border border-cream-300 bg-white px-2 py-2" />
                        <label htmlFor={`note-area-${n.id}`} className="sr-only">Note area</label>
                        <select id={`note-area-${n.id}`} value={editingNoteArea} onChange={(e) => setEditingNoteArea(e.target.value)} className="mt-2 min-h-[44px] rounded-lg border border-cream-300 bg-white px-2">
                          <option value="">No area</option>
                          {AREAS.map((a) => (<option key={a.id} value={a.id}>{a.id}</option>))}
                        </select>
                        <span className="mt-2 flex gap-2">
                          <button type="button" onClick={() => saveNoteItem(n)} className="min-h-[44px] rounded-xl bg-sage-600 px-4 font-medium text-white hover:bg-sage-700">Save</button>
                          <button type="button" onClick={() => setEditingNoteId(null)} className="min-h-[44px] rounded-xl border border-cream-300 bg-white px-4 font-medium text-ink">Cancel</button>
                        </span>
                      </div>
                    ) : (
                      <button type="button" onClick={() => { setEditingNoteId(n.id); setEditingNoteTitle(n.title); setEditingNoteContent(n.content); setEditingNoteArea(n.area || ""); }} aria-label={`Edit note ${n.title || "untitled"}`} className="min-w-0 flex-1 rounded-lg px-1 py-1 text-left">
                        {n.title && <span className="block font-medium text-ink">{n.title}</span>}
                        {n.content && <span className="block text-sm text-mutedink">{n.content}</span>}
                        {n.area && <span className="mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-medium" style={{ backgroundColor: areaSoft(n.area), color: "#2b2620" }}>{n.area}</span>}
                      </button>
                    )}
                    {/* Edit and delete only show on hover or keyboard
                        focus, and always on touch devices — like Tasks. */}
                    <span className="row-actions flex shrink-0 items-center opacity-0 group-hover:opacity-100 group-focus-within:opacity-100">
                      {!editing && (
                        <button type="button" onClick={() => { setEditingNoteId(n.id); setEditingNoteTitle(n.title); setEditingNoteContent(n.content); setEditingNoteArea(n.area || ""); }} aria-label={`Edit note ${n.title || "untitled"}`} title="Edit note" className="flex min-h-[44px] w-8 items-center justify-center rounded-full text-lg text-mutedink">✎</button>
                      )}
                      <button type="button" onClick={() => deleteNoteItem(n)} aria-label={`Delete note ${n.title || "untitled"}`} className="flex min-h-[44px] w-8 shrink-0 items-center justify-center rounded-full text-lg text-[#a04a3e]">×</button>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          <form onSubmit={addNote} className="mt-3 flex flex-col gap-2">
            <label htmlFor="note-title" className="sr-only">Note title</label>
            <input id="note-title" type="text" value={noteTitle} onChange={(e) => setNoteTitle(e.target.value)} placeholder="Title" className="min-h-[44px] w-full rounded-xl border border-cream-300 bg-white px-3" />
            <label htmlFor="note-content" className="sr-only">Note text</label>
            <textarea id="note-content" value={noteContent} onChange={(e) => setNoteContent(e.target.value)} placeholder="A line or two…" className="min-h-[64px] w-full rounded-xl border border-cream-300 bg-white px-3 py-2" />
            <span className="flex flex-wrap gap-2">
              <label htmlFor="note-area" className="sr-only">Note area (optional)</label>
              <select id="note-area" value={noteArea} onChange={(e) => setNoteArea(e.target.value)} className="min-h-[44px] rounded-xl border border-cream-300 bg-white px-3">
                <option value="">No area</option>
                {AREAS.map((a) => (<option key={a.id} value={a.id}>{a.id}</option>))}
              </select>
              <button type="submit" className="min-h-[44px] rounded-xl bg-sage-600 px-4 font-medium text-white hover:bg-sage-700">Add note</button>
            </span>
          </form>
        </div>
      </section>
    );
  }

  function goToToday() {
    setWeekOffset(0);
    setMonthOffset(0);
    setSelectedDay(todayISO);
  }

  /* ---------- day timeline: no scroll, arrows move the window ----- */
  // The timeline shows only the hours that fit in its box. How many
  // fit is measured from the box itself (ResizeObserver), so a phone
  // and a laptop show different windows. Up/down arrows move the
  // window one hour at a time; the window never scrolls.
  const timelineRef = useRef(null);
  const [visibleHours, setVisibleHours] = useState(8);
  const [timelineStartHour, setTimelineStartHour] = useState(8);
  const timelineMovedRef = useRef(false);
  // A new day resets the window — the user hasn't moved it yet.
  useEffect(() => { timelineMovedRef.current = false; }, [selectedDay]);
  // Measure how many whole hours fit in the box.
  useEffect(() => {
    const el = timelineRef.current;
    if (!el) return;
    const update = () => setVisibleHours(Math.max(4, Math.min(TIMELINE_END_HOUR - TIMELINE_START_HOUR + 1, Math.floor(el.clientHeight / HOUR_PX) || 8)));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const timelineMaxStart = TIMELINE_END_HOUR - visibleHours + 1;
  const clampStartHour = (h) => Math.max(TIMELINE_START_HOUR, Math.min(timelineMaxStart, h));
  // Choose the window on load / day change, unless the user moved it.
  // Not today: start at 08:00. Today: "now" sits about one third down
  // the box (start = now − visibleHours/3), clamped to 06:00–23:00.
  useEffect(() => {
    if (timelineMovedRef.current) return;
    let start = 8;
    if (isToday) {
      const nowH = new Date().getHours() + new Date().getMinutes() / 60;
      start = Math.floor(nowH - visibleHours / 3);
    }
    setTimelineStartHour(clampStartHour(start));
  }, [selectedDay, isToday, calendarView, visibleHours]);
  const shiftTimeline = (delta) => {
    timelineMovedRef.current = true;
    setTimelineStartHour((s) => clampStartHour(s + delta));
  };
  // Re-centre the window (used by the Today toggle): 08:00 by default,
  // or "now" about one third down the box when it is today.
  const resetTimelineWindow = () => {
    timelineMovedRef.current = false;
    let start = 8;
    if (isToday) {
      const nowH = new Date().getHours() + new Date().getMinutes() / 60;
      start = Math.floor(nowH - visibleHours / 3);
    }
    setTimelineStartHour(clampStartHour(start));
  };
  const visibleTimelineHours = Array.from({ length: visibleHours }, (_, i) => timelineStartHour + i);
  const timelineEndHour = timelineStartHour + visibleHours;
  // Timed items, clipped to the visible window (layoutTimedItems gives
  // tops relative to 06:00, so shift them by the window start).
  const visibleTimedItems = timedItems
    .map((it) => {
      const top = it.top - (timelineStartHour - TIMELINE_START_HOUR) * HOUR_PX;
      const clippedTop = Math.max(0, top);
      const clippedHeight = Math.min(it.height - Math.max(0, -top), visibleHours * HOUR_PX - clippedTop);
      return { ...it, top: clippedTop, height: Math.max(24, clippedHeight) };
    })
    .filter((it) => it.top < visibleHours * HOUR_PX && it.top + it.height > 0);
  // Work line, clipped to the visible window.
  const workLineTop = Math.max(0, (9 - timelineStartHour) * HOUR_PX);
  const workLineHeight = Math.max(0, (Math.min(18, timelineEndHour) - Math.max(9, timelineStartHour)) * HOUR_PX);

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
    const row = ({ task: t, iso: d }, dayKeys) => {
      const key = `${t.id}-${d}`;
      const done = isTaskDoneOn(t, d);
      const editing = editingKey === key;
      const fullEditing = fullEditKey === key;
      const idx = dayKeys.indexOf(key);
      return (
        <li
          key={key}
          draggable={!editing && !fullEditing}
          onDragStart={(e) => { setDragKey(key); e.dataTransfer.effectAllowed = "move"; }}
          onDragEnd={() => { setDragKey(null); setDragOverKey(null); }}
          onDragOver={(e) => { e.preventDefault(); if (dragKey && dragKey !== key) setDragOverKey(key); }}
          onDrop={(e) => { e.preventDefault(); if (dragKey) moveTaskInDay(d, dragKey, key); setDragKey(null); setDragOverKey(null); }}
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
            className="row-actions flex min-h-[44px] w-6 shrink-0 cursor-grab touch-none items-center justify-center text-lg text-mutedink opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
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
              handle, reorder, edit and delete controls appear on
              hover or keyboard focus, and always on touch devices
              (no hover there). Cleaner by default, still reachable. */}
          <span className="row-actions flex shrink-0 items-center opacity-0 group-hover:opacity-100 group-focus-within:opacity-100">
            <button type="button" onClick={() => moveTaskInDay(d, key, dayKeys[idx - 1] ?? null)} disabled={idx <= 0} aria-label={`Move ${t.title} up`} className="flex min-h-[44px] w-8 items-center justify-center rounded-full text-lg text-mutedink disabled:opacity-30">↑</button>
            <button type="button" onClick={() => { const next = dayKeys[idx + 1]; if (next) moveTaskInDay(d, key, dayKeys[idx + 2] ?? null); }} disabled={idx < 0 || idx >= dayKeys.length - 1} aria-label={`Move ${t.title} down`} className="flex min-h-[44px] w-8 items-center justify-center rounded-full text-lg text-mutedink disabled:opacity-30">↓</button>
            <button
              type="button"
              onClick={() => {
                setFullEditKey(key);
                setFullEditDate(t.due_date || "");
                setFullEditTime(t.start_time || "");
                setFullEditDuration(String(t.duration_minutes || 30));
                setFullEditArea(t.area || "");
                setFullEditFollowUp(t.follow_up || "");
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
                <label className="flex min-h-[44px] flex-col justify-center text-sm font-medium text-ink">
                  Area
                  <select value={fullEditArea} onChange={(e) => setFullEditArea(e.target.value)} aria-label={`Area for ${t.title}`} className="mt-1 min-h-[44px] rounded-xl border border-cream-300 bg-white px-3 font-normal">
                    {AREAS.map((a) => (<option key={a.id} value={a.id}>{a.id}</option>))}
                  </select>
                </label>
                <label className="flex min-h-[44px] flex-col justify-center text-sm font-medium text-ink">
                  Then
                  <input type="text" value={fullEditFollowUp} onChange={(e) => setFullEditFollowUp(e.target.value)} placeholder="e.g. Feed Cora" aria-label={`Follow-on for ${t.title}`} className="mt-1 min-h-[44px] min-w-[120px] rounded-xl border border-cream-300 bg-white px-3 font-normal" />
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
              <label htmlFor="postit-task" className="sr-only">New task</label>
              <input id="postit-task" autoFocus type="text" value={postItInput} onChange={(e) => setPostItInput(e.target.value)} placeholder="New task…" className="min-h-[44px] min-w-[120px] flex-1 rounded-lg border border-cream-300 bg-white px-2" />
              <label htmlFor="postit-area" className="sr-only">Area</label>
              <select id="postit-area" value={postItArea} onChange={(e) => { setPostItArea(e.target.value); setPostItError(""); }} required className="min-h-[44px] rounded-lg border border-cream-300 bg-white px-2">
                <option value="">Area…</option>
                {AREAS.map((a) => (<option key={a.id} value={a.id}>{a.id}</option>))}
              </select>
              <button type="submit" className="min-h-[44px] rounded-full bg-sage-600 px-4 font-medium text-white">Add</button>
              <button type="button" onClick={() => { setAddOpen(false); setPostItError(""); }} aria-label="Cancel adding a task" className="flex min-h-[44px] w-8 items-center justify-center rounded-full text-lg text-mutedink">×</button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => { setAddOpen(true); setPostItArea(activeArea === "All" ? "" : activeArea); setPostItError(""); }}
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
          {postItError && <p className="text-sm font-medium text-[#a04a3e]" role="alert">{postItError}</p>}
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
                onClick={() => { goToToday(); setCalendarView("today"); resetTimelineWindow(); }}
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
                      onClick={() => { setSelectedDay(iso); setWeekOffset(Math.round((mondayOfWeek(d) - mondayOfWeek(new Date())) / (7 * 24 * 60 * 60 * 1000))); setCalendarView("today"); }}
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
            {/* No scroll: only the hours that fit are shown; the arrows
                move the window one hour up or down. */}
            <div className="mt-3 flex items-center justify-between gap-2" role="group" aria-label="Timeline hours">
              <button
                type="button"
                onClick={() => shiftTimeline(-1)}
                disabled={timelineStartHour <= TIMELINE_START_HOUR}
                aria-label="Earlier hours"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-cream-300 bg-white text-xl text-ink hover:bg-cream-200 disabled:opacity-40"
              >↑</button>
              <p className="text-sm font-medium text-mutedink" aria-live="polite">
                {minutesToTime(timelineStartHour * 60)} – {minutesToTime(timelineEndHour * 60)}
              </p>
              <button
                type="button"
                onClick={() => shiftTimeline(1)}
                disabled={timelineStartHour >= timelineMaxStart}
                aria-label="Later hours"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-cream-300 bg-white text-xl text-ink hover:bg-cream-200 disabled:opacity-40"
              >↓</button>
            </div>
            <div ref={timelineRef} className="mt-3 h-[62vh] max-h-[560px] min-h-[336px] overflow-hidden rounded-2xl border border-cream-300 bg-white p-3 shadow-sm" aria-label={`Timeline for ${selectedLabel}`}>
              <div className="relative" style={{ height: `${visibleHours * HOUR_PX}px` }}>
                {visibleTimelineHours.map((h) => (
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
                {/* "Now" line, only on today and only if it is in the visible window. */}
                {nowMinutes !== null && nowMinutes >= timelineStartHour * 60 && nowMinutes < timelineEndHour * 60 && (
                  <div aria-hidden="true" className="absolute left-12 right-0 h-0.5 bg-[#a04a3e]" style={{ top: `${((nowMinutes - timelineStartHour * 60) / 60) * HOUR_PX}px` }}>
                    <span className="absolute -left-1 -top-[5px] inline-block h-3 w-3 rounded-full bg-[#a04a3e]" />
                  </div>
                )}
                {/* Timed items, side by side when they overlap. */}
                <div className="absolute bottom-0 left-12 right-2 top-0">
                  {visibleTimedItems.map((it) => (
                    <button
                      key={it.key}
                      type="button"
                      onClick={() => { if (it.kind === "task") toggleTask(it.ref, selectedDay); }}
                      aria-label={`${it.title}, ${minutesToTime(it.startMin)}${it.kind === "task" ? ", tap to tick off" : ""}${it.done ? ", done" : ""}`}
                      className="absolute overflow-hidden rounded-xl border px-2 py-1 text-left"
                      style={{
                        top: `${it.top}px`, height: `${it.height}px`,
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
                  {visibleTimedItems.length === 0 && (
                    <p className="absolute left-1 top-3 text-sm text-mutedink">
                      {timedItems.length === 0
                        ? "No timed events today — add one in Today below."
                        : "No timed events in these hours — use the arrows to see earlier or later."}
                    </p>
                  )}
                </div>
              </div>
            </div>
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
        <section key="today" aria-labelledby="today-heading" className="mt-7">
          <h2 id="today-heading" className="text-lg font-semibold text-ink">
            {isToday ? "Today" : selectedLabel} — one tile, one step at a time
          </h2>
          <div className="mt-3 rounded-card border border-cream-300 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex items-center gap-4">
              <svg width="64" height="64" viewBox="0 0 64 64" role="img" aria-label={`${doneToday} of ${totalToday} tasks done today`}>
                <circle cx="32" cy="32" r="26" fill="none" stroke="#f3efe4" strokeWidth="7" />
                <circle cx="32" cy="32" r="26" fill="none" stroke="#5f7f52" strokeWidth="7" strokeLinecap="round"
                  strokeDasharray={RING_C} strokeDashoffset={RING_C - (RING_C * todayPct) / 100}
                  transform="rotate(-90 32 32)" />
                <text x="32" y="37" textAnchor="middle" fontSize="14" fontWeight="700" fill="#2b2620">{todayPct}%</text>
              </svg>
              <div>
                <p className="font-medium text-ink">{doneToday} of {totalToday} done today</p>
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

            <div className="mt-4 rounded-2xl bg-cream-100 p-3">
              <h3 className="text-base font-semibold text-ink">Events</h3>
              {dayEvents.length === 0 ? (
                <p className="mt-2 text-sm text-mutedink">No events yet for this day.</p>
              ) : (
                <ul className="mt-1 list-none p-0">
                  {dayEvents.map((ev) => (
                    <li key={ev.id} className="flex min-h-[44px] items-center gap-2 border-b border-cream-300 py-2 last:border-0">
                      <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: areaColor(ev.area) }} aria-hidden="true" />
                      <div className="flex-1">
                        <span className="text-ink">{ev.is_birthday ? "🎂 " : ""}{ev.start_time ? `${ev.start_time.slice(0, 5)} — ` : ""}{ev.title}{ev.is_birthday ? " — Birthday" : ""}</span>
                        {ev.notes ? <span className="block text-xs text-mutedink">{ev.notes}</span> : null}
                      </div>
                      <button type="button" onClick={() => deleteEvent(ev)} aria-label={`Delete event ${ev.title}`} className="min-h-[44px] rounded-full px-3 text-sm text-[#a04a3e] hover:bg-cream-200">Delete</button>
                    </li>
                  ))}
                </ul>
              )}
              <form onSubmit={addEvent} className="mt-3 flex flex-wrap gap-2">
                <label htmlFor="event-title" className="sr-only">Event title</label>
                <input id="event-title" type="text" value={eventTitle} onChange={(e) => setEventTitle(e.target.value)} placeholder="Add an event…" className="min-h-[44px] min-w-[140px] flex-1 rounded-xl border border-cream-300 bg-white px-3" />
                <label htmlFor="event-time" className="sr-only">Event time</label>
                <input id="event-time" type="time" value={eventTime} onChange={(e) => setEventTime(e.target.value)} className="min-h-[44px] rounded-xl border border-cream-300 bg-white px-3" />
                <label htmlFor="event-end-time" className="sr-only">Event end time (optional)</label>
                <input id="event-end-time" type="time" value={eventEndTime} onChange={(e) => setEventEndTime(e.target.value)} className="min-h-[44px] rounded-xl border border-cream-300 bg-white px-3" />
                <label htmlFor="event-area" className="sr-only">Event area</label>
                <select id="event-area" value={eventArea} onChange={(e) => setEventArea(e.target.value)} className="min-h-[44px] rounded-xl border border-cream-300 bg-white px-3">
                  {AREAS.map((a) => (<option key={a.id} value={a.id}>{a.id}</option>))}
                </select>
                <button type="submit" className="min-h-[44px] rounded-xl bg-sage-600 px-4 font-medium text-white hover:bg-sage-700">Add</button>
              </form>
            </div>

            {(activeArea === "All" || activeArea === "Birthdays") && (
              <div className="mt-4 rounded-2xl bg-cream-100 p-3">
                <h3 className="text-base font-semibold text-ink">Birthdays 🎂</h3>
                {birthdaysToday.length > 0 && (
                  <p className="mt-2 text-sm font-medium text-ink" role="status">
                    🎂 Happy birthday, {birthdaysToday.map((b) => b.event.title).join(" and ")}!
                  </p>
                )}
                {upcomingBirthdays.length === 0 ? (
                  <p className="mt-2 text-sm text-mutedink">No birthdays saved yet — add a loved one below and it will come back every year.</p>
                ) : (
                  <ul className="mt-1 list-none p-0">
                    {upcomingBirthdays.map((b) => (
                      <li key={b.event.id} className="flex min-h-[44px] items-center gap-2 border-b border-cream-300 py-2 last:border-0">
                        <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: areaColor("Birthdays") }} aria-hidden="true" />
                        <span className="flex-1 text-ink">🎂 {b.event.title} — {b.label}</span>
                        <span className="text-sm text-mutedink">{b.daysAway === 0 ? "today" : b.daysAway === 1 ? "tomorrow" : `in ${b.daysAway} days`}</span>
                        <button type="button" onClick={() => deleteEvent(b.event)} aria-label={`Delete birthday ${b.event.title}`} className="min-h-[44px] rounded-full px-3 text-sm text-[#a04a3e] hover:bg-cream-200">Delete</button>
                      </li>
                    ))}
                  </ul>
                )}
                <form onSubmit={addBirthday} className="mt-3 flex flex-wrap gap-2">
                  <label htmlFor="birthday-name" className="sr-only">Person&apos;s name</label>
                  <input id="birthday-name" type="text" value={birthdayName} onChange={(e) => setBirthdayName(e.target.value)} placeholder="Loved one's name…" className="min-h-[44px] min-w-[140px] flex-1 rounded-xl border border-cream-300 bg-white px-3" />
                  <label htmlFor="birthday-date" className="sr-only">Birthday date</label>
                  <input id="birthday-date" type="date" value={birthdayDate} onChange={(e) => setBirthdayDate(e.target.value)} required={birthdayName.trim().length > 0} className="min-h-[44px] rounded-xl border border-cream-300 bg-white px-3" />
                  <button type="submit" className="min-h-[44px] rounded-xl bg-sage-600 px-4 font-medium text-white hover:bg-sage-700">Add birthday</button>
                </form>
                <p className="mt-1 text-sm text-mutedink">Only the day and month repeat each year — pick any year, or the birth year if you know it.</p>
              </div>
            )}

            <div className="mt-4">
              <h3 className="text-base font-semibold text-ink">To-do — cross them off</h3>
              {timedDayTasks.length > 0 && (
                <>
                  <h4 className="mt-3 text-sm font-semibold text-ink">Timed today — also on the timeline above</h4>
                  <ul className="mt-1 list-none p-0">
                    {timedDayTasks.map((t) => (
                      <li key={t.id} className="flex min-h-[44px] items-center gap-3 border-b border-cream-300 py-2 last:border-0">
                        <input type="checkbox" checked={isTaskDoneOn(t, selectedDay)} onChange={() => toggleTask(t, selectedDay)} aria-label={`Mark ${t.title} as done`} className="h-6 w-6 shrink-0 accent-[#5f7f52]" />
                        <span className={cn("flex-1 text-ink", isTaskDoneOn(t, selectedDay) && "text-mutedink line-through")}>{t.start_time ? `${t.start_time.slice(0, 5)} — ` : ""}{t.title}{t.duration_minutes ? ` (${t.duration_minutes} min)` : ""}{t.follow_up ? ` — then ${t.follow_up}` : ""}</span>
                        {t.recurrence && t.recurrence !== "one-off" && (
                          <span className="rounded-full px-2 py-0.5 text-xs font-medium" style={{ backgroundColor: areaSoft(t.area || "Other"), color: "#2b2620" }}>↻ {frequencyLabel(t.recurrence)}</span>
                        )}
                        {t.area ? (
                          <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: areaColor(t.area) }} title={t.area} aria-hidden="true" />
                        ) : (
                          <span className="rounded-full bg-[#fdf3d7] px-2 py-0.5 text-xs font-medium text-[#7a5b12]">Needs an area</span>
                        )}
                        <button type="button" onClick={() => deleteTask(t)} aria-label={`Delete task ${t.title}`} className="min-h-[44px] rounded-full px-3 text-sm text-[#a04a3e] hover:bg-cream-200">Delete</button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <h4 className="mt-3 text-sm font-semibold text-ink">No set time</h4>
              {untimedDayTasks.length === 0 ? (
                <p className="mt-2 text-sm text-mutedink">Nothing here yet — add one small step below.</p>
              ) : (
                <ul className="mt-1 list-none p-0">
                  {untimedDayTasks.map((t) => (
                    <li key={t.id} className="flex min-h-[44px] items-center gap-3 border-b border-cream-300 py-2 last:border-0">
                      <input type="checkbox" checked={isTaskDoneOn(t, selectedDay)} onChange={() => toggleTask(t, selectedDay)} aria-label={`Mark ${t.title} as done`} className="h-6 w-6 shrink-0 accent-[#5f7f52]" />
                      <span className={cn("flex-1 text-ink", isTaskDoneOn(t, selectedDay) && "text-mutedink line-through")}>{t.title}{t.follow_up ? ` — then ${t.follow_up}` : ""}</span>
                      {t.recurrence && t.recurrence !== "one-off" && (
                        <span className="rounded-full px-2 py-0.5 text-xs font-medium" style={{ backgroundColor: areaSoft(t.area || "Other"), color: "#2b2620" }}>↻ {frequencyLabel(t.recurrence)}</span>
                      )}
                      {t.area ? (
                        <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: areaColor(t.area) }} title={t.area} aria-hidden="true" />
                      ) : (
                        <span className="rounded-full bg-[#fdf3d7] px-2 py-0.5 text-xs font-medium text-[#7a5b12]">Needs an area</span>
                      )}
                      <button type="button" onClick={() => deleteTask(t)} aria-label={`Delete task ${t.title}`} className="min-h-[44px] rounded-full px-3 text-sm text-[#a04a3e] hover:bg-cream-200">Delete</button>
                    </li>
                  ))}
                </ul>
              )}
              <form onSubmit={addTask} className="mt-3 flex flex-wrap items-center gap-2">
                <label htmlFor="task-title" className="sr-only">Task title</label>
                <input id="task-title" type="text" value={taskInput} onChange={(e) => setTaskInput(e.target.value)} placeholder="Add a task…" className="min-h-[44px] min-w-[140px] flex-1 rounded-xl border border-cream-300 bg-white px-3" />
                <label htmlFor="task-date" className="sr-only">Task date</label>
                <input id="task-date" type="date" value={taskDate} onChange={(e) => setTaskDate(e.target.value)} className="min-h-[44px] rounded-xl border border-cream-300 bg-white px-3" />
                <label htmlFor="task-area" className="flex min-h-[44px] items-center gap-2 text-sm font-medium text-ink">
                  Area <span aria-hidden="true">*</span>
                  <select id="task-area" value={taskArea} onChange={(e) => { setTaskArea(e.target.value); setTaskError(""); }} required aria-invalid={taskError ? true : undefined} className="min-h-[44px] rounded-xl border border-cream-300 bg-white px-3 font-normal">
                    <option value="">Choose an area…</option>
                    {AREAS.map((a) => (<option key={a.id} value={a.id}>{a.id}</option>))}
                  </select>
                </label>
                <label htmlFor="task-time" className="flex min-h-[44px] items-center gap-2 text-sm font-medium text-ink">
                  Time <span className="font-normal text-mutedink">(optional)</span>
                  <input id="task-time" type="time" value={taskTime} onChange={(e) => setTaskTime(e.target.value)} className="min-h-[44px] rounded-xl border border-cream-300 bg-white px-3 font-normal" />
                </label>
                <label htmlFor="task-repeat" className="flex min-h-[44px] items-center gap-2 text-sm font-medium text-ink">
                  Repeat
                  <select id="task-repeat" value={taskRepeat} onChange={(e) => setTaskRepeat(e.target.value)} className="min-h-[44px] rounded-xl border border-cream-300 bg-white px-3 font-normal">
                    {FREQUENCIES.map((f) => (<option key={f.id} value={f.id}>{f.label}</option>))}
                  </select>
                </label>
                <label htmlFor="task-duration" className="flex min-h-[44px] items-center gap-2 text-sm font-medium text-ink">
                  Lasts
                  <select id="task-duration" value={taskDuration} onChange={(e) => setTaskDuration(e.target.value)} className="min-h-[44px] rounded-xl border border-cream-300 bg-white px-3 font-normal">
                    {[15, 30, 45, 60, 90].map((m) => (<option key={m} value={String(m)}>{m} min</option>))}
                  </select>
                </label>
                <label htmlFor="task-follow-up" className="flex min-h-[44px] items-center gap-2 text-sm font-medium text-ink">
                  Then <span className="font-normal text-mutedink">(optional)</span>
                  <input id="task-follow-up" type="text" value={taskFollowUp} onChange={(e) => setTaskFollowUp(e.target.value)} placeholder="e.g. Feed Cora" className="min-h-[44px] min-w-[120px] flex-1 rounded-xl border border-cream-300 bg-white px-3 font-normal" />
                </label>
                <button type="submit" className="min-h-[44px] rounded-xl bg-sage-600 px-4 font-medium text-white hover:bg-sage-700">{taskArea === "Chores" ? "Add chore" : "Add"}</button>
              </form>
              {taskError && (
                <p className="mt-2 text-sm font-medium text-[#a04a3e]" role="alert">{taskError}</p>
              )}
              <p className="mt-1 text-sm text-mutedink">Every task needs an area — it defaults to the tab you have open. Give it a time and it shows on the day timeline; leave the time blank and it stays under “No set time”. Repeat daily or weekly for things like walking Cora twice a day — 15 min in the morning, 30 min in the evening, then feed her right after.</p>
            </div>

            {firstGoal && firstGoal.next_step && (
              <div className="mt-4 rounded-2xl bg-cream-100 p-3">
                <h3 className="text-base font-semibold text-ink">One small step</h3>
                <p className="mt-1 text-sm text-ink"><strong>{firstGoal.title}:</strong> {firstGoal.next_step}</p>
              </div>
            )}

            <div className="mt-4">
              <label htmlFor="day-note" className="text-base font-semibold text-ink">How the day went</label>
              <textarea id="day-note" value={dayNote} onChange={(e) => saveNote(e.target.value)} placeholder="A line or two about today…" className="mt-2 min-h-[72px] w-full rounded-xl border border-cream-300 bg-white px-3 py-2" />
              <p className="text-sm text-mutedink">Saved as you type.</p>
            </div>
          </div>
        </section>
      );
    }

    if (id === "goals") {
      const longGoals = filteredGoals.filter((g) => g.term === "long-term");
      const shortGoals = filteredGoals.filter((g) => g.term === "short-term");
      const goalCard = (g) => (
        <article key={g.id} className="rounded-card border border-cream-300 bg-white p-4 shadow-sm" style={{ borderLeft: `4px solid ${g.area ? areaColor(g.area) : "#6f675c"}` }}>
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-base font-semibold text-ink">{g.title}</h3>
            <span className="whitespace-nowrap text-sm text-mutedink">{g.progress}%</span>
          </div>
          <p className="mt-1">
            {g.area ? (
              <span className="rounded-full px-2 py-0.5 text-xs font-medium" style={{ backgroundColor: areaSoft(g.area), color: "#2b2620" }}>{g.area}</span>
            ) : (
              <span className="rounded-full bg-[#fdf3d7] px-2 py-0.5 text-xs font-medium text-[#7a5b12]">Needs an area</span>
            )}
            <span className="ml-2 text-xs text-mutedink">{g.term === "short-term" ? "Short-term" : "Long-term"}</span>
          </p>
          {g.description && <p className="mt-2 text-sm text-mutedink">{g.description}</p>}
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-cream-200" role="progressbar" aria-valuenow={g.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`Progress for ${g.title}`}>
            <div className="h-full rounded-full bg-sage-500" style={{ width: `${g.progress}%` }} />
          </div>
          <label htmlFor={`progress-${g.id}`} className="sr-only">Progress for {g.title}</label>
          <input id={`progress-${g.id}`} type="range" min="0" max="100" value={g.progress} onChange={(e) => setGoalProgress(g, Number(e.target.value))} className="mt-2 w-full accent-[#5f7f52]" />
          {g.next_step && <p className="mt-2 text-sm text-ink"><strong>Next step:</strong> {g.next_step}</p>}
        </article>
      );
      return (
        <section key="goals" aria-labelledby="goals-heading" className="mt-7">
          <h2 id="goals-heading" className="text-lg font-semibold text-ink">Goals</h2>
          <h3 className="mt-4 text-base font-semibold text-ink">Long-term</h3>
          <div className="mt-2 space-y-3">
            {longGoals.length === 0 ? <p className="text-sm text-mutedink">No long-term goals yet — add one below.</p> : longGoals.map(goalCard)}
          </div>
          <h3 className="mt-6 text-base font-semibold text-ink">Short-term</h3>
          <div className="mt-2 space-y-3">
            {shortGoals.length === 0 ? <p className="text-sm text-mutedink">No short-term goals yet — add one below.</p> : shortGoals.map(goalCard)}
          </div>
          <div className="mt-4 rounded-card border border-cream-300 bg-white p-4 shadow-sm">
            <h3 className="text-base font-semibold text-ink">Add a goal</h3>
            <form onSubmit={addGoal} className="mt-3 flex flex-wrap gap-2">
              <label htmlFor="goal-name" className="sr-only">Goal name</label>
              <input id="goal-name" type="text" value={goalTitle} onChange={(e) => setGoalTitle(e.target.value)} placeholder="Goal name…" className="min-h-[44px] min-w-[140px] flex-1 rounded-xl border border-cream-300 bg-white px-3" />
              <label htmlFor="goal-next" className="sr-only">Next step</label>
              <input id="goal-next" type="text" value={goalNextStep} onChange={(e) => setGoalNextStep(e.target.value)} placeholder="Next step (optional)" className="min-h-[44px] min-w-[140px] flex-1 rounded-xl border border-cream-300 bg-white px-3" />
              <label htmlFor="goal-area" className="sr-only">Goal area</label>
              <select id="goal-area" value={goalArea} onChange={(e) => { setGoalArea(e.target.value); setGoalError(""); }} required aria-invalid={goalError ? true : undefined} className="min-h-[44px] rounded-xl border border-cream-300 bg-white px-3">
                <option value="">Choose an area…</option>
                {AREAS.map((a) => (<option key={a.id} value={a.id}>{a.id}</option>))}
              </select>
              <label htmlFor="goal-term" className="sr-only">Goal term</label>
              <select id="goal-term" value={goalTerm} onChange={(e) => setGoalTerm(e.target.value)} className="min-h-[44px] rounded-xl border border-cream-300 bg-white px-3">
                <option value="long-term">Long-term</option>
                <option value="short-term">Short-term</option>
              </select>
              <button type="submit" className="min-h-[44px] rounded-xl bg-sage-600 px-4 font-medium text-white hover:bg-sage-700">Add goal</button>
            </form>
            {goalError && (
              <p className="mt-2 text-sm font-medium text-[#a04a3e]" role="alert">{goalError}</p>
            )}
          </div>
        </section>
      );
    }
    return null;
  }

  return (
    <main className="mx-auto max-w-[1020px] px-4 pb-16 pt-5">
      <header>
        <svg width="200" height="80" viewBox="0 0 200 80" role="img" aria-label="ease logo" className="block">
          <text x="8" y="58" className="logo-draw">ease</text>
        </svg>
        <p className="text-mutedink">Big days, bite-sized.</p>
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
          line up all the way down. Tasks (60%) and Notes (40%) sit
          side by side; on a phone they stack, Tasks first. Today
          and Goals follow, full width. */}
      <div className="mt-7 flex flex-col gap-6 lg:flex-row lg:items-start">
        <div className="min-w-0 lg:w-[60%]">{renderModule("tasks")}</div>
        <div className="min-w-0 lg:w-[40%]">{renderModule("notes")}</div>
      </div>

      {MODULES.filter((id) => id !== "calendar" && id !== "tasks" && id !== "notes").map((id) => renderModule(id))}

      <footer className="mt-10 text-center text-sm text-mutedink">
        Ease — big days, bite-sized. · Untangle your day, one small step at a time.
      </footer>
    </main>
  );
}
