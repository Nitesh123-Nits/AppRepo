---
id: rn-m03
module: rn-m03
title: State, Data and Storage
blurb: Advanced hooks and custom hooks, state management with Redux Toolkit, Zustand and Context, server state with TanStack Query, Axios and interceptors, authentication, secure storage, SQLite and offline-first design.
mins: 60
objectives: Write custom hooks and use useReducer, useMemo and useCallback for the right reasons | Choose between Context, Zustand, Redux Toolkit and TanStack Query for a given kind of state | Build an authenticated Axios client with token refresh | Persist data with secure storage, AsyncStorage and SQLite and design an offline-first read path
prereqs: rn-m02
links: Hooks reference | https://react.dev/reference/react/hooks ;; Redux Toolkit | https://redux-toolkit.js.org ;; TanStack Query | https://tanstack.com/query/latest/docs/framework/react/overview ;; Expo SecureStore | https://docs.expo.dev/versions/latest/sdk/securestore/
---
## Advanced React Hooks

Beyond the basics:

- **`useReducer`**: state transitions expressed as `(state, action) => newState`. Use it when several fields change together or the next state depends on a named event.
- **`useMemo`**: caches a computed value between renders while its dependencies are unchanged.
- **`useCallback`**: caches a function identity, which matters only when the function is passed to a memoised child (`React.memo`) or used as an effect dependency.
- **`useLayoutEffect`**: like `useEffect` but runs before paint; use it for measuring layout.
- **`useTransition` and `useDeferredValue`**: keep urgent updates responsive while heavy updates run at lower priority.

```ts
type Action = { type: "add"; item: Item } | { type: "remove"; id: string } | { type: "clear" };

function cartReducer(state: Item[], action: Action): Item[] {
  switch (action.type) {
    case "add":    return [...state, action.item];
    case "remove": return state.filter(i => i.id !== action.id);
    case "clear":  return [];
  }
}
const [cart, dispatch] = useReducer(cartReducer, []);
dispatch({ type: "add", item });
```

Do not wrap everything in `useMemo` and `useCallback`: measure first. With React Compiler enabled, much of this memoisation is automatic.

## Custom Hooks

A custom hook is a function starting with `use` that calls other hooks. It extracts **stateful logic**, not UI, so several components can reuse it and tests can target it.

```ts
export function useDebouncedValue<T>(value: T, ms = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return debounced;
}

export function useAppState(onChange: (s: AppStateStatus) => void) {
  useEffect(() => {
    const sub = AppState.addEventListener("change", onChange);
    return () => sub.remove();
  }, [onChange]);
}
```

Each call to a custom hook has its **own** state. Name it after what it provides, return a stable, typed shape, and keep network and storage details behind it.

## State management

Classify state before choosing a tool:

| Kind | Example | Tool |
|---|---|---|
| Local UI state | Is a menu open? | `useState` |
| Shared client state | Cart, theme, filters | Context, Zustand or Redux Toolkit |
| Server state | Products, profile | TanStack Query (cache, refetch) |
| URL or navigation state | Selected id | The router |
| Form state | Field values and errors | React Hook Form |

Most "state management" problems are really server state being kept in a client store by hand. Separate them and the client store usually becomes small.

## Redux Toolkit

Redux Toolkit (RTK) is the official, batteries-included way to use Redux: a single store, state changed only by dispatching actions, with reducers written with Immer so they can "mutate" a draft safely.

```ts
const cartSlice = createSlice({
  name: "cart",
  initialState: { items: [] as CartItem[] },
  reducers: {
    added(state, action: PayloadAction<CartItem>) { state.items.push(action.payload); },
    removed(state, action: PayloadAction<string>) {
      state.items = state.items.filter(i => i.id !== action.payload);
    },
  },
});
export const { added, removed } = cartSlice.actions;
export const store = configureStore({ reducer: { cart: cartSlice.reducer } });
export type RootState = ReturnType<typeof store.getState>;

// component
const count = useSelector((s: RootState) => s.cart.items.length);
const dispatch = useDispatch();
dispatch(added(item));
```

