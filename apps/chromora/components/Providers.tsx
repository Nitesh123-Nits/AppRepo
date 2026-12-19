"use client";
import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check } from "lucide-react";
import { useStore } from "@/lib/store";
import { BASE } from "@/lib/routes";

export default function Providers({ children }: { children: React.ReactNode }) {
  const theme = useStore((s) => s.theme);
  useEffect(() => {
    useStore.persist.rehydrate();
    if (!localStorage.getItem("chromora-v1") && window.matchMedia("(prefers-color-scheme: dark)").matches) useStore.getState().setTheme("dark");
    if ("serviceWorker" in navigator && location.protocol === "https:" && !(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()) navigator.serviceWorker.register(`${BASE}/sw.js`, { scope: `${BASE}/` }).catch(() => {});
  }, []);
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  return <>{children}<Toaster /></>;
}
function Toaster() {
  const toasts = useStore((s) => s.toasts);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[100] flex flex-col items-center gap-2 px-4" role="status" aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div key={t.id} layout initial={{ opacity: 0, y: 16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.97 }} transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="pointer-events-auto flex items-center gap-2.5 rounded-full border border-line bg-ink py-2 pl-2 pr-4 text-sm font-medium text-bg shadow-lift">
            <span className="grid h-6 w-6 place-items-center rounded-full ring-2 ring-bg/20" style={{ background: t.swatch ?? "rgb(var(--brand))" }}>
              <Check size={13} strokeWidth={3} className="text-white mix-blend-difference" />
            </span>
            {t.msg}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
