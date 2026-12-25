---
id: rn-m02
module: rn-m02
title: React and Core Components
blurb: React fundamentals (JSX, components, props, state, hooks) and the React Native building blocks: core components, lists, Flexbox styling, navigation, and forms with validation.
mins: 60
objectives: Build function components with props, state and the core hooks | Use View, Text, Image, ScrollView, FlatList and SectionList correctly | Lay out screens with Flexbox and StyleSheet | Add navigation and a validated form
prereqs: rn-m01
links: React documentation | https://react.dev/learn ;; React Native core components | https://reactnative.dev/docs/components-and-apis ;; Layout with Flexbox | https://reactnative.dev/docs/flexbox ;; Expo Router | https://docs.expo.dev/router/introduction/
---
## React fundamentals

React builds UI from **components**: functions that take **props** (inputs) and return a description of the UI for the current **state**. When state changes, React calls the component again, compares the new result with the previous one, and updates only what changed. The model is the same as Flutter's `UI = f(state)`.

Rules that shape every React program: components are **pure** with respect to their props and state (no side effects while rendering), state is **immutable** (replace, do not mutate), and data flows **down** (parent to child through props) while events flow up (callbacks).

## JSX

JSX is syntax for writing UI descriptions in TypeScript. It compiles to function calls, so it is an expression: you can assign it, return it and pass it around.

```ts
const element = (
  <View style={styles.card}>
    <Text>{user.name.toUpperCase()}</Text>
    {user.isPro && <Text>Pro</Text>}
    {items.length > 0 ? <ItemList items={items} /> : <Text>No items</Text>}
  </View>
);
```

Rules: one root element (use `<>...</>` fragments to avoid a wrapper), `{}` embeds any JavaScript expression, attributes use camelCase (`onPress`, `numberOfLines`), and in React Native **all text must be inside a `<Text>`**. Beware `{count && <Text/>}` when `count` is `0`: it renders `0`. Write `count > 0 && ...` instead.

## Components

A component is a function that starts with a capital letter and returns JSX.

```ts
type ProductCardProps = {
  title: string;
  price: number;
  onAdd: (title: string) => void;
};

export function ProductCard({ title, price, onAdd }: ProductCardProps) {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>
      <Text>{`₹${price}`}</Text>
      <Pressable onPress={() => onAdd(title)} accessibilityRole="button">
        <Text>Add</Text>
      </Pressable>
    </View>
  );
}
```

Split components by responsibility, as in the Flutter lessons: small, reusable pieces with typed props, and screens that compose them. Define components at module level, never inside another component (a nested definition creates a new component type each render and resets its state).

## Props and state

**Props** are read-only inputs. **State** is data the component owns and that changes over time. A change to either triggers a re-render. Keep state minimal (derive what you can), keep it as low in the tree as possible, and **lift it up** to the nearest common parent when two components need it.

```ts
function Cart() {
  const [items, setItems] = useState<string[]>([]);
  const add = (name: string) => setItems(prev => [...prev, name]);   // new array, never push
  return <CartView items={items} onAdd={add} />;
}
```

`key` props identify list items so React can match old and new elements: use a stable id, not the array index when the list can reorder.

## Hooks

Hooks let function components use state and lifecycle features. Two rules, enforced by the `react-hooks` lint plugin: call hooks only at the top level (not in loops, conditions or nested functions), and only from components or other hooks.

Core hooks: `useState`, `useEffect`, `useContext`, `useRef`, plus `useMemo`, `useCallback` and `useReducer`, covered with performance in later modules. React Compiler, when enabled, can add much of the memoisation automatically.

## useState

```ts
const [count, setCount] = useState(0);
setCount(count + 1);          // uses the value from this render
setCount(c => c + 1);         // functional update: uses the latest value, safe when called repeatedly

const [form, setForm] = useState({ name: "", email: "" });
setForm(f => ({ ...f, name: "Asha" }));   // replace the object, keep other fields
```

Calling the setter does not change the variable in the current render; it schedules a new render with the new value. Initial state that is expensive to compute can be a function: `useState(() => parse(raw))`.

## useEffect

`useEffect` runs code **after** render to synchronise with something outside React: a subscription, a timer, a network request, a native API.

```ts
useEffect(() => {
  const controller = new AbortController();
  fetch(`${BASE}/users/${userId}`, { signal: controller.signal })
    .then(r => r.json())
    .then(setUser)
    .catch(e => { if (e.name !== "AbortError") setError(String(e)); });

  return () => controller.abort();     // cleanup: runs before the next effect and on unmount
}, [userId]);                          // dependencies: re-run when userId changes
```

