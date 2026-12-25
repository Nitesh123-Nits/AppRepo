---
id: rn-m06
module: rn-m06
title: Performance, Architecture and Testing
blurb: Measure and fix performance, reduce React re-rendering and start-up cost, structure a large codebase with modules and dependency injection, and test it from unit tests to Detox and Maestro with CI/CD.
mins: 60
objectives: Profile a React Native app and separate JavaScript, UI and native bottlenecks | Remove unnecessary renders and speed up lists and start-up | Organise a large app into modules with explicit boundaries and injected dependencies | Build a test pyramid with Jest, React Native Testing Library, and Detox or Maestro in CI
prereqs: rn-m05
links: Performance overview | https://reactnative.dev/docs/performance ;; Testing | https://reactnative.dev/docs/testing-overview ;; Detox | https://wix.github.io/Detox/ ;; Maestro | https://docs.maestro.dev
---
## Performance optimization

Rule one: **measure on a release build on a real mid-range device**. Development mode is slower by design (extra warnings, no optimisation), and simulators hide problems. Decide what you are fixing:

| Symptom | Likely cause |
|---|---|
| Taps and typing feel late, state updates lag | JavaScript thread busy (renders, heavy logic) |
| Scrolling and animations drop frames | UI thread busy (layout, big images, overdraw) or native work |
| Slow launch | Large bundle, eager initialisation, native module start-up |
| Memory growth | Leaks, large images, unbounded caches |

Typical wins: virtualise and memoise lists, resize and cache images, avoid work in render, run animations on the UI thread, split heavy tasks, keep the bundle small, and enable the Hermes bytecode and release optimisations (on by default in release builds).

## React rendering optimization

A component re-renders when its state changes, when its parent re-renders (unless memoised), or when a context it reads changes. Re-rendering is cheap until it is not: the problem is **needless renders of expensive trees**.

```ts
const ProductRow = React.memo(function ProductRow({ product, onPress }: Props) {
  return <Pressable onPress={() => onPress(product.id)}><Text>{product.title}</Text></Pressable>;
});

function ProductList({ products }: { products: Product[] }) {
  const onPress = useCallback((id: string) => router.push(`/product/${id}`), []);   // stable identity for memo
  const renderItem = useCallback(({ item }: { item: Product }) => <ProductRow product={item} onPress={onPress} />, [onPress]);
  return <FlatList data={products} renderItem={renderItem} keyExtractor={p => p.id} />;
}
```

Techniques:

- **Keep state local** and low in the tree so a change re-renders a small subtree.
- **`React.memo`** with stable props (stable callbacks via `useCallback`, memoised objects via `useMemo`).
- **Selectors** with Zustand, Redux or `useContextSelector`-style splitting so components subscribe to a slice.
- **Derive instead of store,** and compute during render only if it is cheap (otherwise `useMemo`).
- **Do not create components or inline large objects in render** that defeat memoisation.
- **React Compiler** can add memoisation automatically; still profile rather than assume.
- For lists: `getItemLayout` for fixed heights, `windowSize`, `maxToRenderPerBatch`, `removeClippedSubviews` (test it), and consider **FlashList**, which recycles views like native lists.

## Profiling

Use the right tool for each layer:

- **React Native DevTools / React Profiler:** which components rendered, why, and how long. Look for components that render often with the same props.
- **Performance monitor (dev menu):** JavaScript and UI frame rates at a glance.
- **Hermes sampling profiler (CPU):** function-level hot spots in JavaScript, loaded in DevTools or Chrome tracing.
- **Android Studio Profiler and Perfetto / systrace:** CPU, memory, threads and frame timelines on Android.
- **Xcode Instruments (Time Profiler, Allocations, Animation Hitches):** the same for iOS.
- **Flashlight** and similar tools: automated performance scores for Android in CI.

Method: reproduce the slow interaction, record a trace, find the longest slice on the relevant thread, change one thing, record again, compare. Track percentiles of frame time and start-up in the field with your monitoring, not only lab numbers.

## App startup optimization

