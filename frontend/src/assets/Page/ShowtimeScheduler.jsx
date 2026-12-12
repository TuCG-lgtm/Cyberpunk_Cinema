import React, { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Copy, Loader2, Plus, Trash2 } from "lucide-react";
import { MoviesAPI, ShowtimesAPI } from "../../api/client";
import { Field, Spin } from "./ManagerTheme";

const SCREEN_TYPES = ["2D", "3D", "IMAX", "4DX", "VIP"];
const PRESET_TIMES = ["10:00", "13:00", "16:00", "19:00", "21:30"];
const WEEKDAYS = [
  ["Mon", "ចន្ទ"],
  ["Tue", "អង្គារ"],
  ["Wed", "ពុធ"],
  ["Thu", "ព្រហស្បតិ៍"],
  ["Fri", "សុក្រ"],
  ["Sat", "សៅរ៍"],
  ["Sun", "អាទិត្យ"],
];

const iso = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const dateFromISO = (value) => {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
};

const shiftDate = (value, amount) => {
  const date = dateFromISO(value);
  date.setDate(date.getDate() + amount);
  return iso(date);
};

const runtimeMinutes = (value) => {
  const fallback = 150;
  if (typeof value === "number") return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
  if (typeof value !== "string") return fallback;
  const text = value.trim().toLowerCase();
  let match = /^(\d+)$/.exec(text);
  if (match) return Number(match[1]) || fallback;
  match = /^(\d+)\s*(?:min|mins|minute|minutes)$/.exec(text);
  if (match) return Number(match[1]) || fallback;
  match = /^(\d{1,2}):([0-5]\d)$/.exec(text);
  if (match) return Number(match[1]) * 60 + Number(match[2]) || fallback;
  match = /^(\d+)\s*h(?:ours?)?(?:\s*(\d+)\s*m(?:in(?:utes?)?)?)?$/.exec(text);
  if (match) return Number(match[1]) * 60 + Number(match[2] || 0) || fallback;
  return fallback;
};

const minuteOfDay = (time) => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

const overlaps = (a, b) => a.start < b.end && b.start < a.end;