The dependency array lists every reactive value the effect uses. `[]` means run once after mount, no array means after every render. Always clean up subscriptions and timers. Do not use effects for work you can do during render (derived values) or in an event handler (user actions). For server data prefer a library such as TanStack Query, covered later, instead of hand-written fetch effects.

## useContext

Context passes data through the tree without threading props through every level, such as the current theme or user.

```ts
const ThemeContext = createContext<"light" | "dark">("light");

function App() {
  return (
    <ThemeContext.Provider value="dark">
      <Screen />
    </ThemeContext.Provider>
  );
}

function Badge() {
  const theme = useContext(ThemeContext);   // re-renders when the provided value changes
  return <Text style={{ color: theme === "dark" ? "#fff" : "#000" }}>New</Text>;
}
```

Every consumer re-renders when the context value changes, so keep context for slowly-changing data and avoid putting a large, frequently updated object in it.

## useRef

A ref holds a mutable value that **persists across renders without causing one**. Two uses: reaching a native component, and storing a value that is not part of the UI.

```ts
const inputRef = useRef<TextInput>(null);
const timerRef = useRef<ReturnType<typeof setTimeout>>();

<TextInput ref={inputRef} onSubmitEditing={() => inputRef.current?.blur()} />;
inputRef.current?.focus();         // imperative call to the native view
```

Changing `ref.current` does not re-render. Use it for timers, previous values and instance handles, never for data that the screen must display.

## React Native core components

React Native provides components instead of HTML tags:

| Web | React Native |
|---|---|
| `div` | `View` |
| `span`, `p` | `Text` |
| `img` | `Image` |
| `button` | `Pressable` (or `Button`) |
| `input` | `TextInput` |
| scrolling `div` | `ScrollView`, `FlatList` |

There is no CSS cascade: styling is JavaScript objects, and text styles do not inherit from `View`s (only nested `Text`).

## View, Text, Image, ScrollView

- **`View`** is the basic container; it uses Flexbox and maps to `UIView` / Android `ViewGroup`.
- **`Text`** is the only way to show text; supports nesting, `numberOfLines`, `ellipsizeMode`, and `allowFontScaling` for accessibility.
- **`Image`** shows local (`require`) or remote (`{ uri }`) images; remote images need explicit `width` and `height`.
- **`ScrollView`** renders **all** children immediately and scrolls them: use it for short, fixed content such as a settings page, never for long lists.

```ts
<ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
  <Image source={{ uri: product.imageUrl }} style={{ width: "100%", height: 200 }} resizeMode="cover" />
  <Text style={{ fontSize: 20, fontWeight: "600" }}>{product.title}</Text>
</ScrollView>
```

Use `SafeAreaView` (or the `react-native-safe-area-context` package) so content avoids notches and system bars.

## FlatList and SectionList

`FlatList` virtualises long lists: it renders only items near the viewport and recycles them, like Flutter's `ListView.builder`.

```ts
<FlatList
  data={products}
  keyExtractor={p => p.id}
  renderItem={({ item }) => <ProductCard {...item} />}
  ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
  ListEmptyComponent={<Text>No products</Text>}
  onEndReached={loadMore}
  onEndReachedThreshold={0.5}
  refreshing={refreshing}
  onRefresh={refresh}
/>
```

Tips: provide a stable `keyExtractor`, memoise `renderItem` items with `React.memo`, give fixed-height items `getItemLayout`, and never nest a vertical `FlatList` in a vertical `ScrollView`. `SectionList` is the same with grouped data (`sections={[{ title, data }]}`, `renderSectionHeader`).

## Styling and Flexbox

Styles are plain objects, usually created with `StyleSheet.create`. Layout uses **Flexbox** with different defaults from the web: `flexDirection` defaults to **column**, `alignItems` to `stretch`, and sizes are unitless density-independent pixels.

```ts
const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  card: { padding: 16, borderRadius: 12, backgroundColor: "#fff", shadowOpacity: 0.1, elevation: 2 },
  grow: { flex: 1 },
});
```

`justifyContent` aligns along the main axis, `alignItems` along the cross axis, `flex: 1` fills the available space, and percentage widths work. Shadows differ per platform (`shadow*` on iOS, `elevation` on Android, `boxShadow` in newer versions). Use `Platform.select` or `Platform.OS` for differences and `useWindowDimensions` for responsive layouts. Support dark mode with `useColorScheme()`.

## Navigation