Strengths: predictable, great devtools and middleware, good for large teams and complex flows. Cost: more ceremony. RTK Query (part of RTK) handles server state if you already use Redux.

## Zustand

Zustand is a tiny store: a hook that returns state and actions, with no provider.

```ts
type CartState = {
  items: CartItem[];
  add: (item: CartItem) => void;
  clear: () => void;
};

export const useCart = create<CartState>()(set => ({
  items: [],
  add: item => set(s => ({ items: [...s.items, item] })),
  clear: () => set({ items: [] }),
}));

const count = useCart(s => s.items.length);   // selector: re-render only when this value changes
```

Always select the smallest slice you need, because subscribing to the whole store re-renders on every change. A `persist` middleware can save the store to AsyncStorage. It suits small and medium apps with little ceremony.

## Context API

Context is a way to **pass** a value down, not a state manager. Combine it with `useState` or `useReducer` for low-frequency shared state such as the theme, locale or current user.

```ts
const AuthContext = createContext<{ user: User | null; signOut: () => void } | null>(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
```

Every consumer re-renders when the provided value changes, so do not put rapidly changing data in one big context. Memoise the `value` object, or split contexts (state and actions separately).

## TanStack Query

TanStack Query manages **server state**: fetching, caching, deduplicating, refetching, retries and invalidation.

```ts
export function useProducts(category: string) {
  return useQuery({
    queryKey: ["products", category],        // the cache key; changing it fetches again
    queryFn: () => api.get<Product[]>("/products", { params: { category } }).then(r => r.data),
    staleTime: 60_000,                        // fresh for one minute: no refetch on remount
  });
}

const { data, isPending, isError, error, refetch } = useProducts("books");

const add = useMutation({
  mutationFn: (p: NewProduct) => api.post("/products", p),
  onSuccess: () => queryClient.invalidateQueries({ queryKey: ["products"] }),
});
```

Key ideas: the query key identifies the data; **stale** data is shown immediately while a background refetch runs; mutations invalidate the queries they affect; optimistic updates use `onMutate` with a rollback in `onError`. Wire `onlineManager` to NetInfo and `focusManager` to `AppState` so refetch-on-reconnect and on-foreground work in React Native. Option names change between major versions, so follow the documentation for yours.

## API integration

Keep API access in one layer: a typed client, functions per endpoint, and hooks on top, as in the Flutter repository pattern.

```ts
// api/products.ts
export const productsApi = {
  list: (category: string) => http.get<ProductDto[]>("/products", { params: { category } }).then(r => r.data.map(toProduct)),
  create: (p: NewProduct) => http.post<ProductDto>("/products", toDto(p)).then(r => toProduct(r.data)),
};
```

Map DTOs to domain types in one place, validate untrusted responses at the boundary (Zod), centralise error mapping, and keep base URLs per environment in config (Expo `app.config.ts` and `EXPO_PUBLIC_` variables). Remember: values in the JS bundle are readable by users, so never ship secrets.

## Axios

Axios is a popular HTTP client with instances, interceptors, timeouts, cancellation and typed responses. `fetch` is built in and also works well; Axios adds convenience.

```ts
export const http = axios.create({
  baseURL: process.env.EXPO_PUBLIC_API_URL,
  timeout: 10_000,
  headers: { Accept: "application/json" },
});
```

Axios rejects for non-2xx statuses by default (unlike `fetch`), so you can handle failures in `catch`, using `axios.isAxiosError(e)` to read `e.response?.status` and `e.code` (for example `ECONNABORTED` for a timeout).

## Networking and interceptors

Interceptors run for every request or response, like servlet filters.

```ts
http.interceptors.request.use(async config => {
  const token = await tokenStore.getAccess();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  config.headers["X-Request-Id"] = crypto.randomUUID();
  return config;
});

let refreshing: Promise<string> | null = null;

http.interceptors.response.use(undefined, async error => {
  const original = error.config;
  if (error.response?.status !== 401 || original._retried) throw error;
  original._retried = true;
  refreshing ??= tokenStore.refresh().finally(() => { refreshing = null; });   // single flight
  const token = await refreshing;
  original.headers.Authorization = `Bearer ${token}`;
  return http(original);
});
```

