"use client";
import BodyFigure from "@/components/lab/BodyFigure";
import { Ref } from "@/components/lab/ui";
import { useStore } from "@/lib/store";
const TASKS = [
  { title: "Three explanations", text: "Watch two strangers talk for two minutes, from where you can't hear them. Write what you saw, then three different explanations.", topic: "nonverbal-communication" },
  { title: "Sight without sound", text: "Watch five minutes of an unfamiliar drama on mute. Write what you think is happening, then replay it with sound. How many guesses held up?", topic: "facial-expressions" },
  { title: "Six stresses", text: "Say \"I didn't say you were late\" six times, stressing a different word each time. Write the six meanings.", topic: "vocal-tone" },
  { title: "The empty seat", text: "Notice where people sit as a waiting room or bus fills up. What rule are they following?", topic: "personal-space" },
  { title: "One shift", text: "In a conversation today, notice one change in pace, distance or voice. What was the topic just before it? Ask a gentle question.", topic: "conversation-shifts" },
  { title: "Two truths and a test", text: "Tell friends one true and one invented story on video. Compare how confident they are with how accurate they are.", topic: "microexpressions" },
];
export default function Observe() {
  const done = useStore((s) => s.done), ready = useStore((s) => s.ready), toggle = (id: string) => useStore.setState({ done: done.includes(id) ? done.filter((x) => x !== id) : [...done, id] });
  return <><BodyFigure /><h2 className="mt-14 text-[2rem]">Six exercises for real life</h2><p className="mt-3 max-w-prose text-muted">Observe people in public places kindly and briefly. Don't film, follow or confront anyone.</p><ul className="mt-6 grid gap-4 md:grid-cols-2">{TASKS.map((t) => { const on = ready && done.includes(`obs-${t.topic}`); return <li key={t.title} className="panel flex flex-col p-6"><h3 className="text-[1.35rem]">{t.title}</h3><p className="mt-2 flex-1 text-muted">{t.text}</p><div className="mt-5 flex items-center justify-between"><button className="chip" aria-pressed={on} onClick={() => toggle(`obs-${t.topic}`)}>{on ? "Done" : "Mark as done"}</button><Ref slug={t.topic}>Read the topic</Ref></div></li>; })}</ul></>;
}
