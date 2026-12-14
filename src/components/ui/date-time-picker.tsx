"use client";

import { useEffect, useRef, useState } from "react";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { Button, Select } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

interface DateTimePickerProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function parseValue(value: string): Date {
  if (value) {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) return d;
  }
  const now = new Date();
  now.setMinutes(Math.ceil(now.getMinutes() / 5) * 5, 0, 0);
  return now;
}

function formatToLocalInput(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

export function DateTimePicker({
  value,
  onChange,
  placeholder = "Select date & time",
}: DateTimePickerProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const initial = parseValue(value);
  const [viewYear, setViewYear] = useState(initial.getFullYear());
  const [viewMonth, setViewMonth] = useState(initial.getMonth());
  const [selectedDate, setSelectedDate] = useState<Date>(initial);

  const hours24 = selectedDate.getHours();
  const ampm = hours24 >= 12 ? "PM" : "AM";
  const hour12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const minute = Math.floor(selectedDate.getMinutes() / 5) * 5;

  const openPopover = () => {
    const base = parseValue(value);
    setSelectedDate(base);
    setViewYear(base.getFullYear());
    setViewMonth(base.getMonth());
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const updateTime = (newHour12: number, newMinute: number, newAmPm: string) => {
    const next = new Date(selectedDate);
    let h24 = newHour12 % 12;
    if (newAmPm === "PM") h24 += 12;
    next.setHours(h24, newMinute, 0, 0);
    setSelectedDate(next);
  };

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleString("en-US", {
    month: "long",
    year: "numeric",
  });

  const displayLabel = value
    ? new Date(value).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : placeholder;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => (open ? setOpen(false) : openPopover())}
        className={cn(
          "flex h-9 w-full items-center justify-between rounded-md border border-slate-300 bg-white px-3 py-1 text-sm text-left focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:border-zinc-700 dark:bg-zinc-900 cursor-pointer",
          value
            ? "text-slate-900 dark:text-zinc-100"
            : "text-slate-400 dark:text-zinc-500"
        )}
      >
        <span className="truncate">{displayLabel}</span>
        <Calendar className="ml-2 h-4 w-4 shrink-0 text-slate-400" />
      </button>

      {open && (
        <div className="absolute left-0 z-50 mt-1 w-72 max-w-[calc(100vw-2rem)] rounded-lg border border-slate-200 bg-white p-3 shadow-lg dark:border-zinc-700 dark:bg-zinc-900">
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              onClick={prevMonth}
              className="rounded p-1 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-xs font-semibold">{monthLabel}</span>
            <button
              type="button"
              onClick={nextMonth}
              className="rounded p-1 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-slate-500 dark:text-zinc-400">
            {WEEKDAYS.map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {Array.from({ length: firstDayOfMonth }).map((_, idx) => (
              <div key={`empty-${idx}`} />
            ))}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const isSelected =
                selectedDate.getFullYear() === viewYear &&
                selectedDate.getMonth() === viewMonth &&
                selectedDate.getDate() === day;

              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => {
                    const next = new Date(selectedDate);
                    next.setFullYear(viewYear, viewMonth, day);
                    setSelectedDate(next);
                  }}
                  className={cn(
                    "h-7 w-7 mx-auto rounded-full flex items-center justify-center transition-colors cursor-pointer",
                    isSelected
                      ? "bg-emerald-600 text-white font-semibold dark:bg-emerald-500"
                      : "hover:bg-slate-100 dark:hover:bg-zinc-800"
                  )}
                >
                  {day}
                </button>
              );
            })}
          </div>

          <div className="mt-3 grid grid-cols-3 gap-1.5 border-t border-slate-200 pt-3 dark:border-zinc-800">
            <Select
              className="h-8 text-xs"
              value={hour12}
              onChange={(e) => updateTime(Number(e.target.value), minute, ampm)}
              aria-label="Hour"
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
                <option key={h} value={h}>
                  {pad2(h)}
                </option>
              ))}
            </Select>
            <Select
              className="h-8 text-xs"
              value={minute}
              onChange={(e) => updateTime(hour12, Number(e.target.value), ampm)}
              aria-label="Minute"
            >
              {Array.from({ length: 12 }, (_, i) => i * 5).map((m) => (
                <option key={m} value={m}>
                  {pad2(m)}
                </option>
              ))}
            </Select>
            <Select
              className="h-8 text-xs"
              value={ampm}
              onChange={(e) => updateTime(hour12, minute, e.target.value)}
              aria-label="AM or PM"
            >
              <option value="AM">AM</option>
              <option value="PM">PM</option>
            </Select>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-200 pt-2.5 dark:border-zinc-800">
            <div className="flex gap-1">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
              >
                Clear
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  const now = new Date();
                  now.setMinutes(Math.ceil(now.getMinutes() / 5) * 5, 0, 0);
                  setSelectedDate(now);
                  setViewYear(now.getFullYear());
                  setViewMonth(now.getMonth());
                }}
              >
                Today
              </Button>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                onChange(formatToLocalInput(selectedDate));
                setOpen(false);
              }}
            >
              OK
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