The shared `refreshing` promise makes concurrent 401 responses wait for one refresh, which matters when refresh tokens rotate. Also add retries with backoff for network errors and 5xx on idempotent requests, and redact tokens in logs.

## Authentication

Mobile apps use tokens: a short-lived **access token** sent with each request and a long-lived **refresh token** used to obtain new access tokens. Keep both in secure storage, treat 401 as "refresh once, then sign out", clear caches (including the query cache) on sign-out, and revoke the refresh token on the server. Gate routes by auth state (in Expo Router with a layout that redirects), and never trust the client for authorisation: the server decides.

## JWT and OAuth

A **JWT** has a header, payload (claims such as `sub` and `exp`) and signature. The app may read `exp` to refresh slightly early, but only the server verifies the signature, and the payload is encoded, not encrypted.

For third-party or enterprise sign-in use **OAuth 2.0 Authorization Code flow with PKCE** in the system browser, not an embedded web view. With Expo use `expo-auth-session` (or `expo-web-browser`); in bare projects `react-native-app-auth`.

```ts
const discovery = AuthSession.useAutoDiscovery("https://id.example.com");
const [request, response, promptAsync] = AuthSession.useAuthRequest(
  { clientId: CLIENT_ID, scopes: ["openid", "profile", "offline_access"],
    redirectUri: AuthSession.makeRedirectUri({ scheme: "myapp" }), usePKCE: true },
  discovery,
);
// await promptAsync(); then exchange response.params.code for tokens (with the code verifier)
```

A mobile app is a public client and cannot keep a client secret; PKCE binds the code to the app that started the flow. Verify option names in the current library documentation.

## Secure storage

Secrets belong in the platform's secure store: iOS Keychain and Android Keystore-backed encrypted storage. Use `expo-secure-store` or `react-native-keychain`.

```ts
import * as SecureStore from "expo-secure-store";

await SecureStore.setItemAsync("refresh_token", token);
const saved = await SecureStore.getItemAsync("refresh_token");
await SecureStore.deleteItemAsync("refresh_token");
```

Store only small secrets (tokens, keys). Limits: values are small (platform-dependent size limits), Keychain items may survive an uninstall on iOS, and a compromised device defeats any storage. Never put tokens in AsyncStorage, logs or analytics.

## AsyncStorage

`@react-native-async-storage/async-storage` is an unencrypted, asynchronous key-value store for strings, good for preferences, small caches and persisted client state.

```ts
await AsyncStorage.setItem("theme", "dark");
const theme = (await AsyncStorage.getItem("theme")) ?? "system";
await AsyncStorage.setItem("draft", JSON.stringify(draft));
const draft = JSON.parse((await AsyncStorage.getItem("draft")) ?? "null");
```

It is not encrypted, has no queries, and is slow for large data. For fast synchronous key-value access many apps use **MMKV**. Version your stored JSON and tolerate missing or corrupt values, and keep persisted state small.

## SQLite

For relational data and queries use SQLite: `expo-sqlite` (or `react-native-quick-sqlite` and ORMs such as Drizzle on top).

