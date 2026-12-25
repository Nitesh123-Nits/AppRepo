---
id: rn-m01
module: rn-m01
title: JavaScript, TypeScript and the Platform
blurb: What React Native is and how it is built, the JavaScript and TypeScript you need (closures, promises, async/await, the event loop), and a working Android and iOS environment.
mins: 55
objectives: Explain what React Native is and how its architecture differs from a WebView and from Flutter | Write modern JavaScript and typed TypeScript using functions, closures, objects and arrays | Predict the order of synchronous code, microtasks and timers in the event loop | Set up an Expo or bare React Native project that runs on Android and iOS
prereqs:
links: React Native introduction | https://reactnative.dev/docs/getting-started ;; Set up your environment | https://reactnative.dev/docs/set-up-your-development-environment ;; TypeScript handbook | https://www.typescriptlang.org/docs/handbook/intro.html ;; Expo documentation | https://docs.expo.dev
---
## Introduction to React Native

React Native lets you build Android and iOS apps with **React** and **TypeScript or JavaScript**. Your components are not rendered in a WebView: they become **real native views** (`UIView` on iOS, Android `View`), so buttons, text inputs and scroll views look and behave like the platform's own.

```
Your code (React + TypeScript)  ->  JavaScript engine (Hermes)  ->  native views and modules
```

Two ways to start:

- **Expo** (recommended by the React Native team for new apps): a framework and toolchain that handles builds, routing (Expo Router), many native modules and over-the-air updates. `npx create-expo-app@latest`.
- **React Native Community CLI / bare**: you own the `android/` and `ios/` projects directly. More control, more maintenance.

> [!NOTE] Coming from Spring: React Native is the presentation layer only. Think of the JS side as a thin client that calls your Spring Boot APIs. State, data fetching and error handling are your job, just as with any client.

Compared with Flutter, React Native uses the platform's own widgets and the JavaScript ecosystem; Flutter draws its own pixels with Dart. The comparison page covers the trade-offs.

## React Native architecture

Modern React Native (the **New Architecture**) has these pieces:

- **JavaScript runtime:** the **Hermes** engine runs your bundle (compiled to bytecode).
- **JSI (JavaScript Interface):** a C++ layer that lets JavaScript hold direct references to native objects and call them synchronously, without serialising to JSON.
- **Fabric:** the renderer. It turns the React element tree into a C++ shadow tree, computes layout (Yoga, a Flexbox engine), and mounts native views.
- **TurboModules:** native modules loaded lazily and called through JSI.

The old design (a bridge that sent asynchronous JSON messages between two worlds) is gone: React Native 0.82 made the New Architecture the only runtime option, and later releases keep removing the legacy code. Later modules cover each piece in depth. For now keep the picture: **React describes UI, Fabric mounts native views, JSI connects JavaScript to native code.**

## JavaScript fundamentals

JavaScript is dynamically typed, single-threaded and event-driven. Values are primitives (`string`, `number`, `boolean`, `null`, `undefined`, `bigint`, `symbol`) or objects (including arrays and functions). Equality: use `===`, which does not coerce types; `==` does and surprises people (`0 == ""` is true).

```ts
const price = 120;
const label = `Total: ${price * 1.18}`;   // template literal
if (price === 120) { /* strict equality */ }
const maybe = user?.address?.city ?? "unknown"; // optional chaining + nullish coalescing
```

Falsy values are `false`, `0`, `""`, `null`, `undefined`, `NaN`. `??` only replaces `null` and `undefined`, while `||` replaces every falsy value, which is why `count || 10` is a bug when `count` is a valid `0`.

## TypeScript fundamentals

TypeScript adds **static types** that are checked at build time and erased at runtime. For a Java developer it feels familiar, with two differences: typing is **structural** (a value fits a type if it has the right shape, no `implements` needed) and types can be unions.

```ts
type Role = "admin" | "member";           // union of literals

interface User {
  id: number;
  name: string;
  role: Role;
  email?: string;                          // optional
}

function greet(u: User): string {
  return `Hello ${u.name}`;
}

type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string };   // discriminated union

function unwrap<T>(r: ApiResult<T>): T {
  if (r.ok) return r.data;                 // narrowed by the "ok" check
  throw new Error(r.error);
}
```

