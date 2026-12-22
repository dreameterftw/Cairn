import { useEffect, useRef, useSyncExternalStore } from "react";
import { Outlet, ScrollRestoration } from "react-router-dom";
import { feel } from "../../lib/feel";
import { useText } from "../../lib/prefs";
import { useQueue } from "../../lib/queue";
import { useToasts } from "../../lib/toast";
import { scrollKey } from "../../lib/scroll";
import { MotionRoot } from "../MotionRoot";
import { Toaster } from "../Toaster";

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

/** Says how much is waiting, then confirms once it has really been sent. */
function SyncStatus() {
  const t = useText();
  const online = useOnline();
  const waiting = useQueue((s) => s.items.filter((i) => !i.refused).length);
  const before = useRef(0);
  const show = useToasts((s) => s.show);
  useEffect(() => {
    if (online && before.current > 0 && waiting === 0) { feel.settled(); show(t("✓ Synced", "✓ भेज दिया")); }
    before.current = waiting;
  }, [online, waiting, show, t]);
  if (online && !waiting) return null;
  return (
    <p role="status" className="bg-ink px-4 py-2 text-center text-ground print:hidden">
      {!online && t("You are offline.", "आप ऑफ़लाइन हैं।")} {waiting > 0 && t(`${waiting} saved on this phone.`, `${waiting} चीज़ें फ़ोन में सहेजी हैं।`)}
    </p>
  );
}

export function WorkerShell() {
  return (
    <MotionRoot>
      <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col lg:max-w-6xl lg:px-6 print:max-w-none">
        <SyncStatus />
        <Outlet />
      </div>
      <Toaster />
      <ScrollRestoration getKey={scrollKey} />
    </MotionRoot>
  );
}
