// Parses tools/scenes/*.scene into the data used by the in-app video walkthroughs (js/video.js).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const KINDS = new Set(["client", "lb", "gw", "svc", "cache", "db", "queue", "worker", "store", "cdn", "dns", "ext", "search"]);
const STEP_TYPE = { ">": "req", "~>": "res", "*>": "async" };

export function buildScenes(dir, chapters, errors) {
  const scenes = {};
  for (const f of readdirSync(dir).filter(x => x.endsWith(".scene")).sort()) {
    let scene, flow;
    readFileSync(join(dir, f), "utf8").split("\n").forEach((raw, n) => {
      const line = raw.trim(), at = `${f}:${n + 1}`;
      if (!line) return;
      if (line.startsWith("@")) {
        const id = line.slice(1);
        if (!chapters.has(id)) errors.push(`${at}: no chapter "${id}"`);
        if (scenes[id]) errors.push(`${at}: duplicate scene ${id}`);
        scene = scenes[id] = { nodes: {}, flows: [] }; flow = null;
      } else if (line.startsWith("nodes:")) {
        const cells = new Set();
        for (const part of line.slice(6).split(";")) {
          const m = part.trim().match(/^(\S+) (\S+) ([0-2]),(\d) (.+)$/);
          if (!m) { errors.push(`${at}: bad node "${part}"`); continue; }
          const [, id, kind, x, y, label] = m;
          if (!KINDS.has(kind)) errors.push(`${at}: unknown kind ${kind}`);
          if (scene.nodes[id]) errors.push(`${at}: duplicate node ${id}`);
          if (cells.has(x + "," + y)) errors.push(`${at}: two nodes at ${x},${y}`);
          cells.add(x + "," + y);
          scene.nodes[id] = { kind, x: +x, y: +y, label };
        }
      } else if (line.startsWith("# ")) {
        flow = { title: line.slice(2), steps: [] }; scene.flows.push(flow);
      } else {
        const p = line.split("|").map(s => s.trim());
        if (p.length !== 3 || !flow) { errors.push(`${at}: bad step`); return; }
        const m = p[0].match(/^([a-z0-9]+)(?:(~>|\*>|>)([a-z0-9,]+))?$/);
        if (!m) { errors.push(`${at}: bad route "${p[0]}"`); return; }
        const [, from, arrow, to] = m, targets = to ? to.split(",") : [];
        for (const id of [from, ...targets]) if (!scene.nodes[id]) errors.push(`${at}: unknown node ${id}`);
        flow.steps.push({ from, to: targets, type: arrow ? STEP_TYPE[arrow] : "work", label: p[1], say: p[2] });
      }
    });
  }
  return scenes;
}