Turn on `"strict": true` in `tsconfig.json`. Prefer `unknown` over `any` for data you have not validated, and validate untrusted JSON at the boundary (for example with Zod) because types do not exist at runtime.

## Modern ES6+

Features you will use daily:

```ts
const { id, name, ...rest } = user;            // destructuring and rest
const merged = { ...defaults, ...overrides };  // object spread (later keys win)
const next = [...items, newItem];              // array spread: copy, do not mutate
const ids = items.map(i => i.id);              // arrow functions
import { fetchUser } from "./api";             // ES modules
export default function App() {}
```

Arrow functions capture `this` lexically, so React components are plain functions and `this` rarely matters. Use `const` by default, `let` when you must reassign, never `var`.

## Variables and data types

`const` prevents reassigning the **binding**, not mutating the object it points to. Numbers are IEEE-754 doubles, so `0.1 + 0.2 !== 0.3`; for money use integer minor units (paise, cents) or a decimal library.

```ts
const cart = { items: [] as string[] };
cart.items.push("book");        // allowed: the object is mutable
// cart = {};                   // error: reassigning a const

const total: number = 1999;     // minor units: 19.99
const big: bigint = 9007199254740993n;
```

TypeScript infers most types, so annotate function parameters and public return types, and let local variables infer.

## Functions and closures

Functions are first-class values. A **closure** is a function plus the variables of the scope where it was created, which stay alive as long as the function does.

```ts
function makeCounter(start = 0) {
  let count = start;
  return { next: () => ++count, reset: () => { count = start; } };
}
const c = makeCounter();
c.next(); c.next();    // 2
```

Closures are central to React: every render creates new functions that capture that render's props and state. A **stale closure** bug happens when a callback (for example inside `setInterval` or `useEffect`) keeps using values from an old render. Fixes: list the value in the effect's dependencies, use the functional update form `setCount(c => c + 1)`, or hold the latest value in a ref.

## Objects and arrays

Objects are key-value maps; arrays are ordered lists. React state must be treated as **immutable**: create new objects and arrays instead of changing the old ones, so React can detect changes by reference.

```ts
const added   = [...todos, { id: 4, title: "Test", done: false }];
const toggled = todos.map(t => (t.id === 2 ? { ...t, done: !t.done } : t));
const removed = todos.filter(t => t.id !== 3);
const sorted  = [...todos].sort((a, b) => a.title.localeCompare(b.title)); // copy first, sort mutates
const byId    = Object.fromEntries(todos.map(t => [t.id, t]));
```

`map`, `filter`, `reduce`, `find`, `some` and `every` replace most loops. `structuredClone` makes a deep copy when you really need one.

## Promises

A `Promise` represents a value that will exist later. It is `pending`, then `fulfilled` or `rejected`.

```ts
fetch("https://api.example.com/users/1")
  .then(res => {
    if (!res.ok) throw new Error(`HTTP ${res.status}`);   // fetch does not reject on 404 or 500
    return res.json();
  })
  .then(user => console.log(user.name))
  .catch(err => console.error(err))
  .finally(() => setLoading(false));

const [a, b] = await Promise.all([loadUser(), loadOrders()]);   // run in parallel, fail fast
const results = await Promise.allSettled([p1, p2]);              // wait for all, never reject
```

Important detail: `fetch` only rejects on network failure, so always check `res.ok`.

## Async/await

`async`/`await` is syntax over promises: `await` pauses the function (not the thread) until the promise settles, and errors become ordinary `try`/`catch`.