Mobile apps navigate in **stacks**, **tabs** and **drawers**. The standard library is **React Navigation**, which **Expo Router** builds on with file-based routing.

```ts
// Expo Router: file names are routes
// app/_layout.tsx        -> <Stack />
// app/index.tsx          -> "/"
// app/product/[id].tsx   -> "/product/42"

import { Link, router, useLocalSearchParams } from "expo-router";

export default function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <>
      <Text>Product {id}</Text>
      <Link href="/cart">Cart</Link>
      <Button title="Back home" onPress={() => router.replace("/")} />
    </>
  );
}
```

Type your route params, keep screens thin, and put shared state outside the navigation tree. Native stack navigators use the platform's real navigation controllers, which gives correct gestures and transitions.

## Forms and validation

Forms in React Native are controlled `TextInput`s. For anything beyond one field, use **React Hook Form** with a schema validator such as **Zod**, which avoids re-rendering on every keystroke and gives typed values.

```ts
const schema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "At least 8 characters"),
});
type FormValues = z.infer<typeof schema>;

function LoginForm({ onSubmit }: { onSubmit: (v: FormValues) => Promise<void> }) {
  const { control, handleSubmit, formState: { errors, isSubmitting } } =
    useForm<FormValues>({ resolver: zodResolver(schema) });

  return (
    <View>
      <Controller control={control} name="email" render={({ field }) => (
        <TextInput value={field.value} onChangeText={field.onChange} onBlur={field.onBlur}
          keyboardType="email-address" autoCapitalize="none" textContentType="emailAddress" />
      )} />
      {errors.email && <Text accessibilityRole="alert">{errors.email.message}</Text>}
      <Button title={isSubmitting ? "Signing in..." : "Sign in"} onPress={handleSubmit(onSubmit)} disabled={isSubmitting} />
    </View>
  );
}
```

Set the right `keyboardType`, `secureTextEntry`, `autoComplete` and `textContentType`, wrap forms in `KeyboardAvoidingView`, show errors next to fields, disable submit while sending, and validate again on the server because client validation is only a convenience.

## Summary

React components are functions of props and state; JSX describes UI; hooks add state (`useState`), side effects (`useEffect` with cleanup), shared data (`useContext`) and persistent mutable values (`useRef`). React Native swaps HTML for `View`, `Text`, `Image`, `Pressable` and virtualised lists (`FlatList`, `SectionList`), styled with Flexbox objects (column by default). Use a file-based or stack navigator for screens and React Hook Form with Zod for forms.

## Knowledge check

### Why should you call `setCount(c => c + 1)` instead of `setCount(count + 1)` when updating several times in a row?
- The first form is slower
- The second form is deprecated
- [x] The functional form uses the latest pending value, while `count` is the value from this render
- The functional form avoids a re-render
Why: `count` is fixed for the whole render, so repeated `count + 1` calls all use the same number. The updater receives the latest state.

### What is the dependency array of `useEffect` for?
- To list the props of the component
- To mark effects as asynchronous
- [x] To tell React which reactive values the effect uses, so it re-runs when they change
- To prevent cleanup from running
Why: React compares the listed values after each render and re-runs the effect only if one changed.

### Which component should you use for a list of 5,000 items?
- `ScrollView`, because it is simpler
- `View` with `map`
- [x] `FlatList`, which renders only items near the viewport
- `Text` with line breaks
Why: `ScrollView` builds every child immediately. `FlatList` virtualises and recycles items.

### In React Native, which `flexDirection` is the default?
- `row`
- `row-reverse`
- [x] `column`
- `wrap`
Why: Unlike the web, React Native defaults to `column`, so children stack vertically.

### What does returning a function from `useEffect` do?
- Runs it on every render before the effect
- Makes the effect asynchronous
- [x] Registers a cleanup that runs before the next effect and when the component unmounts
- Prevents the effect from running on mount
Why: Cleanup is where you cancel requests, remove listeners and clear timers.

## Exercises

### A typed counter with a reset {easy}
Write a `Counter` component with a button that increments, a button that resets to 0, and a label showing the count. Type any props.
Expected: Pressing Increment three times shows 3; Reset shows 0.
Hint: Use `useState` and functional updates.
Solution:
```ts
export function Counter({ start = 0 }: { start?: number }) {
  const [count, setCount] = useState(start);
  return (
    <View style={{ alignItems: "center", gap: 8 }}>
      <Text accessibilityLiveRegion="polite">{`Count: ${count}`}</Text>
      <Pressable onPress={() => setCount(c => c + 1)} accessibilityRole="button"><Text>Increment</Text></Pressable>
      <Pressable onPress={() => setCount(start)} accessibilityRole="button"><Text>Reset</Text></Pressable>
    </View>
  );
}
```
Explain: The state is local to the component, updates use the latest value, and the label is announced to screen readers when it changes. Reset returns to the initial prop. Reference code, not executed here.

