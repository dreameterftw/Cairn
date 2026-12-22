import { useSyncExternalStore } from "react";
import { Outlet } from "react-router-dom";
import { useText } from "../../lib/prefs";

function subscribe(notify: () => void) {
  window.addEventListener("online", notify);
  window.addEventListener("offline", notify);
  return () => {
    window.removeEventListener("online", notify);
    window.removeEventListener("offline", notify);
  };
}

export function useOnline() {
  return useSyncExternalStore(subscribe, () => navigator.onLine);
}

export function WorkerShell() {
  const t = useText();
  const online = useOnline();
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col print:max-w-none">
      {!online && (
        <p role="status" className="bg-ink px-4 py-2 text-center text-ground print:hidden">{t("You are offline.", "आप ऑफ़लाइन हैं।")}</p>
      )}
      <Outlet />
    </div>
  );
}