```ts
async function loadProfile(id: number): Promise<User> {
  try {
    const res = await fetch(`https://api.example.com/users/${id}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as User;
  } catch (e) {
    logError(e);
    throw e;                       // let the caller decide
  }
}
```

Avoid awaiting independent calls one after another (use `Promise.all`), never ignore a returned promise (`no-floating-promises` lint), and remember an `async` function always returns a promise.

## Event loop

JavaScript runs your code on **one thread**, with a call stack, a **microtask queue** (promise callbacks) and a **task queue** (timers, I/O, UI events). After the stack empties, all microtasks run, then the next task.

```ts
console.log("1");
setTimeout(() => console.log("2"), 0);
Promise.resolve().then(() => console.log("3"));
console.log("4");
// 1, 4, 3, 2
```

In React Native this one JavaScript thread also runs your components and event handlers, so a long synchronous loop **freezes the app logic** (touch handlers, state updates) even though native scrolling may still feel smooth. Break up heavy work, move it to native code, or use a worklet or background mechanism.

## Android and iOS development environment

Expo's quickest path needs only Node.js and a phone:

```bash
npx create-expo-app@latest my-app
cd my-app
npx expo start        # scan the QR code with Expo Go, or press a / i for an emulator or simulator
```

Check the current required Node.js version in the documentation (recent React Native releases need a modern LTS Node, for example 22.11 or later for 0.84). For native builds and custom native code you need:

- **Android:** Android Studio, the Android SDK and platform tools, a recent JDK, `ANDROID_HOME` set, and an emulator or a device with USB debugging.
- **iOS (macOS only):** Xcode with command line tools, an iOS simulator, CocoaPods or the bundled prebuilt dependencies, and an Apple ID for device builds.

`npx expo run:android` and `npx expo run:ios` create a **development build** with your native code. Expo Go is for learning and cannot run arbitrary native modules. Run `npx expo-doctor` (or `npx react-native doctor` in a bare project) to find environment problems, and learn to read the native build logs, because most setup failures are Gradle or CocoaPods errors.

## Summary

React Native renders real native views from React components, executed by the Hermes engine and connected to native code through JSI and Fabric. Write strict TypeScript, treat data as immutable, use async/await with explicit error handling, and remember that one JavaScript thread runs everything, so long synchronous work blocks the app. Start with Expo for speed, and set up Android Studio and Xcode when you need native builds.

## Knowledge check

### What does React Native render your components to?
- HTML inside a WebView
- A canvas drawn by its own engine
- [x] Real native views such as `UIView` and Android `View`
- Images produced on a server
Why: React Native maps components like `View` and `Text` to platform widgets. Flutter is the one that draws its own pixels.

### Which statement about `fetch` is correct?
- It rejects on every HTTP error status
- It automatically parses JSON
- [x] It rejects only on network failure, so you must check `response.ok`
- It cannot be used with async/await
Why: A 404 or 500 response still resolves. You must check `ok` or `status` yourself.

### What is the output order?
```ts
console.log("A");
setTimeout(() => console.log("B"), 0);
Promise.resolve().then(() => console.log("C"));
console.log("D");
```
- A, B, C, D
- A, C, D, B
- [x] A, D, C, B
- A, D, B, C
Why: Synchronous code runs first (A, D), then microtasks such as promise callbacks (C), then the timer task (B).

### Why is `count || 10` risky when `count` can legitimately be `0`?
- `||` throws for numbers
- `0` is truthy in JavaScript
- [x] `||` replaces every falsy value, including 0, so `0` becomes 10
- It changes the type of `count`
Why: Use `count ?? 10`, which only replaces `null` and `undefined`.

### Why does a long synchronous loop in an event handler hurt a React Native app?
- Native views stop existing
- Hermes crashes on loops
- [x] The single JavaScript thread cannot handle touches, state updates or renders until it finishes
- The loop runs on the UI thread
Why: JavaScript runs your components and handlers on one thread. Long synchronous work delays everything on it.

## Exercises

### Type a discriminated union {easy}
Write a TypeScript type `LoadState<T>` with three states: `loading`, `success` (with `data`) and `error` (with `message`), and a function `describe` that returns a string for each.
Expected: The compiler forces handling of all three cases.
Hint: Give each variant a literal `status` property.
Solution:
```ts
type LoadState<T> =
  | { status: "loading" }
  | { status: "success"; data: T }
  | { status: "error"; message: string };