Start-up has stages: process and native initialisation, loading the JavaScript runtime and bundle, running your module-level code, first render, and data loading. Improve each:

- **Hermes bytecode** (default) avoids parsing source; make sure release builds use it.
- **Keep the bundle small:** remove unused dependencies, avoid importing whole libraries (`lodash` functions individually), and analyse with a bundle visualiser. Use Expo Router's lazy bundling or `inlineRequires` so modules load when first used.
- **Defer work:** do not initialise analytics, remote config or heavy stores before the first frame; use `InteractionManager.runAfterInteractions` or a post-mount effect.
- **Show something fast:** keep the native splash screen up until fonts and the minimal data are ready, then render from cache and refresh in the background.
- **Lazy TurboModules** help automatically; avoid calling many native modules at launch.
- **Parallelise** independent async start-up tasks with `Promise.all`.

```ts
SplashScreen.preventAutoHideAsync();
export default function Root() {
  const [fontsLoaded] = useFonts({ Inter: require("../assets/Inter.ttf") });
  useEffect(() => { if (fontsLoaded) SplashScreen.hideAsync(); }, [fontsLoaded]);
  if (!fontsLoaded) return null;
  return <App />;
}
```

Measure cold start time (process start to first meaningful render) per device class and set a budget.

## Large-scale architecture

As teams grow, structure by **feature** with clear layers inside each, mirroring the other tracks:

```
src/
  app/                # Expo Router routes (thin: compose feature screens)
  features/
    auth/   { api, model, hooks, components, screens, index.ts }
    orders/ { ... }
  shared/
    ui/       # design system components
    lib/      # http client, storage, logging, analytics interfaces
    config/
```

Principles: routes stay thin, each feature exposes a **public API** through `index.ts` and hides the rest, features do not import each other's internals, server state goes through one data layer (TanStack Query hooks per feature), cross-cutting concerns (HTTP, logging, analytics, feature flags) are shared interfaces, and architectural rules are enforced with lint rules (for example `eslint-plugin-boundaries` or `no-restricted-imports`) and TypeScript path aliases.

## Modularization

Modularisation enforces those boundaries with the toolchain: separate packages in a **monorepo** (pnpm, Yarn or npm workspaces, with Turborepo or Nx for caching).

```
apps/mobile/            # the Expo app (composition root)
packages/ui/            # design system
packages/api-client/    # generated or hand-written typed client
packages/feature-auth/
packages/feature-orders/
```

Each package has its own `package.json`, exports and tests; the app depends on them. Benefits: enforced boundaries, parallel builds with remote caching, and reuse across apps. Configure Metro for workspaces (`watchFolders`, resolution of symlinks; recent Expo versions detect monorepos automatically), avoid duplicate copies of `react` and `react-native` (declare them as peer dependencies), and keep native dependencies in the app, not in shared packages, unless the package is a native library.

## Dependency injection approaches

TypeScript apps rarely use DI containers; the common options are:

- **Constructor and function parameters:** pass dependencies explicitly (simple and testable).
- **React Context:** provide services (API client, analytics, clock) at the root and read them with hooks; tests wrap components in a provider with fakes.
- **Module-level singletons with an override:** `export let http = createHttp()` plus a test setter (simple, but global).
- **Containers** such as `tsyringe` or InversifyJS (decorators, reflection) for teams used to Spring-style DI; more setup and bundle cost.

```ts
type Services = { api: ApiClient; analytics: Analytics; clock: () => Date };
const ServicesContext = createContext<Services | null>(null);
export const useServices = () => {
  const s = useContext(ServicesContext);
  if (!s) throw new Error("ServicesProvider missing");
  return s;
};

// production
<ServicesContext.Provider value={{ api: realApi, analytics: realAnalytics, clock: () => new Date() }}>
// test
<ServicesContext.Provider value={{ api: fakeApi, analytics: noopAnalytics, clock: () => fixed }}>
```

Context-based injection is the idiomatic default: it keeps the composition root in one place and needs no framework.

## Unit testing