export default function ShowtimeScheduler({ t, onDone }) {
  const today = iso(new Date());
  const rowId = useRef(0);
  const previousSlotIds = useRef(new Set());
  const [movies, setMovies] = useState([]);
  const [halls, setHalls] = useState([]);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const [dates, setDates] = useState([]);
  const [month, setMonth] = useState(() => {
    const date = new Date();
    return new Date(date.getFullYear(), date.getMonth(), 1);
  });
  const [rangeFrom, setRangeFrom] = useState(today);
  const [rangeTo, setRangeTo] = useState(today);
  const [weekdays, setWeekdays] = useState([true, true, true, true, true, true, true]);
  const [rows, setRows] = useState([]);
  const [timeDrafts, setTimeDrafts] = useState({});
  const [basePrice, setBasePrice] = useState("6");
  const [weekendSurcharge, setWeekendSurcharge] = useState("0");
  const [matineeDiscount, setMatineeDiscount] = useState("0");
  const [existing, setExisting] = useState([]);
  const [existingLoading, setExistingLoading] = useState(false);
  const [existingError, setExistingError] = useState("");
  const [existingVersion, setExistingVersion] = useState(0);
  const [checked, setChecked] = useState(new Set());
  const [creating, setCreating] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [result, setResult] = useState(null);
  const [sourceWeek, setSourceWeek] = useState(today);
  const [copyingWeek, setCopyingWeek] = useState(false);
  const [copyError, setCopyError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([MoviesAPI.list({ status: "NOW_SHOWING" }), ShowtimesAPI.halls()])
      .then(([movieRows, hallRows]) => {
        if (!active) return;
        setMovies(movieRows);
        setHalls(hallRows);
      })
      .catch((error) => {
        if (active) setLoadError(error.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const bounds = useMemo(() => {
    if (!dates.length) return null;
    return [dates[0], dates[dates.length - 1]];
  }, [dates]);

  useEffect(() => {
    if (!bounds) {
      setExisting([]);
      setExistingError("");
      setExistingLoading(false);
      return undefined;
    }
    let active = true;
    setExistingLoading(true);
    setExistingError("");
    ShowtimesAPI.calendar(bounds[0], bounds[1])
      .then((records) => {
        if (active) setExisting(records);
      })
      .catch((error) => {
        if (active) setExistingError(error.message);
      })
      .finally(() => {
        if (active) setExistingLoading(false);
      });
    return () => {
      active = false;
    };
  }, [bounds, existingVersion]);

  const addDates = (values) => {
    setDates((current) => [...new Set([...current, ...values.filter((value) => value >= today)])].sort());
  };

  const toggleDate = (value) => {
    if (value < today) return;
    setDates((current) =>
      current.includes(value) ? current.filter((date) => date !== value) : [...current, value].sort()
    );
  };

  const quickDates = (kind) => {
    if (kind === "today") return addDates([today]);
    if (kind === "tomorrow") return addDates([shiftDate(today, 1)]);
    if (kind === "next") return addDates(Array.from({ length: 7 }, (_, index) => shiftDate(today, index)));
    const todayDate = dateFromISO(today);
    const mondayOffset = (todayDate.getDay() + 6) % 7;
    const friday = shiftDate(today, 4 - mondayOffset);
    const start = friday < today ? shiftDate(friday, 7) : friday;
    addDates([0, 1, 2].map((offset) => shiftDate(start, offset)));
  };

  const addRange = () => {
    if (!rangeFrom || !rangeTo || rangeFrom > rangeTo) return;
    const days = [];
    for (let date = rangeFrom; date <= rangeTo; date = shiftDate(date, 1)) {
      const weekday = (dateFromISO(date).getDay() + 6) % 7;
      if (weekdays[weekday] && date >= today) days.push(date);
    }
    addDates(days);
  };

  const addRow = (overrides = {}) => {
    rowId.current += 1;
    setRows((current) => [
      ...current,
      {
        movieId: movies[0]?.id || "",
        hallId: halls[0]?.hall_id || "",
        screenType: "2D",
        times: [],
        ...overrides,
        id: rowId.current,
      },
    ]);
  };

  const updateRow = (id, patch) =>
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));

  const addTime = (id, value) => {
    if (!value || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) return;
    setRows((current) =>
      current.map((row) => (row.id === id ? { ...row, times: [...new Set([...row.times, value])].sort() } : row))
    );
  };

  const hallsById = useMemo(
    () => new Map(halls.map((hall) => [Number(hall.hall_id), hall])),
    [halls]
  );
  const moviesById = useMemo(
    () => new Map(movies.map((movie) => [Number(movie.id), movie])),
    [movies]
  );

  const rawSlots = useMemo(() => {
    const slots = [];
    for (const date of dates) {
      for (const row of rows) {
        if (row.scopeDate && row.scopeDate !== date) continue;
        const movieId = Number(row.movieId);
        const hallId = Number(row.hallId);
        const movie = moviesById.get(movieId) || (
          row.movieTitle ? { id: movieId, title: row.movieTitle, runtime: row.runtime } : null
        );
        const hall = hallsById.get(hallId);
        if (!movieId || !hallId || !movie || !hall) continue;
        for (const time of row.times) {
          const dateDay = dateFromISO(date).getDay();
          const weekend = dateDay === 5 || dateDay === 6 || dateDay === 0;
          const matinee = minuteOfDay(time) < 12 * 60;
          const rowBasePrice = row.copiedBasePrice == null ? Number(basePrice) || 0 : Number(row.copiedBasePrice);
          const price = Math.max(
            0,
            rowBasePrice +
              (weekend ? Number(weekendSurcharge) || 0 : 0) -
              (matinee ? Number(matineeDiscount) || 0 : 0)
          );
          slots.push({
            id: `${row.id}|${date}|${time}`,
            rowId: row.id,
            movieId,
            movie,
            hallId,
            hall,
            date,
            time,
            screenType: row.screenType,
            basePrice: price,
            runtime: runtimeMinutes(movie.runtime),
          });
        }
      }
    }
    return slots.sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || a.rowId - b.rowId);
  }, [dates, rows, moviesById, hallsById, basePrice, weekendSurcharge, matineeDiscount]);

  const slots = useMemo(() => {
    const now = new Date();
    const nowMinute = now.getHours() * 60 + now.getMinutes();
    const todayKey = iso(now);
    const priorByHallDate = new Map();
    const recordsByHallDate = new Map();
    for (const record of existing) {
      const date = String(record.show_date).slice(0, 10);
      const key = `${record.hall_id}|${date}`;
      const list = recordsByHallDate.get(key) || [];
      list.push(record);
      recordsByHallDate.set(key, list);
    }

    return rawSlots.map((slot) => {
      const key = `${slot.hallId}|${slot.date}`;
      const start = minuteOfDay(slot.time);
      const interval = { start, end: start + slot.runtime + 15 };
      const saved = recordsByHallDate.get(key) || [];
      const duplicateSaved = saved.some(
        (record) =>
          Number(record.movie_id) === slot.movieId &&
          String(record.start_time).slice(0, 5) === slot.time
      );
      const prior = priorByHallDate.get(key) || [];
      const duplicatePlanned = prior.some(
        (entry) => entry.movieId === slot.movieId && entry.time === slot.time
      );
      let status = "OK";
      if (duplicateSaved || duplicatePlanned) status = "DUPLICATE";
      else if (slot.date < todayKey || (slot.date === todayKey && start <= nowMinute)) status = "PAST";
      else {
        const overlapsSaved = saved.some((record) => {
          const savedTime = String(record.start_time).slice(0, 5);
          const savedStart = minuteOfDay(savedTime);
          const savedEnd = savedStart + runtimeMinutes(record.runtime) + 15;
          return overlaps(interval, { start: savedStart, end: savedEnd });
        });
        const overlapsPlanned = prior.some(
          (entry) => entry.status === "OK" && overlaps(interval, entry.interval)
        );
        if (overlapsSaved || overlapsPlanned) status = "CONFLICT";
      }
      const entry = {
        ...slot,
        status,
        interval,
        reason:
          status === "DUPLICATE"
            ? t("This showtime already exists.", "ម៉ោងបញ្ចាំងនេះមានរួចហើយ។")
            : status === "CONFLICT"
            ? t("Overlaps another showtime in this hall.", "ជាន់ម៉ោងបញ្ចាំងផ្សេងក្នុងសាលនេះ។")
            : status === "PAST"
            ? t("This time has already passed.", "ម៉ោងនេះបានកន្លងផុតហើយ។")
            : "",
      };
      prior.push(entry);
      priorByHallDate.set(key, prior);
      return entry;
    });
  }, [rawSlots, existing, t]);

  useEffect(() => {
    const currentIds = new Set(slots.map((slot) => slot.id));
    setChecked((previous) => {
      const next = new Set([...previous].filter((id) => currentIds.has(id)));
      for (const slot of slots) {
        if (!previousSlotIds.current.has(slot.id) && slot.status === "OK") next.add(slot.id);
        if (slot.status !== "OK") next.delete(slot.id);
      }
      return next;
    });
    previousSlotIds.current = currentIds;
  }, [slots]);

  const counts = useMemo(
    () =>
      slots.reduce(
        (totals, slot) => {
          totals[slot.status] += 1;
          return totals;
        },
        { OK: 0, CONFLICT: 0, DUPLICATE: 0, PAST: 0 }
      ),
    [slots]
  );
  const selectedCount = slots.filter((slot) => slot.status === "OK" && checked.has(slot.id)).length;
  const invalidBasePrice = !Number.isFinite(Number(basePrice)) || Number(basePrice) <= 0;

  const changeMonth = (amount) =>
    setMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1));

  const calendarDays = useMemo(() => {
    const start = new Date(month.getFullYear(), month.getMonth(), 1);
    const offset = (start.getDay() + 6) % 7;
    const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    return [
      ...Array(offset).fill(null),
      ...Array.from({ length: count }, (_, index) => new Date(month.getFullYear(), month.getMonth(), index + 1)),
    ];
  }, [month]);

  const submitSlots = async (payload, retry = false) => {
    if (!payload.length) return;
    if (retry) setRetrying(true);
    else setCreating(true);
    try {
      const response = await ShowtimesAPI.createBulk(
        payload.map((slot) => ({
          movieId: slot.movieId,
          hallId: slot.hallId,
          date: slot.date,
          time: slot.time,
          basePrice: slot.basePrice,
          screenType: slot.screenType,
        }))
      );
      const entries = (response.results || []).map((item) => ({
        slot: payload[item.index],
        result: item,
      }));
      setResult((previous) => {
        const oldEntries = retry && previous ? previous.entries.filter((entry) => entry.result.ok) : [];
        const merged = [...oldEntries, ...entries];
        return {
          created: (retry && previous ? previous.created : 0) + (Number(response.created) || 0),
          skipped: Number(response.skipped) || 0,
          failed: Number(response.failed) || 0,
          entries: merged,
        };
      });
      if (response.created > 0) {
        setExistingVersion((version) => version + 1);
        onDone();
      }
    } catch (error) {
      const entries = payload.map((slot) => ({
        slot,
        result: { index: 0, ok: false, error: error.message },
      }));
      setResult((previous) => ({
        created: retry && previous ? previous.created : 0,
        skipped: 0,
        failed: payload.length,
        entries: [...(retry && previous ? previous.entries.filter((entry) => entry.result.ok) : []), ...entries],
      }));
    } finally {
      setCreating(false);
      setRetrying(false);
    }
  };

  const createSelected = () => {
    const payload = slots.filter((slot) => slot.status === "OK" && checked.has(slot.id));
    return submitSlots(payload);
  };

  const retryFailed = () => {
    if (!result) return;
    const payload = result.entries.filter((entry) => !entry.result.ok).map((entry) => entry.slot);
    return submitSlots(payload, true);
  };

  const copyWeek = async () => {
    if (!sourceWeek) return;
    setCopyingWeek(true);
    setCopyError("");
    try {
      const sourceEnd = shiftDate(sourceWeek, 6);
      const records = await ShowtimesAPI.calendar(sourceWeek, sourceEnd);
      const grouped = new Map();
      for (const record of records) {
        const sourceDate = String(record.show_date).slice(0, 10);
        const targetDate = shiftDate(sourceDate, 7);
        if (targetDate < today) continue;
        const key = `${targetDate}|${record.movie_id}|${record.hall_id}|${record.screen_type}|${record.base_price}`;
        const group = grouped.get(key) || {
          movieId: record.movie_id,
          hallId: record.hall_id,
          screenType: record.screen_type || "2D",
          times: [],
          scopeDate: targetDate,
          movieTitle: record.title,
          runtime: record.runtime,
          copiedBasePrice: Number(record.base_price),
        };
        group.times = [...new Set([...group.times, String(record.start_time).slice(0, 5)])].sort();
        grouped.set(key, group);
      }
      const copiedRows = [...grouped.values()];
      if (!copiedRows.length) {
        setCopyError(t("No future showtimes were found in that source week.", "សប្តាហ៍ដើមនោះមិនមានម៉ោងបញ្ចាំងនាពេលអនាគតទេ។"));
      } else {
        const prepared = copiedRows.map((row) => {
          rowId.current += 1;
          return { ...row, id: rowId.current };
        });
        setRows((current) => [...current, ...prepared]);
        addDates(prepared.map((row) => row.scopeDate));
        setResult(null);
      }
    } catch (error) {
      setCopyError(error.message);
    } finally {
      setCopyingWeek(false);
    }
  };

  const statusLabel = (status) =>
    status === "OK"
      ? t("OK", "ល្អ")
      : status === "CONFLICT"
      ? t("CONFLICT", "ជាន់គ្នា")
      : status === "DUPLICATE"
      ? t("DUPLICATE", "ស្ទួន")
      : t("PAST", "កន្លងផុត");

  const formattedDate = (value) =>
    t(
      dateFromISO(value).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }),
      dateFromISO(value).toLocaleDateString("km-KH", { weekday: "short", month: "short", day: "numeric" })
    );
  const monthLabel = t(
    month.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
    month.toLocaleDateString("km-KH", { month: "long", year: "numeric" })
  );

  if (loading) return <Spin />;
  if (loadError)
    return (
      <div className="cp-frame p-[1px]">
        <div className="bg-gray-900 p-5">
          <p className="text-sm text-red-300">{t("Could not load movies and halls.", "មិនអាចទាញយកភាពយន្ត និងសាលបានទេ។")} {t(loadError, loadError)}</p>
        </div>
      </div>
    );

  return (
    <div className="space-y-5">
      <section className="cp-frame p-[1px]">
        <div className="bg-gray-900 p-4 sm:p-6">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] tracking-[0.25em] text-cyan-300">{t("// DATES", "// កាលបរិច្ឆេទ")}</p>
              <h2 className="cp-glitch-hover mt-1 text-xl font-extrabold">{t("Choose show dates", "ជ្រើសកាលបរិច្ឆេទបញ្ចាំង")}</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="bg-gray-800 px-3 py-2 text-xs" onClick={() => quickDates("today")}>{t("Today", "ថ្ងៃនេះ")}</button>
              <button type="button" className="bg-gray-800 px-3 py-2 text-xs" onClick={() => quickDates("tomorrow")}>{t("Tomorrow", "ថ្ងៃស្អែក")}</button>
              <button type="button" className="bg-gray-800 px-3 py-2 text-xs" onClick={() => quickDates("weekend")}>{t("This weekend", "ចុងសប្តាហ៍នេះ")}</button>
              <button type="button" className="bg-gray-800 px-3 py-2 text-xs" onClick={() => quickDates("next")}>{t("Next 7 days", "៧ ថ្ងៃបន្ទាប់")}</button>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-[minmax(260px,360px)_1fr]">
            <div className="cp-clip-sm border border-gray-800 bg-gray-950/50 p-4">
              <div className="mb-3 flex items-center justify-between">
                <button type="button" className="bg-gray-800 p-2" aria-label={t("Previous month", "ខែមុន")} onClick={() => changeMonth(-1)}>
                  <ChevronLeft size={16} />
                </button>
                <b className="text-sm">{monthLabel}</b>
                <button type="button" className="bg-gray-800 p-2" aria-label={t("Next month", "ខែបន្ទាប់")} onClick={() => changeMonth(1)}>
                  <ChevronRight size={16} />
                </button>
              </div>
              <div className="grid grid-cols-7 gap-1 text-center">
                {WEEKDAYS.map(([en, km]) => (
                  <span key={en} className="py-1 font-mono text-[10px] text-gray-500">{t(en, km)}</span>
                ))}
                {calendarDays.map((date, index) => {
                  if (!date) return <span key={`blank-${index}`} aria-hidden="true" />;
                  const key = iso(date);
                  const selected = dates.includes(key);
                  const disabled = key < today;
                  return (
                    <button
                      type="button"
                      key={key}
                      disabled={disabled}
                      aria-pressed={selected}
                      aria-label={t(date.toLocaleDateString("en-US", { dateStyle: "full" }), date.toLocaleDateString("km-KH", { dateStyle: "full" }))}
                      onClick={() => toggleDate(key)}
                      className={`min-h-9 border text-xs transition motion-reduce:transition-none ${
                        selected ? "border-cyan-300 bg-cyan-400/20 text-white" : "border-transparent bg-gray-800/50 hover:border-cyan-400"
                      } ${disabled ? "cursor-not-allowed opacity-30" : ""}`}
                    >
                      {date.getDate()}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-4">
              <div className="cp-clip-sm border border-gray-800 bg-gray-950/50 p-4">
                <p className="mb-3 font-mono text-[10px] tracking-[0.2em] text-cyan-300">{t("// ADD A DATE RANGE", "// បន្ថែមជួរកាលបរិច្ឆេទ")}</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label={t("From", "ចាប់ពី")} type="date" value={rangeFrom} onChange={(event) => setRangeFrom(event.target.value)} />
                  <Field label={t("To", "ដល់")} type="date" value={rangeTo} onChange={(event) => setRangeTo(event.target.value)} />
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {WEEKDAYS.map(([en, km], index) => (
                    <button
                      type="button"
                      key={en}
                      aria-pressed={weekdays[index]}
                      onClick={() => setWeekdays((current) => current.map((selected, i) => (i === index ? !selected : selected)))}
                      className={`border px-2.5 py-1.5 font-mono text-[10px] ${weekdays[index] ? "border-cyan-300 text-cyan-100" : "border-gray-700 text-gray-500"}`}
                    >
                      {t(en, km)}
                    </button>
                  ))}
                  <button type="button" className="bg-red-600 px-3 py-1.5 text-[10px] font-bold" onClick={addRange}>
                    {t("Add range", "បន្ថែមជួរ")}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <b className="mr-1 text-xs">{t("Selected dates", "កាលបរិច្ឆេទបានជ្រើស")} ({dates.length})</b>
                {dates.map((date) => (
                  <button
                    type="button"
                    key={date}
                    onClick={() => toggleDate(date)}
                    aria-label={t(`Remove ${date}`, `ដក ${date}`)}
                    className="inline-flex items-center gap-1 border border-cyan-400/40 bg-cyan-400/10 px-2 py-1 text-[11px] text-cyan-100"
                  >
                    {formattedDate(date)} <span aria-hidden="true">×</span>
                  </button>
                ))}
                {dates.length > 0 && (
                  <button type="button" className="text-xs text-red-300 underline" onClick={() => setDates([])}>
                    {t("Clear", "សម្អាត")}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="cp-frame p-[1px]">
        <div className="bg-gray-900 p-4 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] tracking-[0.25em] text-cyan-300">{t("// MOVIE ROWS", "// ជួរភាពយន្ត")}</p>
              <h2 className="mt-1 text-lg font-extrabold">{t("Movies, halls and times", "ភាពយន្ត សាល និងម៉ោង")}</h2>
            </div>
            <button type="button" className="cp-btn cp-btn-cyan motion-reduce:transition-none" onClick={() => addRow()}>
              <span className="cp-btn-face bg-cyan-400/15 px-4 py-2 text-sm text-cyan-100"><Plus size={15} className="mr-1 inline" />{t("Add movie row", "បន្ថែមជួរភាពយន្ត")}</span>
            </button>
          </div>

          {rows.length === 0 && (
            <p className="border border-dashed border-gray-700 p-5 text-center text-sm text-gray-400">
              {t("Add a movie row to start building your schedule.", "បន្ថែមជួរភាពយន្តដើម្បីចាប់ផ្តើមកំណត់កាលវិភាគ។")}
            </p>
          )}

          <div className="space-y-3">
            {rows.map((row, index) => {
              const movie = moviesById.get(Number(row.movieId));
              const hall = hallsById.get(Number(row.hallId));
              const rowTitle = movie?.title || row.movieTitle || t("Choose a movie", "ជ្រើសភាពយន្ត");
              return (
                <article key={row.id} className="cp-clip-sm border border-gray-800 bg-gray-950/50 p-3 sm:p-4">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <b className="font-mono text-xs text-cyan-200">{t(`ROW ${index + 1}`, `ជួរ ${index + 1}`)} · {rowTitle}</b>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        className="bg-gray-800 px-2.5 py-1.5 text-xs"
                        onClick={() => addRow({ ...row, id: undefined, times: [...row.times] })}
                        aria-label={t("Duplicate row", "ចម្លងជួរ")}
                      >
                        <Copy size={14} />
                      </button>
                      <button
                        type="button"
                        className="bg-gray-800 px-2.5 py-1.5 text-xs text-red-300"
                        onClick={() => setRows((current) => current.filter((item) => item.id !== row.id))}
                        aria-label={t("Remove row", "លុបជួរ")}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-3">
                    <label className="text-xs text-gray-400">
                      {t("Movie (Now Showing)", "ភាពយន្ត (កំពុងចាក់)")}
                      <select
                        value={row.movieId}
                        onChange={(event) => updateRow(row.id, { movieId: event.target.value, movieTitle: "" })}
                        className="mt-1 w-full bg-gray-800 p-2 text-sm"
                      >
                        {!movies.some((item) => Number(item.id) === Number(row.movieId)) && row.movieId && (
                          <option value={row.movieId}>{row.movieTitle || rowTitle}</option>
                        )}
                        {movies.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
                      </select>
                    </label>
                    <label className="text-xs text-gray-400">
                      {t("Hall", "សាល")}
                      <select
                        value={row.hallId}
                        onChange={(event) => updateRow(row.id, { hallId: event.target.value })}
                        className="mt-1 w-full bg-gray-800 p-2 text-sm"
                      >
                        {halls.map((item) => (
                          <option key={item.hall_id} value={item.hall_id}>
                            {item.cinema} · {item.hall_name} · {t("Floor", "ជាន់")} {item.floor} · {item.capacity} {t("seats", "កៅអី")}
                          </option>
                        ))}
                      </select>
                      {hall && <span className="mt-1 block text-[10px] text-gray-500">{hall.capacity} {t("seats", "កៅអី")}</span>}
                    </label>
                    <label className="text-xs text-gray-400">
                      {t("Screen type", "ប្រភេទអេក្រង់")}
                      <select
                        value={row.screenType}
                        onChange={(event) => updateRow(row.id, { screenType: event.target.value })}
                        className="mt-1 w-full bg-gray-800 p-2 text-sm"
                      >
                        {SCREEN_TYPES.map((screen) => <option key={screen} value={screen}>{screen}</option>)}
                      </select>
                    </label>
                  </div>

                  {row.scopeDate && (
                    <p className="mt-2 text-[11px] text-yellow-200">
                      {t("Copied for", "បានចម្លងសម្រាប់")} {formattedDate(row.scopeDate)} · ${Number(row.copiedBasePrice || 0).toFixed(2)}
                    </p>
                  )}

                  <div className="mt-3">
                    <p className="mb-2 text-xs text-gray-400">{t("Times", "ម៉ោង")}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {row.times.map((time) => (
                        <button
                          type="button"
                          key={time}
                          onClick={() => updateRow(row.id, { times: row.times.filter((item) => item !== time) })}
                          className="border border-cyan-400/40 bg-cyan-400/10 px-2.5 py-1 text-xs text-cyan-100"
                          aria-label={t(`Remove time ${time}`, `ដកម៉ោង ${time}`)}
                        >
                          {time} <span aria-hidden="true">×</span>
                        </button>
                      ))}
                      {row.times.length === 0 && <span className="text-xs text-gray-600">{t("No times added yet.", "មិនទាន់បន្ថែមម៉ោងទេ។")}</span>}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <input
                        type="time"
                        value={timeDrafts[row.id] || "10:00"}
                        onChange={(event) => setTimeDrafts((current) => ({ ...current, [row.id]: event.target.value }))}
                        aria-label={t("Choose a showtime", "ជ្រើសម៉ោងបញ្ចាំង")}
                        className="bg-gray-800 p-2 text-sm"
                      />
                      <button
                        type="button"
                        className="bg-red-600 px-3 py-2 text-xs font-bold"
                        onClick={() => addTime(row.id, timeDrafts[row.id] || "10:00")}
                      >
                        {t("Add time", "បន្ថែមម៉ោង")}
                      </button>
                      {PRESET_TIMES.map((time) => (
                        <button
                          type="button"
                          key={time}
                          disabled={row.times.includes(time)}
                          onClick={() => addTime(row.id, time)}
                          className="bg-gray-800 px-2.5 py-2 text-[11px] disabled:opacity-40"
                        >
                          {time}
                        </button>
                      ))}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="mt-5 border-t border-gray-800 pt-4">
            <p className="mb-3 font-mono text-[10px] tracking-[0.25em] text-cyan-300">{t("// PRICE", "// តម្លៃ")}</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <PriceInput
                label={t("Base price ($)", "តម្លៃមូលដ្ឋាន ($)")}
                min={0.01}
                value={basePrice}
                onChange={setBasePrice}
                t={t}
              />
              <PriceInput
                label={t("Weekend surcharge ($)", "បន្ថែមចុងសប្តាហ៍ ($)")}
                value={weekendSurcharge}
                onChange={setWeekendSurcharge}
                t={t}
              />
              <PriceInput
                label={t("Matinee discount ($)", "បញ្ចុះតម្លៃវគ្គព្រឹក ($)")}
                value={matineeDiscount}
                onChange={setMatineeDiscount}
                t={t}
              />
            </div>
            <p className="mt-2 text-[11px] text-gray-500">
              {t("Weekend surcharge applies Friday–Sunday. Matinee discount applies before 12:00. Final price never goes below $0.", "បន្ថែមតម្លៃថ្ងៃសុក្រ-អាទិត្យ។ បញ្ចុះតម្លៃមុនម៉ោង ១២:០០។ តម្លៃចុងក្រោយមិនទាបជាង $0។")}
            </p>
            {invalidBasePrice && <p className="mt-2 text-xs text-red-300">{t("Base price must be greater than $0.", "តម្លៃមូលដ្ឋានត្រូវធំជាង $0។")}</p>}
          </div>
        </div>
      </section>

      <section className="cp-frame p-[1px]">
        <div className="bg-gray-900 p-4 sm:p-6">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] tracking-[0.25em] text-cyan-300">{t("// PREVIEW", "// មើលជាមុន")}</p>
              <h2 className="mt-1 text-lg font-extrabold">{t("Review showtimes before creating", "ពិនិត្យម៉ោងបញ្ចាំងមុនបង្កើត")}</h2>
              <p className="mt-1 text-xs text-gray-400">
                {t(
                  `${slots.length} slots: ${counts.OK} OK, ${counts.CONFLICT} conflicts, ${counts.DUPLICATE} duplicates, ${counts.PAST} past`,
                  `${slots.length} ម៉ោង៖ ${counts.OK} ល្អ, ${counts.CONFLICT} ជាន់គ្នា, ${counts.DUPLICATE} ស្ទួន, ${counts.PAST} កន្លងផុត`
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <Field label={t("Source week starts", "សប្តាហ៍ដើមចាប់ពី")} type="date" value={sourceWeek} onChange={(event) => setSourceWeek(event.target.value)} />
              <button type="button" disabled={copyingWeek || existingLoading} onClick={copyWeek} className="bg-gray-800 px-3 py-2 text-xs disabled:opacity-50">
                {copyingWeek ? <Loader2 className="inline animate-spin motion-reduce:animate-none" size={14} /> : <CalendarDays className="mr-1 inline" size={14} />}
                {t("Copy a week (+7 days)", "ចម្លងសប្តាហ៍ (+៧ ថ្ងៃ)")}
              </button>
            </div>
          </div>

          {copyError && <p role="alert" className="mb-3 text-xs text-red-300">{t(copyError, copyError)}</p>}
          {existingError && (
            <p role="alert" className="mb-3 text-xs text-red-300">
              {t("Could not load existing showtimes; creation is disabled until conflicts can be checked.", "មិនអាចទាញយកម៉ោងបញ្ចាំងដែលមានទេ។ បិទការបង្កើតរហូតដល់អាចពិនិត្យការជាន់គ្នា។")} {t(existingError, existingError)}
            </p>
          )}
          {existingLoading && <p className="mb-3 text-xs text-cyan-200">{t("Checking existing showtimes…", "កំពុងពិនិត្យម៉ោងបញ្ចាំងដែលមាន…")}</p>}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-gray-800">
                  <th className="p-2"><span className="sr-only">{t("Select", "ជ្រើស")}</span></th>
                  <th className="p-2">{t("Date", "កាលបរិច្ឆេទ")}</th>
                  <th className="p-2">{t("Time", "ម៉ោង")}</th>
                  <th className="p-2">{t("Movie", "ភាពយន្ត")}</th>
                  <th className="p-2">{t("Hall", "សាល")}</th>
                  <th className="p-2">{t("Screen", "អេក្រង់")}</th>
                  <th className="p-2">{t("Price", "តម្លៃ")}</th>
                  <th className="p-2">{t("Status", "ស្ថានភាព")}</th>
                </tr>
              </thead>
              <tbody>
                {slots.map((slot) => (
                  <tr key={slot.id} className="border-b border-gray-900/70">
                    <td className="p-2">
                      <input
                        type="checkbox"
                        checked={slot.status === "OK" && checked.has(slot.id)}
                        disabled={slot.status !== "OK" || existingLoading || Boolean(existingError)}
                        onChange={(event) => setChecked((current) => {
                          const next = new Set(current);
                          if (event.target.checked) next.add(slot.id);
                          else next.delete(slot.id);
                          return next;
                        })}
                        aria-label={t(`Select ${slot.movie.title} ${slot.date} ${slot.time}`, `ជ្រើស ${slot.movie.title} ${slot.date} ${slot.time}`)}
                      />
                    </td>
                    <td className="p-2 whitespace-nowrap">{formattedDate(slot.date)}</td>
                    <td className="p-2 font-mono">{slot.time}</td>
                    <td className="p-2">{slot.movie.title}</td>
                    <td className="p-2">{slot.hall.hall_name}</td>
                    <td className="p-2">{slot.screenType}</td>
                    <td className="p-2">${slot.basePrice.toFixed(2)}</td>
                    <td className="p-2">
                      <span className={`font-mono font-bold ${slot.status === "OK" ? "text-green-300" : slot.status === "PAST" ? "text-gray-500" : "text-red-300"}`}>
                        {statusLabel(slot.status)}
                      </span>
                      {slot.reason && <span className="ml-1 text-[10px] text-gray-500">{slot.reason}</span>}
                    </td>
                  </tr>
                ))}
                {slots.length === 0 && (
                  <tr>
                    <td colSpan="8" className="p-6 text-center text-gray-500">
                      {t("Choose dates, add a movie row and select at least one time to see the preview.", "ជ្រើសកាលបរិច្ឆេទ បន្ថែមជួរភាពយន្ត និងម៉ោង ដើម្បីមើលជាមុន។")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {slots.length > 300 && (
            <p className="mt-3 text-xs text-yellow-200">{t("The preview exceeds the 300-showtime server limit. Reduce dates, rows or times.", "ការមើលជាមុនលើសកំណត់ ៣០០ ម៉ោង។ កាត់បន្ថយកាលបរិច្ឆេទ ជួរ ឬម៉ោង។")}</p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={createSelected}
              disabled={creating || retrying || selectedCount === 0 || existingLoading || Boolean(existingError) || slots.length > 300 || invalidBasePrice}
              className="cp-btn cp-btn-red motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-40"
            >
              <span className="cp-btn-face bg-red-600 px-5 py-3 text-sm font-bold text-white">
                {creating && <Loader2 className="mr-2 inline animate-spin motion-reduce:animate-none" size={15} />}
                {creating ? t("Creating showtimes…", "កំពុងបង្កើតម៉ោង…") : t(`Create ${selectedCount} showtime(s)`, `បង្កើត ${selectedCount} ម៉ោង`)}
              </span>
            </button>
            <span className="text-xs text-gray-500">{t("Only OK checked slots are sent.", "ផ្ញើតែម៉ោងល្អដែលបានធីកប៉ុណ្ណោះ។")}</span>
          </div>
        </div>
      </section>

      {result && (
        <section className="cp-frame p-[1px]" aria-live="polite">
          <div className="bg-gray-900 p-4 sm:p-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] tracking-[0.25em] text-cyan-300">{t("// RESULT", "// លទ្ធផល")}</p>
                <h2 className="mt-1 text-lg font-extrabold">{t("Bulk creation result", "លទ្ធផលការបង្កើតច្រើន")}</h2>
                <p className="text-xs text-gray-400">
                  {t(`${result.created} created · ${result.skipped} skipped · ${result.failed} failed`, `${result.created} បានបង្កើត · ${result.skipped} បានរំលង · ${result.failed} បរាជ័យ`)}
                </p>
              </div>
              {result.entries.some((entry) => !entry.result.ok) && (
                <button type="button" disabled={retrying || creating} onClick={retryFailed} className="bg-gray-800 px-3 py-2 text-xs disabled:opacity-50">
                  {retrying ? <Loader2 className="mr-1 inline animate-spin motion-reduce:animate-none" size={14} /> : null}
                  {t("Retry failed", "ព្យាយាមម្តងទៀត")}
                </button>
              )}
            </div>
            <ul className="max-h-64 space-y-2 overflow-auto text-xs">
              {result.entries.map((entry, index) => (
                <li key={`${entry.slot?.id || "err"}-${index}`} className={`border p-2 ${entry.result.ok ? "border-green-500/30 text-green-200" : "border-red-500/30 text-red-200"}`}>
                  <b>{entry.slot ? `${formattedDate(entry.slot.date)} ${entry.slot.time} · ${entry.slot.movie.title} · ${entry.slot.hall.hall_name}` : ""}</b>
                  <span className="ml-2">{entry.result.ok ? t("Created", "បានបង្កើត") : t("Not created", "មិនបានបង្កើត")}</span>
                  {!entry.result.ok && <span className="ml-2 text-gray-400">{t(entry.result.error || "Unknown error", entry.result.error || "មិនស្គាល់កំហុស")}</span>}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}

function PriceInput({ label, value, onChange, t, min = 0 }) {
  return (
    <label className="text-xs text-gray-400">
      {label}
      <input
        type="number"
        min={min}
        step="0.5"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={(event) => onChange(String(Math.max(min, Number(event.target.value) || min)))}
        className="mt-1 w-full bg-gray-800 p-2 text-sm"
        aria-label={t(label, label)}
      />
    </label>
  );
}
