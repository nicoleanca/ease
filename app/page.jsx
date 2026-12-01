"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase, isSupabaseConfigured } from "../lib/supabase";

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

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// ---- localStorage fallback (used only when Supabase is not configured) ----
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
    // storage full / unavailable — the in-memory state still works
  }
}

export default function Home() {
  const todayISO = useMemo(() => toISODate(new Date()), []);
  const [selectedDay, setSelectedDay] = useState(todayISO);
  const [tasks, setTasks] = useState([]);
  const [events, setEvents] = useState([]);
  const [goals, setGoals] = useState([]);
  const [notes, setNotes] = useState({});
  const [loaded, setLoaded] = useState(false);

  const [taskInput, setTaskInput] = useState("");
  const [taskDate, setTaskDate] = useState(todayISO);
  const [eventTitle, setEventTitle] = useState("");
  const [eventTime, setEventTime] = useState("");
  const [goalTitle, setGoalTitle] = useState("");
  const [goalNextStep, setGoalNextStep] = useState("");

  // Load everything once.
  useEffect(() => {
    async function load() {
      if (isSupabaseConfigured) {
        const [t, e, g, n] = await Promise.all([
          supabase.from("tasks").select("*").order("created_at"),
          supabase.from("events").select("*").order("start_time"),
          supabase.from("goals").select("*").order("created_at"),
          supabase.from("notes").select("*"),
        ]);
        if (t.data) setTasks(t.data);
        if (e.data) setEvents(e.data);
        if (g.data) setGoals(g.data);
        if (n.data) {
          const map = {};
          n.data.forEach((row) => { map[row.day] = row.content; });
          setNotes(map);
        }
      } else {
        setTasks(loadLocal("ease-tasks", []));
        setEvents(loadLocal("ease-events", []));
        setGoals(loadLocal("ease-goals", [
          { id: "g1", title: "Creative atelier", description: "Pottery, painting, embroidery, bead bracelets, keychains and tiles.", progress: 10, next_step: "Book one pottery session for myself" },
          { id: "g2", title: "Psychology degree", description: "A psychology bachelor's in Bucharest, IFR — and work with children one day.", progress: 5, next_step: "Compare the IFR timetables for Spiru Haret and Titu Maiorescu" },
          { id: "g3", title: "Grandparents' apartment", description: "Slowly doing up the old apartment on a low budget.", progress: 20, next_step: "Measure the bedroom wall for the IKEA PAX wardrobe" },
          { id: "g4", title: "Product Owner / Project Manager", description: "Move from engineering into a delivery / product role.", progress: 30, next_step: "Add one GenO Scrum Master story to the CV" },
        ]));
        setNotes(loadLocal("ease-notes", {}));
      }
      setLoaded(true);
    }
    load();
  }, []);

  // Persist local fallback copies.
  useEffect(() => { if (loaded && !isSupabaseConfigured) saveLocal("ease-tasks", tasks); }, [tasks, loaded]);
  useEffect(() => { if (loaded && !isSupabaseConfigured) saveLocal("ease-events", events); }, [events, loaded]);
  useEffect(() => { if (loaded && !isSupabaseConfigured) saveLocal("ease-goals", goals); }, [goals, loaded]);
  useEffect(() => { if (loaded && !isSupabaseConfigured) saveLocal("ease-notes", notes); }, [notes, loaded]);

  const weekDays = useMemo(() => {
    const monday = mondayOfWeek(new Date());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      return d;
    });
  }, []);

  const selectedDate = useMemo(() => new Date(`${selectedDay}T12:00:00`), [selectedDay]);
  const selectedLabel = selectedDate.toLocaleDateString("en-GB", {
    weekday: "long", day: "numeric", month: "long",
  });
  const isToday = selectedDay === todayISO;

  const dayEvents = events.filter((e) => e.day === selectedDay);
  const dayTasks = tasks.filter((t) => !t.due_date || t.due_date === selectedDay);
  const dayNote = notes[selectedDay] || "";
  const firstGoal = goals[0];

  async function addTask(e) {
    e.preventDefault();
    const title = taskInput.trim();
    if (!title) return;
    const row = { title, done: false, due_date: taskDate };
    if (isSupabaseConfigured) {
      const { data } = await supabase.from("tasks").insert(row).select().single();
      if (data) setTasks((prev) => [...prev, data]);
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
    const row = { title, day: selectedDay, start_time: eventTime || null };
    if (isSupabaseConfigured) {
      const { data } = await supabase.from("events").insert(row).select().single();
      if (data) setEvents((prev) => [...prev, data]);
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
    const row = { title, description: "", progress: 0, next_step: goalNextStep.trim() || null };
    if (isSupabaseConfigured) {
      const { data } = await supabase.from("goals").insert(row).select().single();
      if (data) setGoals((prev) => [...prev, data]);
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

  return (
    <main>
      <header>
        <h1>Ease</h1>
        <p className="tagline">Big days, bite-sized.</p>
        {!isSupabaseConfigured && loaded && (
          <p className="notice">
            Supabase isn&apos;t connected yet — your entries are saved on this
            device only for now. Add the Supabase URL and anon key in Vercel
            and run <code>supabase/schema.sql</code> to sync everywhere.
          </p>
        )}
      </header>

      {/* Week strip */}
      <section>
        <h2>This week</h2>
        <div className="week">
          {weekDays.map((d) => {
            const iso = toISODate(d);
            const hasEvents = events.some((e) => e.day === iso);
            return (
              <button
                key={iso}
                type="button"
                className={`day-btn${iso === todayISO ? " today" : ""}${iso === selectedDay ? " selected" : ""}`}
                onClick={() => setSelectedDay(iso)}
                aria-label={d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}
              >
                <span className="dow">{DOW[(d.getDay() + 6) % 7]}</span>
                <span className="num">{d.getDate()}</span>
                <span className="dot">{hasEvents ? "●" : ""}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Today, in depth */}
      <section>
        <h2>{isToday ? "Today, in depth" : selectedLabel}</h2>

        <div className="card">
          <h3>Events</h3>
          <div className="work-block">
            <strong>Work · 9:00 – 18:00</strong>
            <span className="muted">Oracle, working from home (Romania time)</span>
          </div>
          {dayEvents.length === 0 ? (
            <p className="muted">No events yet for this day.</p>
          ) : (
            <ul className="clean">
              {dayEvents.map((ev) => (
                <li key={ev.id} className="row">
                  <span className="grow">
                    {ev.start_time ? `${ev.start_time.slice(0, 5)} — ` : ""}{ev.title}
                  </span>
                  <button type="button" className="small danger" onClick={() => deleteEvent(ev)}>Delete</button>
                </li>
              ))}
            </ul>
          )}
          <form className="inline" onSubmit={addEvent}>
            <input type="text" value={eventTitle} onChange={(e) => setEventTitle(e.target.value)} placeholder="Add an event…" aria-label="Event title" />
            <input type="time" value={eventTime} onChange={(e) => setEventTime(e.target.value)} aria-label="Event time" />
            <button type="submit">Add</button>
          </form>
        </div>

        <div className="card">
          <h3>Tasks for this day</h3>
          {dayTasks.length === 0 ? (
            <p className="muted">Nothing here yet — add one small step below.</p>
          ) : (
            <ul className="clean">
              {dayTasks.map((t) => (
                <li key={t.id} className={`row${t.done ? " done" : ""}`}>
                  <input type="checkbox" checked={!!t.done} onChange={() => toggleTask(t)} aria-label={`Mark ${t.title} as done`} />
                  <span className="grow">{t.title}</span>
                  <button type="button" className="small danger" onClick={() => deleteTask(t)}>Delete</button>
                </li>
              ))}
            </ul>
          )}
          <form className="inline" onSubmit={addTask}>
            <input type="text" value={taskInput} onChange={(e) => setTaskInput(e.target.value)} placeholder="Add a task…" aria-label="Task title" />
            <input type="date" value={taskDate} onChange={(e) => setTaskDate(e.target.value)} aria-label="Task date" />
            <button type="submit">Add</button>
          </form>
        </div>

        {firstGoal && firstGoal.next_step && (
          <div className="card">
            <h3>One small step</h3>
            <p><strong>{firstGoal.title}:</strong> {firstGoal.next_step}</p>
          </div>
        )}

        <div className="card">
          <h3>How the day went</h3>
          <textarea
            value={dayNote}
            onChange={(e) => saveNote(e.target.value)}
            placeholder="A line or two about today…"
            aria-label="Note about how the day went"
          />
          <p className="muted">Saved as you type.</p>
        </div>
      </section>

      {/* All tasks */}
      <section>
        <h2>Tasks</h2>
        <div className="card">
          {tasks.length === 0 ? (
            <p className="muted">No tasks yet.</p>
          ) : (
            <ul className="clean">
              {tasks.map((t) => (
                <li key={t.id} className={`row${t.done ? " done" : ""}`}>
                  <input type="checkbox" checked={!!t.done} onChange={() => toggleTask(t)} aria-label={`Mark ${t.title} as done`} />
                  <span className="grow">
                    {t.title}
                    {t.due_date && t.due_date !== selectedDay && (
                      <span className="muted"> · {new Date(`${t.due_date}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>
                    )}
                  </span>
                  <button type="button" className="small danger" onClick={() => deleteTask(t)}>Delete</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Goals */}
      <section>
        <h2>Goals</h2>
        {goals.map((g) => (
          <div key={g.id} className="card">
            <div className="goal-head">
              <h3>{g.title}</h3>
              <span className="pct">{g.progress}%</span>
            </div>
            {g.description && <p className="muted">{g.description}</p>}
            <div className="progress"><div style={{ width: `${g.progress}%` }} /></div>
            <input
              type="range" min="0" max="100" value={g.progress}
              onChange={(e) => setGoalProgress(g, Number(e.target.value))}
              aria-label={`Progress for ${g.title}`}
            />
            {g.next_step && <p><strong>Next step:</strong> {g.next_step}</p>}
          </div>
        ))}
        <div className="card">
          <h3>Add a goal</h3>
          <form className="inline" onSubmit={addGoal}>
            <input type="text" value={goalTitle} onChange={(e) => setGoalTitle(e.target.value)} placeholder="Goal name…" aria-label="Goal name" />
            <input type="text" value={goalNextStep} onChange={(e) => setGoalNextStep(e.target.value)} placeholder="Next step (optional)" aria-label="Next step" />
            <button type="submit">Add goal</button>
          </form>
        </div>
      </section>

      <footer>
        Ease — big days, bite-sized. · Untangle your day, one small step at a time.
      </footer>
    </main>
  );
}
