"use client";
import { useState } from "react";
import { Bar, Ref } from "@/components/lab/ui";
import { useStore } from "@/lib/store";

const OFFERS = [50, 40, 30, 20, 10, 5];
function Ultimatum() {
  const [ans, setAns] = useState<boolean[]>([]), at = ans.length;
  if (at < OFFERS.length) return <><Bar at={at} of={OFFERS.length} label={`Stranger ${at + 1} of ${OFFERS.length}`} /><p className="mt-6 max-w-prose">A stranger was given ₹100 to share with you. If you refuse the offer, neither of you gets anything.</p><p className="my-6 font-display text-[clamp(2rem,7vw,3.2rem)]">₹{OFFERS[at]} for you, ₹{100 - OFFERS[at]} for them</p><div className="flex gap-3"><button className="btn-main" onClick={() => setAns([...ans, true])}>Accept</button><button className="btn-line" onClick={() => setAns([...ans, false])}>Refuse</button></div></>;
  const no = OFFERS.filter((_, i) => !ans[i]), lost = no.reduce((a, b) => a + b, 0);
  return <><h2 className="text-[2rem]">{no.length ? `You gave up ₹${lost} to refuse unfair offers` : "You accepted every offer"}</h2><p className="mt-3 max-w-prose">{no.length ? "Pure self-interest would accept anything above zero. You paid to say that unfairness isn't acceptable." : "That earns the most money. In experiments many people refuse low offers, though it costs them."}</p><p className="mt-3 max-w-prose text-muted">In many countries offers under about 20 to 30% are often refused, and most people offer 40 to 50%. The numbers vary with culture. No real money is at stake here, so your answers may be more principled, or more relaxed, than usual. <Ref slug="negotiation-psychology">Read about negotiation</Ref></p><button className="btn-line mt-6" onClick={() => setAns([])}>Play again</button></>;
}
type Move = "C" | "D";
const PLAYERS = { "Tit for tat": "Began by cooperating, then copied your last move.", Grudger: "Cooperated until you betrayed them once, and then never again.", Hustler: "Tried betraying you now and then to see what would happen." } as const;
type Player = keyof typeof PLAYERS;
export function reply(p: Player, mine: Move[], round: number): Move { if (p === "Tit for tat") return mine.at(-1) ?? "C"; if (p === "Grudger") return mine.includes("D") ? "D" : "C"; return round % 3 === 2 ? "D" : mine.at(-1) === "D" ? "D" : "C"; }
const PAY: Record<string, [number, number]> = { CC: [3, 3], CD: [0, 5], DC: [5, 0], DD: [1, 1] };
function Dilemma() {
  const names = Object.keys(PLAYERS) as Player[], [who, setWho] = useState(0), [mine, setMine] = useState<Move[]>([]), [theirs, setTheirs] = useState<Move[]>([]), R = 10;
  const sum = (k: 0 | 1) => mine.reduce((a, m, i) => a + PAY[m + theirs[i]][k], 0), over = mine.length === R;
  const play = (m: Move) => { setTheirs([...theirs, reply(names[who], mine, mine.length)]); setMine([...mine, m]); };
  const again = () => { setWho((who + 1) % names.length); setMine([]); setTheirs([]); };
  return <><p className="max-w-prose">You and a partner each choose secretly, ten times. Both cooperate: 3 points each. Both betray: 1 each. If only one betrays, the betrayer gets 5 and the other gets nothing.</p>
    <div className="mt-6 grid grid-cols-[auto_repeat(10,minmax(0,1fr))] items-center gap-1.5" aria-hidden>{([["You", mine], ["Them", theirs]] as const).map(([l, m]) => [<span key={l} className="pr-2 text-muted">{l}</span>, ...Array.from({ length: R }, (_, i) => <i key={l + i} className={`aspect-square rounded-sm ${m[i] === "C" ? "bg-blue" : m[i] === "D" ? "bg-crimson" : "bg-raised"}`} />)])}</div>
    <p className="mt-3 text-muted" aria-live="polite">{mine.length ? `Round ${mine.length}: you ${mine.at(-1) === "C" ? "cooperated" : "betrayed"}, they ${theirs.at(-1) === "C" ? "cooperated" : "betrayed"}. ` : ""}You {sum(0)}, them {sum(1)}.</p>
    {over ? <><h2 className="mt-6 text-[2rem]">Together you made {sum(0) + sum(1)} of 60</h2><p className="mt-3 max-w-prose">{PLAYERS[names[who]]} That strategy is called {names[who].toLowerCase()}. {sum(0) + sum(1) >= 54 ? "Your cooperation was worth more to both of you than any single betrayal." : "Each betrayal won a round and cost the ones after it."}</p><p className="mt-3 max-w-prose text-muted">In Axelrod's famous tournaments, strategies that were nice, answered betrayal and then forgave did well over many rounds. <Ref slug="reciprocity">Read about reciprocity</Ref></p><button onClick={again} className="btn-line mt-6">Play a different partner</button></> : <div className="mt-6 flex gap-3"><button className="btn-main" onClick={() => play("C")}>Cooperate</button><button className="btn-line hover:border-crimson" onClick={() => play("D")}>Betray</button></div>}</>;
}
const WINS = [1000, 1250, 1500, 2000, 2500, 3500];
function Loss() {
  const [ans, setAns] = useState<boolean[]>([]), at = ans.length, first = ans.indexOf(true), done = at >= WINS.length || first >= 0;
  if (!done) return <><Bar at={at} of={WINS.length} label={`Offer ${at + 1}`} /><p className="mt-6">A fair coin is tossed once.</p><p className="my-5 font-display text-[clamp(1.7rem,6vw,2.7rem)]">Heads, you win ₹{WINS[at].toLocaleString("en-IN")}. Tails, you lose ₹1,000.</p><div className="flex gap-3"><button className="btn-main" onClick={() => setAns([...ans, true])}>Take the bet</button><button className="btn-line" onClick={() => setAns([...ans, false])}>No thanks</button></div></>;
  const r = first >= 0 ? WINS[first] / 1000 : 0;
  return <><h2 className="text-[2rem]">{r === 1 ? "You took an even bet" : r ? `You wanted about ${r} to 1` : "No offer was good enough"}</h2><p className="mt-3 max-w-prose">{r === 1 ? "For you, on this occasion, losing and winning ₹1,000 seem to weigh about the same." : r ? `You needed a possible win about ${r} times as large as the possible loss.` : "A chance of losing ₹1,000 outweighed even ₹3,500."} Every bet after the first would pay on average.</p><p className="mt-3 max-w-prose text-muted">People often ask for around twice as much. That ratio changes with the amounts, your finances and whether the money is real. Refusing a bet you can't afford is good sense and not a bias. <Ref slug="loss-aversion">Read about loss aversion</Ref></p><button className="btn-line mt-6" onClick={() => setAns([])}>Start again</button></>;
}
const GAMES = { "Split the money": Ultimatum, "Trust or betray": Dilemma, "Heads or tails": Loss };
export default function Decisions() {
  const [g, setG] = useState<keyof typeof GAMES>("Split the money"), G = GAMES[g], save = useStore((s) => s.result);
  return <><div role="group" aria-label="Experiment" className="mb-5 flex flex-wrap gap-2">{(Object.keys(GAMES) as (keyof typeof GAMES)[]).map((k) => <button key={k} className="chip" aria-pressed={g === k} onClick={() => { setG(k); save("decisions", `Played ${k}`); }}>{k}</button>)}</div><div className="panel p-6 sm:p-10"><G /></div></>;
}