function describe<T>(s: LoadState<T>): string {
  switch (s.status) {
    case "loading": return "Loading...";
    case "success": return `Loaded: ${JSON.stringify(s.data)}`;
    case "error":   return `Failed: ${s.message}`;
  }
}
```
Explain: The `status` literal is the discriminant, so TypeScript narrows `s` in each case branch. With `strict` enabled, adding a new variant makes the switch non-exhaustive and the function stops compiling until it is handled. Reference code, not executed here.

### A debounce function with a closure {medium}
Write `debounce(fn, ms)` that returns a function which delays calling `fn` until `ms` milliseconds have passed without another call.
Input: three calls within 100 ms, ms = 300
Expected: `fn` runs once, 300 ms after the last call
Hint: Keep the timer id in a variable captured by the returned function.
Solution:
```ts
function debounce<A extends unknown[]>(fn: (...args: A) => void, ms: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (...args: A): void => {
    if (timer !== undefined) clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}

const search = debounce((q: string) => console.log("search", q), 300);
search("r"); search("re"); search("rea");   // logs once: "search rea"
```
Explain: The returned function closes over `timer`, so every call can cancel the previous pending one. This pattern is used for search boxes to avoid a request per keystroke. In a component, create the debounced function once (with `useMemo` or `useRef`), otherwise each render creates a new timer variable. Reference code, not executed here.

### Fetch in parallel with partial failure {hard}
Write `loadDashboard()` that fetches `/user`, `/orders` and `/offers` in parallel. If `/offers` fails, the dashboard should still return the other two with `offers: []`; if `/user` or `/orders` fail, it should throw.
Expected: A typed result and correct failure handling.
Hint: `Promise.allSettled` reports each outcome separately.
Solution:
```ts
async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return (await res.json()) as T;
}

async function loadDashboard(base: string) {
  const [user, orders, offers] = await Promise.allSettled([
    getJson<User>(`${base}/user`),
    getJson<Order[]>(`${base}/orders`),
    getJson<Offer[]>(`${base}/offers`),
  ]);
  if (user.status === "rejected") throw user.reason;
  if (orders.status === "rejected") throw orders.reason;
  return {
    user: user.value,
    orders: orders.value,
    offers: offers.status === "fulfilled" ? offers.value : [],
  };
}
```
Explain: `Promise.all` would reject as soon as any request fails. `allSettled` waits for all and lets you decide which failures are fatal. The three requests run concurrently, so the total time is the slowest one. Reference code, not executed here.

## Interview

### How is React Native different from a hybrid WebView app and from Flutter? {beginner}
Short: React Native renders real native views from JavaScript; a WebView app renders HTML, and Flutter draws its own pixels.
Detail: A WebView app (Cordova, Ionic with Capacitor) shows web content inside a browser component, so controls are web elements. React Native creates platform widgets and drives them from React. Flutter ships its own renderer and widgets in Dart. React Native therefore gets platform look and behaviour by default and uses the JavaScript ecosystem, while Flutter gives pixel-identical UI across platforms.
Mistake: Saying React Native "compiles to native". It runs JavaScript (Hermes bytecode) and creates native views.
Follow-up: What is Hermes? | When would you pick Expo over a bare project?

### Explain the JavaScript event loop and why it matters in React Native. {intermediate}
Short: One thread runs a call stack, a microtask queue and a task queue; everything in React Native's JavaScript layer shares it.
Detail: After the stack empties, the engine drains microtasks (promise callbacks) and then takes the next task such as a timer or an event. Because components, handlers and state updates run on this thread, a long synchronous computation blocks touches and rendering logic. Use `await` for I/O, split large jobs, move heavy work to native modules or worklets, and keep render functions cheap.
Mistake: Believing `async`/`await` makes CPU-heavy work parallel. It only avoids blocking while waiting.
Follow-up: What is the difference between a microtask and a macrotask? | How would you run CPU-heavy work off the JS thread?

### What is a stale closure and how do you avoid it in React? {advanced}
Short: A callback that keeps using values captured from an earlier render.
Detail: Every render creates new functions that close over that render's props and state. An effect or timer that was created in render 1 and never recreated still sees render 1's values. Avoid it by declaring all used values in the dependency array so the effect re-runs, by using functional state updates (`setN(n => n + 1)`), or by storing the latest value in a `useRef` that the callback reads. The `exhaustive-deps` lint rule catches most cases.
Mistake: Disabling the lint rule to silence the warning instead of fixing the dependencies.
Follow-up: When is a ref the right fix? | How does `useCallback` relate to stale closures?
