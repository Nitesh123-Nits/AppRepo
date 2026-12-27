"use client";
import { useEffect } from "react";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import { useStore } from "@/lib/store";
import { BASE } from "@/lib/routes";
import { startSync } from "@/lib/api";

export default function Providers({ children }: { children: React.ReactNode }) {
  const theme = useStore((s) => s.theme), depth = useStore((s) => s.depth), toast = useStore((s) => s.toast), ready = useStore((s) => s.ready);
  useEffect(() => {
    void Promise.resolve(useStore.persist.rehydrate()).then(() => useStore.setState({ ready: true }));
    const native = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();
    if ("serviceWorker" in navigator && location.protocol === "https:" && !native) navigator.serviceWorker.register(`${BASE}/sw.js`, { scope: `${BASE}/` }).catch(() => {});
    return startSync();
  }, []);
  useEffect(() => { if (ready) { document.documentElement.dataset.theme = theme; document.documentElement.dataset.depth = depth; } }, [theme, depth, ready]);
  return (
    <MotionConfig reducedMotion="user">
      {children}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-[90] flex justify-center px-4 lg:bottom-8">
        <AnimatePresence>{toast && <motion.p key={toast} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-md bg-ink px-4 py-2.5 text-[.95rem] font-medium text-bg shadow-2xl">{toast}</motion.p>}</AnimatePresence>
      </div>
    </MotionConfig>
  );
}
