---
id: rn-m04
module: rn-m04
title: Device Features and Motion
blurb: Push notifications, deep linking, navigation architecture, animations with Reanimated and Gesture Handler, image optimisation, file uploads, and camera and location integration.
mins: 55
objectives: Register for push notifications and handle foreground, background and tap events | Configure verified deep links and a typed navigation architecture | Build smooth animations and gestures that run on the UI thread | Handle permissions, camera, location, image and file upload flows safely
prereqs: rn-m03
links: Expo notifications | https://docs.expo.dev/versions/latest/sdk/notifications/ ;; Linking in Expo Router | https://docs.expo.dev/linking/overview/ ;; React Native Reanimated | https://docs.swmansion.com/react-native-reanimated/ ;; Gesture Handler | https://docs.swmansion.com/react-native-gesture-handler/
---
## Push notifications

Push delivery uses Apple's APNs and Google's FCM. In Expo, `expo-notifications` handles permissions, device tokens and local display, and Expo's push service (or your own backend talking to FCM and APNs directly) sends messages.

```ts
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowAlert: true, shouldPlaySound: false, shouldSetBadge: false }),
});

async function registerForPush(): Promise<string | null> {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", { name: "General", importance: Notifications.AndroidImportance.DEFAULT });
  }
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== "granted") ({ status } = await Notifications.requestPermissionsAsync());
  if (status !== "granted") return null;
  const token = await Notifications.getExpoPushTokenAsync({ projectId });   // or getDevicePushTokenAsync for raw APNs/FCM
  return token.data;                                                         // send to your backend, per device
}

Notifications.addNotificationReceivedListener(n => { /* foreground */ });
Notifications.addNotificationResponseReceivedListener(r => router.push(r.notification.request.content.data.url as string)); // tapped
```

Practices: ask for permission in context (Android 13 and later and iOS both require it), create Android channels, store tokens per device and refresh them, remove tokens on sign-out, and never rely on push for correctness because delivery is best effort. Push needs a real device and a development build, and some option names change between SDK versions, so check the current documentation.

## Deep linking

A deep link opens a specific screen from a URL. Use **verified links** (Android App Links and iOS Universal Links, `https://example.com/orders/42`, validated by `assetlinks.json` and `apple-app-site-association` on your domain) for security and web fallback, and a custom scheme (`myapp://orders/42`) for simple cases.

With Expo Router, routes are URLs, so a file `app/orders/[id].tsx` is already reachable at `/orders/42`. Configure the scheme and domains in `app.json` (`scheme`, `ios.associatedDomains`, `android.intentFilters`).

```ts
// app/orders/[id].tsx
export default function Order() {
  const { id } = useLocalSearchParams<{ id: string }>();
  if (!/^\d+$/.test(id)) return <Redirect href="/" />;        // treat link params as untrusted input
  return <OrderScreen id={Number(id)} />;
}
```

Handle the **cold start** case (the app launched by the link) and the **warm** case (already running), require sign-in for protected screens and return to the link target afterwards, and test with `npx uri-scheme open` or `adb shell am start -a android.intent.action.VIEW -d "https://example.com/orders/42"`.

## Navigation architecture

As an app grows, structure navigation deliberately:

- **Hierarchy:** a root stack containing auth routes and an app group; tabs inside the app group; stacks inside each tab. In Expo Router: `(auth)`, `(app)/(tabs)` route groups with layout files.
- **Auth gating:** a layout that redirects based on session state, so protected screens are never reachable unauthenticated.
- **Typed routes:** Expo Router's typed routes or React Navigation's `ParamList` types catch bad params at compile time.
- **Navigation outside components:** a navigation ref or the `router` object for flows triggered from services (for example sign-out on a refresh failure).
- **State vs params:** pass identifiers in params, load data on the destination, and keep shared data in the query cache or store rather than in route params.
- **Modals and sheets** as their own route presentation (`presentation: "modal"`).

```ts
// app/(app)/_layout.tsx
export default function AppLayout() {
  const { session, loading } = useAuth();
  if (loading) return <Splash />;
  if (!session) return <Redirect href="/sign-in" />;
  return <Stack />;
}
```

Keep screens thin and focus effects on screen focus (`useFocusEffect`) rather than mount, because screens in a stack stay mounted.