### Search with cleanup {medium}
Write a `UserSearch` component that fetches `/users?q=<text>` when the text changes, ignores responses for old queries, and shows loading and error states.
Expected: Typing quickly never shows results for an older query.
Hint: Use an `AbortController` in the effect cleanup.
Solution:
```ts
export function UserSearch() {
  const [q, setQ] = useState("");
  const [state, setState] = useState<
    { status: "idle" } | { status: "loading" } | { status: "error"; message: string } | { status: "ok"; users: User[] }
  >({ status: "idle" });

  useEffect(() => {
    if (!q.trim()) { setState({ status: "idle" }); return; }
    const controller = new AbortController();
    setState({ status: "loading" });
    fetch(`${BASE}/users?q=${encodeURIComponent(q)}`, { signal: controller.signal })
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() as Promise<User[]>; })
      .then(users => setState({ status: "ok", users }))
      .catch(e => { if (e.name !== "AbortError") setState({ status: "error", message: String(e.message ?? e) }); });
    return () => controller.abort();
  }, [q]);

  return (
    <View>
      <TextInput value={q} onChangeText={setQ} placeholder="Search users" />
      {state.status === "loading" && <ActivityIndicator />}
      {state.status === "error" && <Text>{state.message}</Text>}
      {state.status === "ok" && (
        <FlatList data={state.users} keyExtractor={u => String(u.id)} renderItem={({ item }) => <Text>{item.name}</Text>} />
      )}
    </View>
  );
}
```
Explain: When `q` changes, React runs the previous effect's cleanup first, which aborts the old request, so a stale response cannot overwrite a newer one. Production code would also debounce the input. Reference code, not executed here.

### Fix the layout {medium}
A row should show an avatar (48 px) on the left, a name that takes the remaining space and truncates with an ellipsis, and a badge on the right, but the name pushes the badge off the screen. Write the styles and JSX.
Expected: The name truncates and the badge stays visible.
Hint: `flex: 1` and `numberOfLines`.
Solution:
```ts
<View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
  <Image source={{ uri: avatarUrl }} style={{ width: 48, height: 48, borderRadius: 24 }} />
  <Text style={{ flex: 1 }} numberOfLines={1} ellipsizeMode="tail">{name}</Text>
  <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, backgroundColor: "#e0f2f1" }}>
    <Text>Pro</Text>
  </View>
</View>
```
Explain: `flex: 1` makes the text take only the leftover width, so it cannot push siblings out, and `numberOfLines` plus `ellipsizeMode` truncate the overflow. Without a bounded width, long text keeps growing. Reference code, not executed here.

## Interview

### What are props and state, and how do they differ? {beginner}
Short: Props are inputs from the parent and are read-only; state is data a component owns and can change.
Detail: A change to either causes a re-render. State should be minimal and live in the lowest component that needs it, lifting up when siblings share it. Derived data should be computed during render rather than stored in state. State updates are asynchronous and batched, and state must be replaced immutably.
Mistake: Mutating state directly (`items.push(x)`) so React sees the same reference and does not update.
Follow-up: What does "lifting state up" mean? | When would you use `useReducer`?

### Why do you need `key` in lists and what makes a good key? {intermediate}
Short: Keys let React match items between renders; use a stable unique id.
Detail: React compares old and new children by key (and type). With a stable id it moves and updates the right component instances, preserving their state. Index keys break when items are inserted, removed or reordered, because state sticks to positions. Random keys (`Math.random()`) force every item to remount on each render.
Mistake: Using the array index for a reorderable list of components with local state.
Follow-up: What happens to a component's state if its key changes? | How does `FlatList` use `keyExtractor`?

### How would you structure data fetching in a screen: effects, or something else? {advanced}
Short: Use a server-state library such as TanStack Query for fetching and caching, and keep effects for synchronising with non-React systems.
Detail: A hand-written effect must handle loading, errors, cancellation, races, caching, retries and refetching, and every screen repeats it. A query library provides these with a cache keyed by query, background refresh and deduplication. Effects remain right for subscriptions, timers and native integrations. Either way, cancel stale requests and model the result as loading, success or error.
Mistake: Fetching in an effect without cleanup, so slow old responses overwrite new ones.
Follow-up: What is a race condition in an effect? | How does a query key work?