**Jest** (bundled with the React Native and Expo templates via `jest-expo` or the RN preset) tests pure logic quickly in Node.

```ts
describe("applyDiscount", () => {
  it("never returns a negative price", () => {
    expect(applyDiscount(1000, 1500)).toBe(0);
  });
  it("rounds to whole minor units", () => {
    expect(applyDiscount(999, 10)).toBe(899);
  });
});

it("retries a failing request twice", async () => {
  const op = jest.fn().mockRejectedValueOnce(new Error("net")).mockRejectedValueOnce(new Error("net")).mockResolvedValue("ok");
  await expect(withRetry(op, 3)).resolves.toBe("ok");
  expect(op).toHaveBeenCalledTimes(3);
});
```

Use fake timers (`jest.useFakeTimers()`) for debounce and retry logic, inject clocks and random sources, and keep business rules in plain functions so they need no React at all.

## Component testing

**React Native Testing Library** renders components in a test renderer and queries them the way a user would (by text, label and role), without a device.

```ts
it("shows a validation error and submits valid data", async () => {
  const onSubmit = jest.fn().mockResolvedValue(undefined);
  render(<LoginForm onSubmit={onSubmit} />);

  fireEvent.changeText(screen.getByPlaceholderText("Email"), "bad");
  fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByText("Enter a valid email")).toBeOnTheScreen();

  fireEvent.changeText(screen.getByPlaceholderText("Email"), "a@b.com");
  fireEvent.changeText(screen.getByPlaceholderText("Password"), "correct-horse");
  fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
  await waitFor(() => expect(onSubmit).toHaveBeenCalledWith({ email: "a@b.com", password: "correct-horse" }));
});
```

Query by accessible role and label so tests also check accessibility, test behaviour rather than implementation details, mock native modules in a Jest setup file, and for data fetching use **Mock Service Worker** or a fake client rather than mocking `fetch` call by call.

## Integration testing

Integration tests exercise several units together without the device: a screen with its real hooks, navigation (`expo-router/testing-library`), the query cache and a mocked network.

```ts
it("loads products and opens the detail screen", async () => {
  server.use(http.get("*/products", () => HttpResponse.json([{ id: "1", title: "Book", price: 499 }])));
  renderRouter({ index: ProductsScreen, "product/[id]": ProductScreen }, { initialUrl: "/" });

  fireEvent.press(await screen.findByText("Book"));
  expect(await screen.findByText("Product 1")).toBeOnTheScreen();
});
```

A fresh `QueryClient` per test avoids cross-test cache leaks, and a real in-memory SQLite or store makes persistence tests meaningful. These are slower than unit tests but far cheaper than device tests.

## E2E testing with Detox or Maestro

End-to-end tests run the real app on an emulator or device.

- **Detox** (gray-box, by Wix): JavaScript tests that synchronise with the app's idle state (network, animations, timers), which makes them fast and less flaky. It needs native build configuration for each platform.
- **Maestro:** black-box flows written in YAML; very quick to author, works for any app technology, and has a cloud option. Less synchronisation control than Detox.

```yaml
# .maestro/login.yaml
appId: com.example.app
---
- launchApp:
    clearState: true
- tapOn: "Email"
- inputText: "test@example.com"
- tapOn: "Password"
- inputText: "correct-horse"
- tapOn: "Sign in"
- assertVisible: "Welcome"
```

```ts
// Detox
it("signs in", async () => {
  await element(by.id("email")).typeText("test@example.com");
  await element(by.id("password")).typeText("correct-horse");
  await element(by.id("signIn")).tap();
  await expect(element(by.text("Welcome"))).toBeVisible();
});
```

Keep E2E for the few money paths (sign-in, checkout), use `testID`s, run against a deterministic backend with seeded data, reset app state per test, take screenshots on failure, and avoid fixed sleeps.

## CI/CD and automated deployments

A typical pipeline:

1. **On every pull request:** install with a lockfile and cache, `tsc --noEmit`, ESLint, Jest with coverage, and `expo-doctor`.
2. **On merge or nightly:** native builds and E2E tests on emulators or a device cloud.
3. **On a release tag:** build signed binaries and submit to TestFlight and Google Play.