```ts
const db = await SQLite.openDatabaseAsync("app.db");
await db.execAsync(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS todos (id TEXT PRIMARY KEY, title TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL);
`);
await db.runAsync("INSERT INTO todos (id, title, updated_at) VALUES (?, ?, ?)", id, title, Date.now());
const open = await db.getAllAsync<Todo>("SELECT * FROM todos WHERE done = ? ORDER BY updated_at DESC", 0);
```

Use parameter placeholders, never string concatenation. Version the schema (`PRAGMA user_version`) and write one migration per version, as in the Flutter storage lesson. Wrap multi-step changes in transactions.

## Offline-first applications

Offline-first means the **local store is the source of truth for the UI** and the network syncs it. With TanStack Query: persist the query cache (`persistQueryClient` with an AsyncStorage or MMKV persister), set `networkMode` so queries serve cached data when offline, and use **mutation queues**: failed mutations are paused and retried when the connection returns.

```ts
const queryClient = new QueryClient({
  defaultOptions: { queries: { gcTime: 24 * 60 * 60 * 1000, staleTime: 30_000, networkMode: "offlineFirst" } },
});
onlineManager.setEventListener(setOnline =>
  NetInfo.addEventListener(state => setOnline(!!state.isConnected && state.isInternetReachable !== false)),
);
```

For richer data use SQLite with a **pending table**: writes go to the database immediately with a client-generated id and `pending` status, a sync routine uploads them with an idempotency key, and conflicts follow a stated policy (server wins, last write wins by version, or merge). Show offline and last-synced state in the UI, and never treat "connected" as proof that the server is reachable.

## Summary

Classify state first: local UI state in `useState`, shared client state in Context, Zustand or Redux Toolkit, server state in TanStack Query. Extract logic into custom hooks, keep API access in a typed layer with an Axios (or fetch) client and interceptors that attach tokens and refresh them with a single flight. Use OAuth 2.0 with PKCE for third-party sign-in, keep secrets in secure storage, preferences in AsyncStorage or MMKV, and relational data in SQLite. Offline-first apps read from local storage and sync with queued, idempotent writes.

## Knowledge check

### When is `useCallback` actually useful?
- Always, for every function
- To make a function asynchronous
- [x] When the function identity matters, for example passed to a memoised child or used as an effect dependency
- To avoid writing dependency arrays
Why: It only keeps the same function reference between renders. Without a memoised consumer it adds cost without benefit.

### Which tool is best suited to cache and refetch data from a REST API?
- `useRef`
- Context API
- [x] TanStack Query
- `StyleSheet`
Why: Server state needs caching, deduplication, background refetching and invalidation, which TanStack Query provides.

### Why subscribe to a Zustand store with a selector?
- Selectors encrypt the state
- Without them the store cannot be read
- [x] The component re-renders only when the selected value changes
- Selectors make actions faster
Why: Reading the entire store re-renders on any change. A selector narrows the subscription.

### Where should a refresh token be stored?
- AsyncStorage
- A Redux store persisted to disk
- [x] Secure storage backed by the Keychain or Keystore
- A constant in the bundle
Why: AsyncStorage is unencrypted. Keychain and Keystore-backed storage protect secrets at rest.

### What prevents several simultaneous 401 responses from triggering several token refreshes?
- A longer timeout
- Retrying forever
- [x] A shared in-flight refresh promise that all failed requests await
- Decoding the JWT
Why: Rotating refresh tokens invalidate each other when refreshed in parallel. One shared refresh serves all callers.

## Exercises

### A persisted theme hook {easy}
Write `useThemePreference()` that loads the stored theme (`"light" | "dark" | "system"`) from AsyncStorage on mount, defaults to `"system"`, and saves changes.
Expected: The value is restored after the app restarts.
Hint: Load in an effect; save in the setter.
Solution:
```ts
type ThemePref = "light" | "dark" | "system";
const KEY = "theme_pref";
const isThemePref = (v: unknown): v is ThemePref => v === "light" || v === "dark" || v === "system";

export function useThemePreference() {
  const [pref, setPref] = useState<ThemePref>("system");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then(v => { if (isThemePref(v)) setPref(v); })
      .finally(() => setLoaded(true));
  }, []);

  const update = useCallback((next: ThemePref) => {
    setPref(next);
    void AsyncStorage.setItem(KEY, next);
  }, []);

  return { pref, update, loaded };
}
```
Explain: The type guard handles missing or corrupt stored values by keeping the default. `loaded` lets the UI avoid flashing the wrong theme. Reference code, not executed here.

### Single-flight refresh {hard}
Implement `TokenStore.refresh()` so that any number of concurrent callers cause exactly one network request and all receive the same token.
Expected: Ten parallel calls issue one request.
Hint: Keep the in-flight promise in a field and clear it when it settles.
Solution:
```ts
class TokenStore {
  private inFlight: Promise<string> | null = null;
  constructor(private api: { refresh(token: string): Promise<{ access: string; refresh: string }> },
              private storage: { get(k: string): Promise<string | null>; set(k: string, v: string): Promise<void> }) {}

