"use client";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

/** Dark is the default; the choice is remembered in localStorage + a cookie. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  useEffect(() => { setTheme((document.documentElement.dataset.theme as "dark" | "light") || "dark"); }, []);
  function flip() {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("cmt-theme", next); } catch {}
    document.cookie = `cmt-theme=${next};path=/;max-age=31536000;samesite=lax`;
    setTheme(next);
  }
  return (
    <button onClick={flip} aria-label={theme === "dark" ? "Light mode" : "Dark mode"} title={theme === "dark" ? "Light mode" : "Dark mode"}
      className={`relative flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 transition hover:bg-[var(--tint-2)] hover:text-ink ${className}`}>
      {theme === "dark" ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
    </button>
  );
}