With Expo, **EAS Build** and **EAS Submit** automate cloud builds and store submission, **EAS Update** ships JavaScript-only changes over the air (within store policy), and **EAS Workflows** or GitHub Actions orchestrate steps. Bare projects use Fastlane with Gradle and Xcode on GitHub Actions or similar.

```yaml
# .github/workflows/mobile-ci.yml (outline)
on: [pull_request]
jobs:
  checks:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: actions/setup-node@v5
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npx tsc --noEmit
      - run: npx eslint . --max-warnings 0
      - run: npx jest --coverage --ci
```

Store signing keys and API tokens in the CI secret store, derive build numbers from the pipeline, upload source maps and symbols for crash reporting, use staged rollouts, and verify action and tool versions against current documentation.

## Summary

Measure on release builds and decide whether the JavaScript thread, the UI thread or native code is the bottleneck. Cut needless renders with local state, `React.memo`, stable props and selectors, speed up lists and start-up by deferring work and shrinking the bundle, and organise a large app by feature with public APIs, packages and injected services. Test with Jest and React Native Testing Library for logic and components, integration tests with mocked networks, and a few Detox or Maestro flows, all automated in CI with EAS or Fastlane deployments.

## Knowledge check

### Why should performance be measured on a release build?
- Release builds show more warnings
- Debug builds are faster
- [x] Development mode adds overhead and checks that distort timings
- Release builds disable the JavaScript thread
Why: Dev builds include extra validation and unoptimised paths. Only release builds reflect real performance.

### When does `React.memo` help?
- When a component always receives new props
- When the component has no props
- [x] When a component re-renders often with the same props and is expensive to render
- When you want to skip hooks
Why: Memo skips re-rendering if the props are shallowly equal, so it requires stable props to be effective.

### What is a good way to test a screen that fetches data without hitting a server?
- Call the production API in tests
- Skip testing loading states
- [x] Mock the network at the boundary, for example with Mock Service Worker or a fake client
- Mock every function individually inside the component
Why: Mocking at the network boundary tests real hooks and caching behaviour while staying deterministic.

### What distinguishes Detox from Maestro?
- Detox cannot run on Android
- Maestro requires Xcode only
- [x] Detox synchronises with the app's idle state in JavaScript tests; Maestro runs black-box YAML flows
- They are identical tools
Why: Detox is gray-box and waits for the app to be idle; Maestro is quick to write and treats the app as a black box.

### Why keep native dependencies out of shared monorepo packages where possible?
- Native code cannot be shared
- Packages cannot have dependencies
- [x] Native modules are linked and built by the app, and duplicated or mismatched versions cause build and runtime errors
- Metro rejects them
Why: The app owns the native build, so version control of native libraries belongs in the app package.

## Exercises

### Stop a list from re-rendering every row {easy}
A `FlatList` renders `Row` components and every row re-renders when the parent's unrelated state changes. Apply the fix.
Expected: Rows re-render only when their own item changes.
Hint: Memoise the row and stabilise the callback.
Solution:
```ts
const Row = React.memo(function Row({ item, onSelect }: { item: Item; onSelect: (id: string) => void }) {
  return <Pressable onPress={() => onSelect(item.id)}><Text>{item.title}</Text></Pressable>;
});

function Screen({ items }: { items: Item[] }) {
  const [filter, setFilter] = useState("");            // unrelated state in the parent
  const onSelect = useCallback((id: string) => router.push(`/item/${id}`), []);
  const renderItem = useCallback(({ item }: { item: Item }) => <Row item={item} onSelect={onSelect} />, [onSelect]);
  return (
    <>
      <TextInput value={filter} onChangeText={setFilter} />
      <FlatList data={items} renderItem={renderItem} keyExtractor={i => i.id} />
    </>
  );
}
```
Explain: `memo` compares props shallowly, so the callback must keep the same identity (`useCallback`) and `item` objects must keep their identity between renders. Otherwise the memoisation does nothing. Confirm with the React Profiler. Reference code, not executed here.