## Animations

React Native has three levels of animation:

- **`LayoutAnimation`**: animates the next layout change (list insertions, expanding a view) with one call.
- **`Animated` API**: declarative values and timing or spring functions; can run on the native driver (`useNativeDriver: true`) for opacity and transforms.
- **Reanimated**: animations and gesture reactions that run on the **UI thread** through worklets, so they stay smooth even when the JavaScript thread is busy.

Guidelines: animate `transform` and `opacity` (cheap) instead of `width`, `height` or `top` (layout work), respect reduced-motion settings (`AccessibilityInfo.isReduceMotionEnabled`), and keep durations short (150 to 300 ms for UI feedback).

## Gesture Handler

`react-native-gesture-handler` replaces the JavaScript touch system with native gesture recognisers that run on the UI side: pan, pinch, tap, long press, fling, rotation, and composition of them.

```ts
const pan = Gesture.Pan()
  .onUpdate(e => { translateX.value = e.translationX; })
  .onEnd(() => { translateX.value = withSpring(0); });

return (
  <GestureHandlerRootView style={{ flex: 1 }}>
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.card, animatedStyle]} />
    </GestureDetector>
  </GestureHandlerRootView>
);
```

Wrap the app in `GestureHandlerRootView`. Compose gestures with `Gesture.Simultaneous`, `Gesture.Exclusive` and `Gesture.Race`. Used with Reanimated, the callbacks are worklets, so gesture-driven animation never waits for the JavaScript thread.

## Reanimated

Reanimated uses **shared values** (`useSharedValue`) that live on the UI thread, **animated styles** (`useAnimatedStyle`) derived from them, and timing and spring helpers.

```ts
function SwipeCard({ children }: { children: React.ReactNode }) {
  const x = useSharedValue(0);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { rotate: `${x.value / 20}deg` }],
    opacity: interpolate(Math.abs(x.value), [0, 200], [1, 0.4], Extrapolation.CLAMP),
  }));

  const pan = Gesture.Pan()
    .onUpdate(e => { x.value = e.translationX; })
    .onEnd(e => {
      if (Math.abs(e.translationX) > 120) {
        x.value = withTiming(Math.sign(e.translationX) * 500, { duration: 200 }, done => { if (done) runOnJS(onDismiss)(); });
      } else {
        x.value = withSpring(0);
      }
    });

  return <GestureDetector gesture={pan}><Animated.View style={style}>{children}</Animated.View></GestureDetector>;
}
```

Key points: code marked as a **worklet** (the callbacks above) is compiled to run on the UI thread; to call normal JavaScript (state setters, navigation) from a worklet use `runOnJS`; reading `.value` inside `useAnimatedStyle` makes the style reactive. Entering and exiting layout animations (`FadeIn`, `Layout`) animate list changes declaratively. Check the documentation for the installed major version because the API around worklets has been evolving.

## Image optimization

Images dominate memory and bandwidth.

- **Size the source to the display:** request a thumbnail for lists (via a CDN with resize parameters), not the original photo.
- **Use `expo-image`** (or `react-native-fast-image` in bare projects) for disk and memory caching, blurhash placeholders, transitions and modern formats such as WebP and AVIF.
- **Set explicit width and height** for remote images; the layout cannot be computed without them.
- **Avoid decoding huge images** into memory: a 12 MP photo decodes to roughly 48 MB.
- **Compress before upload** with `expo-image-manipulator`.
- **Prefer vector** (SVG via `react-native-svg`) or icon fonts for simple graphics.

```ts
<Image
  source={{ uri: `${CDN}/p/${id}.jpg?w=240&q=70` }}
  style={{ width: 120, height: 120, borderRadius: 8 }}
  placeholder={{ blurhash }}
  contentFit="cover"
  cachePolicy="memory-disk"
  transition={150}
/>
```

## File uploads

Upload large files as **multipart form data** or by sending them directly to object storage with a **pre-signed URL**, which keeps big payloads away from your API servers.

