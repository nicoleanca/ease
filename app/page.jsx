"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import { cn } from "../lib/utils";

/* ------------------------------------------------------------------ */
/* Ease v2 — Warm Minimal. Home page is modular: the MODULES array    */
/* below is the single source of truth for section order. To reorder, */
/* hide or customise a section later, edit that one array.            */
/* Chores is NOT a module — it is a life-area tab (see AREAS), just   */
/* like Work, Sport or Cora. Tapping it filters the whole page.       */
/* ------------------------------------------------------------------ */
const MODULES = ["week", "today", "tasks", "goals"];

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
  { id: "Other", color: "#8a7f6d", soft: "#efe9dc" },
  { id: "Creative", color: "#b06a8a", soft: "#f6e3ec" },
  { id: "Holiday", color: "#a5762e", soft: "#f5e9d3" },
  { id: "Personal events", color: "#7a6ab0", soft: "#e9e4f6" },
  { id: "Cora", color: "#3f8f6a", soft: "#dff0e7" },
  { id: "Chores", color: "#a15c3f", soft: "#f3e2d9" },
];
const AREA_IDS = AREAS.map((a) => a.id);
const areaColor = (id) => (AREAS.find((a) => a.id === id) || {}).color || "#6f675c";
const areaSoft = (id) => (AREAS.find((a) => a.id === id) || {}).soft || "#f3efe4";

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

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

const SAMPLE_GOALS = [
  { id: "g1", title: "Creative atelier", description: "Pottery, painting, embroidery, bead bracelets, keychains and tiles — a calm space away from corporate stress.", progress: 10, next_step: "Book one pottery session for myself", area: "Creative", term: "long-term" },
  { id: "g2", title: "Psychology degree", description: "A psychology bachelor's (licență) in Bucharest, IFR, at Spiru Haret or Titu Maiorescu — and work with children one day.", progress: 5, next_step: "Compare the IFR timetables for Spiru Haret and Titu Maiorescu", area: "Personal events", term: "long-term" },
  { id: "g3", title: "Apartment", description: "My own apartment in Bucharest: reorganising, redecorating, keeping it tidy, and general household chores.", progress: 20, next_step: "Turn the balcony into a creative space", area: "Chores", term: "long-term" },
  { id: "g4", title: "Product Owner / Project Manager", description: "Move from engineering into a delivery / product role.", progress: 30, next_step: "Add one GenO Scrum Master story to the CV", area: "Work", term: "long-term" },
];

function normaliseGoal(g) {
  return {
    ...g,
    area: AREA_IDS.includes(g.area) ? g.area : "Personal events",
    term: g.term === "short-term" ? "short-term" : "long-term",
  };
}
function normaliseTask(t) {
  // Every task belongs to one life area — Work, Sport, Other, Creative,
  // Holiday, Personal events, Chores or Cora. A task with no (or an unknown) area
  // keeps area null so the UI can flag it as "Needs an area" instead of
  // silently filing it somewhere. A chore is a task whose area is Chores
  // (is_chore is kept as a marker in the DB for the same thing).
  let area = AREA_IDS.includes(t.area) ? t.area : null;
  const isChore = t.is_chore === true || area === "Chores";
  if (isChore && !area) area = "Chores";
  return {
    ...t,
    area,
    is_chore: isChore,
    frequency: FREQUENCY_IDS.includes(t.frequency) ? t.frequency : null,
  };
}
function normaliseEvent(e) {
  return { ...e, area: AREA_IDS.includes(e.area) ? e.area : "Personal events" };
}

