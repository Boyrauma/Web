import { useEffect, useState } from "react";
import { getVietnamDayKey } from "./dateInput.js";
import { getDispatchDayWindow } from "./dispatchCalendar.js";

export default function useVietnamToday() {
  const [todayKey, setTodayKey] = useState(() => getVietnamDayKey(new Date()));

  useEffect(() => {
    let timer;

    function syncDay() {
      window.clearTimeout(timer);
      const now = new Date();
      const dayKey = getVietnamDayKey(now);
      setTodayKey(dayKey);
      const { end } = getDispatchDayWindow(dayKey);
      timer = window.setTimeout(syncDay, Math.max(1, end - Date.now()));
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") syncDay();
    }

    syncDay();
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", syncDay);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", syncDay);
    };
  }, []);

  return todayKey;
}