```ts
async function uploadPhoto(uri: string, token: string, onProgress: (p: number) => void) {
  const task = FileSystem.createUploadTask(
    `${BASE}/photos`, uri,
    { httpMethod: "POST", uploadType: FileSystem.FileSystemUploadType.MULTIPART, fieldName: "file",
      mimeType: "image/jpeg", headers: { Authorization: `Bearer ${token}` } },
    p => onProgress(p.totalBytesSent / p.totalBytesExpectedToSend),
  );
  const result = await task.uploadAsync();
  if (!result || result.status >= 400) throw new Error(`Upload failed (${result?.status})`);
  return JSON.parse(result.body);
}
```

Practices: compress and resize first, show progress and allow cancel, retry with backoff for transient failures, make uploads **resumable or chunked** for large files, run long uploads with a background-capable mechanism (platform background sessions), validate type and size on the server, and never trust the client-reported MIME type. Handle the file URI types (`file://`, `content://` on Android).

## Camera and location integration

Both need **permissions** and a clear explanation. The flow is the same as in the other lessons: check status, explain, request, handle denied and permanently denied by sending the user to Settings, and degrade gracefully.

```ts
// Camera
const [permission, requestPermission] = useCameraPermissions();
if (!permission?.granted) return <Button title="Allow camera" onPress={requestPermission} />;
const cameraRef = useRef<CameraView>(null);
const photo = await cameraRef.current?.takePictureAsync({ quality: 0.7 });

// Location
const { status } = await Location.requestForegroundPermissionsAsync();
if (status !== "granted") throw new Error("Location permission denied");
const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
const sub = await Location.watchPositionAsync({ accuracy: Location.Accuracy.Balanced, distanceInterval: 50 }, onPosition);
// later: sub.remove();
```

Request the lowest accuracy that works, stop watchers when the screen blurs, treat background location as a separate permission that store review will question, and declare the usage descriptions (`NSCameraUsageDescription`, `NSLocationWhenInUseUsageDescription`) and Android permissions through the config plugin or manifest. For "pick or take one photo", `expo-image-picker` avoids most permission handling because the system UI does the work.

## Summary

Push notifications need permission, a per-device token, Android channels and handlers for foreground and tapped messages. Deep links should be verified links mapped onto typed, auth-gated navigation. Use Reanimated and Gesture Handler for animation and gestures that run on the UI thread, animate transforms and opacity, and respect reduced motion. Resize and cache images, upload large files with progress and retries, and treat camera and location as permissioned, resource-hungry features that you stop when not needed.

## Knowledge check

### Why is Reanimated preferred for gesture-driven animations?
- It uses fewer lines of code
- It replaces React state
- [x] Worklets run on the UI thread, so animation continues even when the JavaScript thread is busy
- It works only on iOS
Why: Gesture and animation callbacks execute on the UI thread, avoiding round trips to a busy JavaScript thread.

### Which properties are cheapest to animate?
- `width` and `height`
- `top` and `left`
- [x] `transform` and `opacity`
- `padding` and `margin`
Why: Transforms and opacity do not trigger layout, while size and position properties do.

### Why should deep link parameters be validated?
- They are always numeric
- Links cannot be spoofed
- [x] Any app or web page can open your link with arbitrary values, so they are untrusted input
- Expo Router validates them automatically
Why: Treat link parameters like request parameters: validate type and range and require authentication for protected screens.

### What should the app do if the user permanently denied camera access?
- Request again in a loop
- Crash with an error
- [x] Explain why it is needed and offer to open the app's settings
- Switch to the location permission
Why: The system will not show the dialog again, so only Settings can change it.

### What is the main advantage of pre-signed URL uploads?
- They avoid authentication
- They compress images
- [x] Large files go directly to object storage instead of passing through your API servers
- They work without internet
Why: The server only issues a short-lived signed URL, which reduces its load and bandwidth.

## Exercises

### Handle a notification tap {easy}
Write a hook `useNotificationRouting()` that navigates to the `url` in a tapped notification's data, but only for paths starting with `/`.
Expected: A tap with `{ url: "/orders/42" }` navigates; `{ url: "https://evil.example" }` is ignored.
Hint: Validate before calling `router.push`.
Solution:
```ts
export function useNotificationRouting() {
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener(response => {
      const url = response.notification.request.content.data?.url;
      if (typeof url === "string" && url.startsWith("/") && !url.startsWith("//")) {
        router.push(url as Href);
      }
    });
    return () => sub.remove();
  }, []);
}
```
Explain: Notification payloads can be influenced by others, so only internal paths are accepted (a path beginning with `//` would be a protocol-relative URL). The effect removes the listener on unmount. Reference code, not executed here.