export default function Home() {
  const todayISO = useMemo(() => toISODate(new Date()), []);
  const [selectedDay, setSelectedDay] = useState(todayISO);
  const [weekOffset, setWeekOffset] = useState(0);
  // Week / Month toggle: only one calendar view is shown at a time.
  const [calendarView, setCalendarView] = useState("week");
  const [monthOffset, setMonthOffset] = useState(0);
  const [activeArea, setActiveArea] = useState("All");
  const [tasks, setTasks] = useState([]);
  const [events, setEvents] = useState([]);
  const [goals, setGoals] = useState([]);
  const [notes, setNotes] = useState({});
  const [loaded, setLoaded] = useState(false);
  const [reward, setReward] = useState(null);

  const [taskInput, setTaskInput] = useState("");
  const [taskDate, setTaskDate] = useState(todayISO);
  // Area is required for every task — no uncategorised tasks. It defaults
  // to the currently selected tab (see the effect below); on "All" the
  // user must pick one in the form.
  const [taskArea, setTaskArea] = useState("");
  const [taskFrequency, setTaskFrequency] = useState("daily");
  const [taskError, setTaskError] = useState("");
  const [eventTitle, setEventTitle] = useState("");
  const [eventTime, setEventTime] = useState("");
  const [eventArea, setEventArea] = useState("Personal events");
  const [goalTitle, setGoalTitle] = useState("");
  const [goalNextStep, setGoalNextStep] = useState("");
  const [goalArea, setGoalArea] = useState("Personal events");
  const [goalTerm, setGoalTerm] = useState("long-term");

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
          const map = {};
          n.data.forEach((row) => { map[row.day] = row.content; });
          setNotes(map);
        }
      } else {
        setTasks(loadLocal("ease-tasks", []).map(normaliseTask));
        setEvents(loadLocal("ease-events", []).map(normaliseEvent));
        setGoals(loadLocal("ease-goals", SAMPLE_GOALS).map(normaliseGoal));
        setNotes(loadLocal("ease-notes", {}));
      }
      setLoaded(true);
    }
    load();
  }, []);

  useEffect(() => { if (loaded && !isSupabaseConfigured) saveLocal("ease-tasks", tasks); }, [tasks, loaded]);
  useEffect(() => { if (loaded && !isSupabaseConfigured) saveLocal("ease-events", events); }, [events, loaded]);
  useEffect(() => { if (loaded && !isSupabaseConfigured) saveLocal("ease-goals", goals); }, [goals, loaded]);
  useEffect(() => { if (loaded && !isSupabaseConfigured) saveLocal("ease-notes", notes); }, [notes, loaded]);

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
  const showWorkBlock = isWeekdaySelected && (activeArea === "All" || activeArea === "Work");

  const inArea = (area) => activeArea === "All" || area === activeArea;
  const dayEvents = events.filter((e) => e.day === selectedDay && inArea(e.area));
  // Chores are tasks with area "Chores", so they show up here like any
  // other task when the Chores tab (or All) is selected.
  const dayTasks = tasks.filter((t) => (!t.due_date || t.due_date === selectedDay) && inArea(t.area));
  const filteredTasks = tasks.filter((t) => inArea(t.area));
  const filteredGoals = goals.filter((g) => inArea(g.area));
  const dayNote = notes[selectedDay] || "";
  const firstGoal = filteredGoals[0];

  // Areas present on a given day (for the colour-coded dots).
  const areasForDay = (iso) => {
    const set = new Set();
    events.forEach((e) => { if (e.day === iso) set.add(e.area); });
    tasks.forEach((t) => { if (t.due_date === iso) set.add(t.area); });
    const d = new Date(`${iso}T12:00:00`);
    if (isWeekday(d)) set.add("Work");
    return [...set].filter((a) => AREA_IDS.includes(a));
  };

  // Today progress + streak (Atomic Habits: small wins, visible progress).
  const doneToday = dayTasks.filter((t) => t.done).length;
  const totalToday = dayTasks.length;
  const todayPct = totalToday === 0 ? 0 : Math.round((doneToday / totalToday) * 100);
  const streak = useMemo(() => {
    let count = 0;
    for (let i = 0; i < 30; i++) {
      const iso = toISODate(addDays(new Date(), -i));
      const done = tasks.some((t) => t.due_date === iso && t.done);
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
    delete stripped.is_chore;
    delete stripped.frequency;
    const retry = await supabase.from(table).insert(stripped).select().single();
    return retry.data || null;
  }

  /* ---------- actions ---------- */
  async function addTask(e) {
    e.preventDefault();
    const title = taskInput.trim();
    if (!title) return;
    if (!taskArea) {
      setTaskError("Please choose an area for this task — every task belongs to Work, Sport, Other, Creative, Holiday, Personal events, Chores or Cora.");
      return;
    }
    setTaskError("");
    const row = {
      title,
      done: false,
      due_date: taskDate,
      area: taskArea,
      // A chore is a task with area "Chores" (is_chore marks the same thing
      // in the DB); chores also carry how often they happen.
      ...(taskArea === "Chores" ? { is_chore: true, frequency: taskFrequency } : {}),
    };
    if (isSupabaseConfigured) {
      const data = await insertRow("tasks", row);
      if (data) setTasks((prev) => [...prev, normaliseTask(data)]);
    } else {
      setTasks((prev) => [...prev, { ...row, id: `t-${Date.now()}` }]);
    }
    setTaskInput("");
  }

  async function toggleTask(task) {
    const next = { ...task, done: !task.done };
    setTasks((prev) => prev.map((t) => (t.id === task.id ? next : t)));
    if (isSupabaseConfigured) {
      await supabase.from("tasks").update({ done: next.done }).eq("id", task.id);
    }
    // Atomic Habits: reward the bite-sized win straight away.
    if (next.done) {
      setReward(REWARDS[Math.floor(Math.random() * REWARDS.length)]);
    }
  }

  async function deleteTask(task) {
    setTasks((prev) => prev.filter((t) => t.id !== task.id));
    if (isSupabaseConfigured) {
      await supabase.from("tasks").delete().eq("id", task.id);
    }
  }

  async function addEvent(e) {
    e.preventDefault();
    const title = eventTitle.trim();
    if (!title) return;
    const row = { title, day: selectedDay, start_time: eventTime || null, area: eventArea };
    if (isSupabaseConfigured) {
      const data = await insertRow("events", row);
      if (data) setEvents((prev) => [...prev, normaliseEvent(data)]);
    } else {
      setEvents((prev) => [...prev, { ...row, id: `e-${Date.now()}` }]);
    }
    setEventTitle("");
    setEventTime("");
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

  function goToToday() {
    setWeekOffset(0);
    setMonthOffset(0);
    setSelectedDay(todayISO);
  }

  /* ---------- modules ---------- */
  function renderModule(id) {
    if (id === "week") {
      return (
        <section key="week" aria-labelledby="calendar-heading" className="mt-7">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="calendar-heading" className="text-lg font-semibold text-ink">{calendarView === "month" ? "Month" : "Week"}</h2>
            <div className="flex min-h-[44px] rounded-full border border-cream-300 bg-white p-1" role="group" aria-label="Calendar view">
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
          {calendarView === "week" ? (
            <>
          <p className="mt-1 text-sm text-mutedink">{weekLabel}</p>
          <div className="mt-3 flex items-center gap-2">
            <button type="button" onClick={() => setWeekOffset((o) => o - 1)} aria-label="Previous week" className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-cream-300 bg-white text-xl text-ink hover:bg-cream-200">‹</button>
            <div className="grid flex-1 grid-cols-7 gap-1.5" role="group" aria-label="Days of this week">
              {weekDays.map((d) => {
                const iso = toISODate(d);
                const areas = areasForDay(iso);
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => setSelectedDay(iso)}
                    aria-current={iso === todayISO ? "date" : undefined}
                    aria-pressed={iso === selectedDay}
                    aria-label={`${d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}${areas.length ? `, ${areas.join(", ")}` : ""}`}
                    className={cn(
                      "min-h-[64px] rounded-2xl border bg-white px-1 py-2 text-center",
                      iso === selectedDay ? "border-sage-500 bg-sage-100 ring-2 ring-sage-500" : "border-cream-300",
                      iso === todayISO && "font-semibold"
                    )}
                  >
                    <span className="block text-[0.7rem] uppercase tracking-wide text-mutedink">{DOW[(d.getDay() + 6) % 7]}</span>
                    <span className="block text-lg font-semibold leading-tight text-ink">{d.getDate()}</span>
                    <span className="mt-1 flex min-h-[8px] items-center justify-center gap-1" aria-hidden="true">
                      {areas.map((a) => (
                        <span key={a} className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: areaColor(a) }} />
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>
            <button type="button" onClick={() => setWeekOffset((o) => o + 1)} aria-label="Next week" className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-cream-300 bg-white text-xl text-ink hover:bg-cream-200">›</button>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
            {AREAS.map((a) => (
              <span key={a.id} className="flex items-center gap-1.5 text-xs text-mutedink">
                <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: a.color }} aria-hidden="true" />
                {a.id}
              </span>
            ))}
            <button type="button" onClick={goToToday} className="ml-auto min-h-[44px] rounded-full border border-sage-500 px-4 text-sm font-medium text-sage-700 hover:bg-sage-100">Today</button>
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
                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => { setSelectedDay(iso); setWeekOffset(Math.round((mondayOfWeek(d) - mondayOfWeek(new Date())) / (7 * 24 * 60 * 60 * 1000))); }}
                      aria-current={iso === todayISO ? "date" : undefined}
                      aria-pressed={iso === selectedDay}
                      aria-label={d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}
                      className={cn(
                        "flex min-h-[44px] flex-col items-center justify-center rounded-xl border px-1 py-1 text-sm",
                        iso === selectedDay ? "border-sage-500 bg-sage-100 ring-2 ring-sage-500" : "border-transparent hover:bg-cream-200",
                        iso === todayISO && "font-bold"
                      )}
                    >
                      <span>{d.getDate()}</span>
                      <span className="flex min-h-[6px] gap-0.5" aria-hidden="true">
                        {areas.slice(0, 3).map((a) => (
                          <span key={a} className="inline-block h-1.5 w-1.5 rounded-full" style={{ backgroundColor: areaColor(a) }} />
                        ))}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
                {AREAS.map((a) => (
                  <span key={a.id} className="flex items-center gap-1.5 text-xs text-mutedink">
                    <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: a.color }} aria-hidden="true" />
                    {a.id}
                  </span>
                ))}
                <button type="button" onClick={goToToday} className="ml-auto min-h-[44px] rounded-full border border-sage-500 px-4 text-sm font-medium text-sage-700 hover:bg-sage-100">Today</button>
              </div>
            </div>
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
              {showWorkBlock && (
                <div className="mt-2 rounded-xl bg-cream-200 p-3">
                  <p className="font-medium text-ink">Work · 9:00 – 18:00</p>
                  <p className="text-sm text-mutedink">Oracle, working from home (Romania time)</p>
                </div>
              )}
              {dayEvents.length === 0 && !showWorkBlock ? (
                <p className="mt-2 text-sm text-mutedink">No events yet for this day.</p>
              ) : (
                <ul className="mt-1 list-none p-0">
                  {dayEvents.map((ev) => (
                    <li key={ev.id} className="flex min-h-[44px] items-center gap-2 border-b border-cream-300 py-2 last:border-0">
                      <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: areaColor(ev.area) }} aria-hidden="true" />
                      <span className="flex-1 text-ink">{ev.start_time ? `${ev.start_time.slice(0, 5)} — ` : ""}{ev.title}</span>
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
                <label htmlFor="event-area" className="sr-only">Event area</label>
                <select id="event-area" value={eventArea} onChange={(e) => setEventArea(e.target.value)} className="min-h-[44px] rounded-xl border border-cream-300 bg-white px-3">
                  {AREAS.map((a) => (<option key={a.id} value={a.id}>{a.id}</option>))}
                </select>
                <button type="submit" className="min-h-[44px] rounded-xl bg-sage-600 px-4 font-medium text-white hover:bg-sage-700">Add</button>
              </form>
            </div>

            <div className="mt-4">
              <h3 className="text-base font-semibold text-ink">To-do — cross them off</h3>
              {dayTasks.length === 0 ? (
                <p className="mt-2 text-sm text-mutedink">Nothing here yet — add one small step below.</p>
              ) : (
                <ul className="mt-1 list-none p-0">
                  {dayTasks.map((t) => (
                    <li key={t.id} className="flex min-h-[44px] items-center gap-3 border-b border-cream-300 py-2 last:border-0">
                      <input type="checkbox" checked={!!t.done} onChange={() => toggleTask(t)} aria-label={`Mark ${t.title} as done`} className="h-6 w-6 shrink-0 accent-[#5f7f52]" />
                      <span className={cn("flex-1 text-ink", t.done && "text-mutedink line-through")}>{t.title}</span>
                      {t.frequency && (
                        <span className="rounded-full px-2 py-0.5 text-xs font-medium" style={{ backgroundColor: areaSoft("Chores"), color: "#2b2620" }}>{frequencyLabel(t.frequency)}</span>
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
                {taskArea === "Chores" && (
                  <label htmlFor="task-frequency" className="flex min-h-[44px] items-center gap-2 text-sm font-medium text-ink">
                    How often
                    <select id="task-frequency" value={taskFrequency} onChange={(e) => setTaskFrequency(e.target.value)} className="min-h-[44px] rounded-xl border border-cream-300 bg-white px-3 font-normal">
                      {FREQUENCIES.map((f) => (<option key={f.id} value={f.id}>{f.label}</option>))}
                    </select>
                  </label>
                )}
                <button type="submit" className="min-h-[44px] rounded-xl bg-sage-600 px-4 font-medium text-white hover:bg-sage-700">{taskArea === "Chores" ? "Add chore" : "Add"}</button>
              </form>
              {taskError && (
                <p className="mt-2 text-sm font-medium text-[#a04a3e]" role="alert">{taskError}</p>
              )}
              <p className="mt-1 text-sm text-mutedink">Every task needs an area — it defaults to the tab you have open.</p>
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

    if (id === "tasks") {
      return (
        <section key="tasks" aria-labelledby="tasks-heading" className="mt-7">
          <h2 id="tasks-heading" className="text-lg font-semibold text-ink">Tasks</h2>
          <div className="mt-3 rounded-card border border-cream-300 bg-white p-4 shadow-sm">
            {filteredTasks.length === 0 ? (
              <p className="text-sm text-mutedink">No tasks yet{activeArea !== "All" ? ` for ${activeArea}` : ""}.</p>
            ) : (
              <ul className="list-none p-0">
                {filteredTasks.map((t) => (
                  <li key={t.id} className="flex min-h-[44px] items-center gap-3 border-b border-cream-300 py-2 last:border-0">
                    <input type="checkbox" checked={!!t.done} onChange={() => toggleTask(t)} aria-label={`Mark ${t.title} as done`} className="h-6 w-6 shrink-0 accent-[#5f7f52]" />
                    <span className={cn("flex-1 text-ink", t.done && "text-mutedink line-through")}>
                      {t.title}
                      {t.due_date && t.due_date !== selectedDay && (
                        <span className="text-sm text-mutedink"> · {new Date(`${t.due_date}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>
                      )}
                    </span>
                    {t.frequency && (
                      <span className="rounded-full px-2 py-0.5 text-xs font-medium" style={{ backgroundColor: areaSoft("Chores"), color: "#2b2620" }}>{frequencyLabel(t.frequency)}</span>
                    )}
                    {t.area ? (
                      <span className="rounded-full px-2 py-0.5 text-xs font-medium" style={{ backgroundColor: areaSoft(t.area), color: "#2b2620" }}>{t.area}</span>
                    ) : (
                      <span className="rounded-full bg-[#fdf3d7] px-2 py-0.5 text-xs font-medium text-[#7a5b12]">Needs an area</span>
                    )}
                    <button type="button" onClick={() => deleteTask(t)} aria-label={`Delete task ${t.title}`} className="min-h-[44px] rounded-full px-3 text-sm text-[#a04a3e] hover:bg-cream-200">Delete</button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      );
    }

    if (id === "goals") {
      const longGoals = filteredGoals.filter((g) => g.term === "long-term");
      const shortGoals = filteredGoals.filter((g) => g.term === "short-term");
      const goalCard = (g) => (
        <article key={g.id} className="rounded-card border border-cream-300 bg-white p-4 shadow-sm">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-base font-semibold text-ink">{g.title}</h3>
            <span className="whitespace-nowrap text-sm text-mutedink">{g.progress}%</span>
          </div>
          <p className="mt-1">
            <span className="rounded-full px-2 py-0.5 text-xs font-medium" style={{ backgroundColor: areaSoft(g.area), color: "#2b2620" }}>{g.area}</span>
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
              <select id="goal-area" value={goalArea} onChange={(e) => setGoalArea(e.target.value)} className="min-h-[44px] rounded-xl border border-cream-300 bg-white px-3">
                {AREAS.map((a) => (<option key={a.id} value={a.id}>{a.id}</option>))}
              </select>
              <label htmlFor="goal-term" className="sr-only">Goal term</label>
              <select id="goal-term" value={goalTerm} onChange={(e) => setGoalTerm(e.target.value)} className="min-h-[44px] rounded-xl border border-cream-300 bg-white px-3">
                <option value="long-term">Long-term</option>
                <option value="short-term">Short-term</option>
              </select>
              <button type="submit" className="min-h-[44px] rounded-xl bg-sage-600 px-4 font-medium text-white hover:bg-sage-700">Add goal</button>
            </form>
          </div>
        </section>
      );
    }
    return null;
  }

  return (
    <main className="mx-auto max-w-[680px] px-4 pb-16 pt-5">
      <header>
        <svg width="200" height="80" viewBox="0 0 200 80" role="img" aria-label="Ease logo" className="block">
          <text x="8" y="58" className="logo-draw">Ease</text>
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

      <nav aria-label="Life areas" className="mt-5">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter by life area">
          {["All", ...AREA_IDS].map((a) => (
            <button
              key={a}
              type="button"
              role="tab"
              aria-selected={activeArea === a}
              onClick={() => setActiveArea(a)}
              className={cn(
                "min-h-[44px] rounded-full border px-4 text-sm font-medium",
                activeArea === a
                  ? "border-sage-600 bg-sage-600 text-white"
                  : "border-cream-300 bg-white text-ink hover:bg-cream-200"
              )}
            >
              {a}
            </button>
          ))}
        </div>
      </nav>

      {MODULES.map((id) => renderModule(id))}

      <footer className="mt-10 text-center text-sm text-mutedink">
        Ease — big days, bite-sized. · Untangle your day, one small step at a time.
      </footer>
    </main>
  );
}