  refresh(): Promise<string> {
    this.inFlight ??= this.doRefresh().finally(() => { this.inFlight = null; });
    return this.inFlight;
  }

  private async doRefresh(): Promise<string> {
    const current = await this.storage.get("refresh_token");
    if (!current) throw new Error("not signed in");
    const next = await this.api.refresh(current);
    await this.storage.set("access_token", next.access);
    await this.storage.set("refresh_token", next.refresh);
    return next.access;
  }
}
```
Explain: JavaScript runs one thread, so checking and assigning `inFlight` cannot interleave. `finally` clears the field on success and on failure, so a failed refresh can be retried later. Reference code, not executed here.

### Optimistic update with rollback {hard}
Using TanStack Query, write a mutation that toggles a todo's `done` flag immediately in the cache, rolls back if the request fails, and refetches afterwards.
Expected: The checkbox changes instantly and reverts on failure.
Hint: `onMutate` returns context for `onError`.
Solution:
```ts
export function useToggleTodo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (t: Todo) => api.patch(`/todos/${t.id}`, { done: !t.done }),
    onMutate: async (t: Todo) => {
      await qc.cancelQueries({ queryKey: ["todos"] });
      const previous = qc.getQueryData<Todo[]>(["todos"]);
      qc.setQueryData<Todo[]>(["todos"], old => old?.map(x => (x.id === t.id ? { ...x, done: !x.done } : x)));
      return { previous };
    },
    onError: (_err, _t, ctx) => { if (ctx?.previous) qc.setQueryData(["todos"], ctx.previous); },
    onSettled: () => qc.invalidateQueries({ queryKey: ["todos"] }),
  });
}
```
Explain: Cancelling in-flight queries stops them from overwriting the optimistic value. The saved snapshot restores the previous state on error, and invalidation makes the cache converge on the server's truth either way. Reference code, not executed here.

## Interview

### How do you choose a state management approach in React Native? {beginner}
Short: Split by kind of state: local in `useState`, server state in TanStack Query, shared client state in Context, Zustand or Redux Toolkit.
Detail: Context suits low-frequency values like theme and the current user. Zustand gives a small global store with selectors. Redux Toolkit suits large teams that want strict conventions, devtools and middleware. Server data should not be hand-copied into a global store: a query cache handles freshness, deduplication and retries. Pick one primary approach and keep it consistent.
Mistake: Putting all state, including API responses, into one global store.
Follow-up: When does Context cause performance problems? | What does RTK Query add?

### How do you handle authentication and token refresh in the HTTP layer? {intermediate}
Short: An interceptor attaches the access token; on 401 a single-flight refresh runs once and the request is replayed.
Detail: Tokens live in secure storage. The request interceptor adds the bearer token, the response interceptor catches 401, refreshes through a shared promise so concurrent failures share it, marks the request as retried to avoid loops, and signs the user out if the refresh is rejected. A separate client without the interceptor calls the refresh endpoint. On sign-out clear storage and the query cache.
Mistake: Refreshing in parallel from every failed request, or retrying 401 forever.
Follow-up: What if the device clock is wrong? | How do you revoke a session?

### Design an offline-first feature for a to-do app. {advanced}
Short: Local database as the source of truth, queued idempotent writes, background sync and a defined conflict policy.
Detail: The UI reads from SQLite (or a persisted query cache). Creating a todo writes locally with a client-generated id and a pending flag and shows immediately. A sync routine uploads pending rows with an idempotency key, using backoff, and pulls changes with a cursor, applying them in a transaction. Deletes use tombstones. Conflicts follow a stated rule (server wins, last write wins by version, or merge). Show sync state, keep migrations safe for pending data, and test with airplane mode and flaky networks.
Mistake: Using the connectivity flag as proof the server is reachable, or losing queued writes on app update.
Follow-up: How do you avoid duplicate creates after a timeout? | What changes with multiple devices?