### A draggable card with Reanimated {medium}
Make a card that follows the finger horizontally and springs back to its start position when released.
Expected: Smooth dragging and a spring back, with no JavaScript thread involvement.
Hint: Shared value, pan gesture, animated style.
Solution:
```ts
export function DraggableCard() {
  const x = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const pan = Gesture.Pan()
    .onUpdate(e => { x.value = e.translationX; })
    .onEnd(() => { x.value = withSpring(0); });
  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[{ width: 200, height: 120, borderRadius: 16, backgroundColor: "#0d9488" }, style]} />
    </GestureDetector>
  );
}
```
Explain: `x` lives on the UI thread, the gesture callbacks are worklets that update it, and `useAnimatedStyle` maps it to a transform, so each frame is computed without waiting for JavaScript. The app root needs `GestureHandlerRootView`. Reference code, not executed here.

### Safe upload with retry {hard}
Write `uploadWithRetry(upload, maxAttempts)` that retries a failed upload with exponential backoff and jitter only for network errors and 5xx statuses, never for 4xx.
Expected: A 503 is retried up to the limit; a 400 fails immediately.
Hint: Inspect an error carrying a numeric `status`.
Solution:
```ts
class HttpError extends Error { constructor(public status: number) { super(`HTTP ${status}`); } }

const isRetryable = (e: unknown) => !(e instanceof HttpError) || e.status >= 500;

export async function uploadWithRetry<T>(upload: () => Promise<T>, maxAttempts = 3): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await upload();
    } catch (e) {
      if (!isRetryable(e) || attempt >= maxAttempts - 1) throw e;
      const delay = Math.min(300 * 2 ** attempt, 5000) + Math.random() * 200;
      await new Promise(r => setTimeout(r, delay));
    }
  }
}
```
Explain: Client errors (4xx) will fail identically on every attempt, so retrying wastes time and battery. Backoff doubles the delay and the cap bounds it; jitter avoids many clients retrying at the same instant. Only idempotent or idempotency-keyed uploads should be retried. Reference code, not executed here.

## Interview

### How do you make animations smooth in React Native? {beginner}
Short: Animate transforms and opacity, and run them on the UI thread with Reanimated or the native driver.
Detail: Animations driven from JavaScript compete with rendering and handlers on one thread. The native driver and Reanimated worklets run on the UI thread, so the JavaScript thread can be busy without dropping frames. Avoid animating layout properties, keep lists virtualised, and measure with the performance monitor on a mid-range device.
Mistake: Updating React state every frame to drive an animation.
Follow-up: What is a worklet? | When would you use `runOnJS`?

### How would you implement push notifications end to end? {intermediate}
Short: Request permission, get a per-device token, send it to the backend, deliver through APNs and FCM, and handle foreground and tap events.
Detail: On the client create Android channels, request permission in context, obtain the token and register it with the user and device id, and refresh it when it changes. The backend sends messages through Expo's service or FCM and APNs directly, handling invalid-token feedback to prune dead tokens. The app handles foreground display, background delivery and the tap that routes to a validated screen. Remove the token on sign-out and treat delivery as best effort.
Mistake: Assuming every push arrives or that the token never changes.
Follow-up: What differs between a notification and a data message? | How do you test push on a simulator?

### How would you structure navigation in a large app with authentication and deep links? {advanced}
Short: Route groups for auth and app, a gating layout, typed routes, and verified links mapped onto the same routes.
Detail: Define `(auth)` and `(app)` groups with a layout that redirects by session state, so deep links to protected screens go to sign-in and resume afterwards. Keep params as ids, load data on the destination and treat link input as untrusted. Use typed routes to catch errors at build time, and configure App Links and Universal Links with domain verification. Provide a way to navigate from non-UI code, and use focus effects for work tied to screen visibility.
Mistake: Passing large objects through route params, which breaks on deep links and restore.
Follow-up: How do you handle a deep link when the app is cold-started? | How do you test navigation?
