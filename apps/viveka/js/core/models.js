import { clamp } from './util.js';
/** Small simulations for the systems lab. Each returns the series to draw and the facts to talk about. */

/** Three desks in a row; work arrives faster or slower than they can handle it. */
export function queueModel({ arrivals, a, b, c, days = 30 }) {
  const cap = [a, b, c], queue = [0, 0, 0], waiting = [], finished = [];
  for (let d = 0; d < days; d++) {
    let flow = arrivals;
    for (let i = 0; i < 3; i++) { queue[i] += flow; flow = Math.min(queue[i], cap[i]); queue[i] -= flow; }
    waiting.push(queue[0] + queue[1] + queue[2]); finished.push(flow);
  }
  const limit = Math.min(...cap);
  return { waiting, finished, queue: [...queue], limit: arrivals <= limit ? null : cap.indexOf(limit), perDay: finished.at(-1) };
}
/** A shop orders to refill its shelf, and deliveries take time. A long delay and a strong reaction make the stock swing. */
export function stockModel({ delay, reaction, days = 60 }) {
  const target = 100, pipeline = Array(delay).fill(20), stock = [];
  let level = target;
  for (let d = 0; d < days; d++) {
    const demand = d < 5 ? 20 : 26;
    level += delay ? pipeline.shift() : 0;
    level -= demand;
    const order = Math.max(0, demand + (target - level) * reaction / 100);
    if (delay) pipeline.push(order); else level += order;
    stock.push(level);
  }
  const late = stock.slice(-30), swing = Math.max(...late) - Math.min(...late);
  return { stock, swing, steady: swing < 15 };
}
/** A shared lake: fish grow back fastest when the lake is half full. */
export function fishModel({ harvest, years = 40 }) {
  const size = 100, growth = 0.5, fish = [], caught = [];
  let n = 80;
  for (let y = 0; y < years; y++) { const take = Math.min(n, harvest); n = clamp(n - take, 0, size); n = clamp(n + growth * n * (1 - n / size), 0, size); if (n < 1) n = 0; fish.push(n); caught.push(take); }
  return { fish, caught, total: Math.round(caught.reduce((x, y) => x + y, 0)), collapsed: fish.findIndex(f => f === 0) };
}