### Test a hook with fake timers {medium}
Write a Jest test for `useDebouncedValue(value, 300)` that checks the value updates only after 300 ms of silence.
Expected: The debounced value stays old until the timer advances.
Hint: `renderHook`, `act` and `jest.advanceTimersByTime`.
Solution:
```ts
describe("useDebouncedValue", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("updates after the delay", () => {
    const { result, rerender } = renderHook(({ v }) => useDebouncedValue(v, 300), { initialProps: { v: "a" } });
    rerender({ v: "ab" });
    expect(result.current).toBe("a");
    act(() => { jest.advanceTimersByTime(299); });
    expect(result.current).toBe("a");
    act(() => { jest.advanceTimersByTime(1); });
    expect(result.current).toBe("ab");
  });
});
```
Explain: Fake timers make time deterministic. Testing 299 and then 1 more millisecond verifies the boundary exactly. `act` flushes React state updates caused by the timer. Reference code, not executed here.

### Enforce a module boundary {hard}
Write an ESLint `no-restricted-imports` rule configuration so that code under `src/features/*` cannot import from another feature's internal folders, only from its `index.ts`.
Expected: `import { x } from "@/features/orders/hooks/useOrders"` is an error in the auth feature; `import { x } from "@/features/orders"` is allowed.
Hint: Restrict deep patterns.
Solution:
```js
// eslint.config.js (flat config, outline)
export default [
  {
    files: ["src/features/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [{
          group: ["@/features/*/*", "@/features/*/*/**"],
          message: "Import other features only through their public API: '@/features/<name>'.",
        }],
      }],
    },
  },
];
```
Explain: The patterns reject any path with a segment after the feature name while the bare feature path (resolved to its `index.ts`) stays valid. A feature importing its own internals through relative paths is unaffected because those do not use the alias. For stricter rules use `eslint-plugin-boundaries`. Reference configuration, not executed here.

## Interview

### How do you diagnose a slow React Native screen? {beginner}
Short: Find which thread is busy, record a trace on a release build, fix the longest slice, and measure again.
Detail: Use the performance monitor to see whether the JavaScript or UI frame rate drops. If the JavaScript thread is busy, use the React Profiler and the Hermes profiler to find re-renders and slow functions; if the UI thread is busy, use Perfetto or Instruments to look at layout, images and native work. Typical fixes are memoisation, virtualised lists, resized images and moving work off the JavaScript thread.
Mistake: Profiling in a development build and fixing what only appears there.
Follow-up: How do you measure start-up time? | What is FlashList and when would you use it?

### How do you test a React Native app at different levels? {intermediate}
Short: Jest for logic, React Native Testing Library for components, integration tests with a mocked network, and a few E2E flows with Detox or Maestro.
Detail: Keep business rules in pure functions with unit tests. Component tests query by role and text, interact like a user and assert visible results. Integration tests use real navigation and data hooks against a mocked network. E2E tests cover critical journeys on emulators or device clouds with seeded data. All of it runs in CI, with E2E on merge or nightly because it is slower.
Mistake: Testing implementation details such as internal state, which breaks on every refactor.
Follow-up: How do you mock native modules in Jest? | How do you deal with flaky E2E tests?

### How would you structure a React Native codebase for ten engineers across several teams? {advanced}
Short: Feature modules with public APIs in a monorepo, a shared design system and data layer, injected services and enforced boundaries.
Detail: Use feature folders or packages with an `index.ts` contract, a thin routing layer, shared UI and infrastructure packages, and a single composition root that provides services through context. Enforce boundaries with lint rules, use workspaces with remote build caching, define code ownership, keep native dependencies in the app, and automate checks and releases in CI. Document architectural decisions, and measure CI time and flake rate as developer-experience metrics.
Mistake: A single shared `common` folder that every feature edits, which becomes a bottleneck and a dependency tangle.
Follow-up: How do you handle breaking changes in a shared package? | When would you not use a monorepo?
