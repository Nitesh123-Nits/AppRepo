---
id: f-m06
module: f-m06
title: API Integration
blurb: Talk to REST backends safely: http and Dio, JSON models, typed errors, interceptors, JWT and OAuth 2.0 with token refresh, pagination, retries and offline-first design.
mins: 60
objectives: Call a REST API with the http package and Dio and map responses to typed model classes | Translate transport failures into a small set of domain errors the UI can act on | Implement authentication with JWT, OAuth 2.0 and a safe single-flight token refresh | Design pagination, retries and an offline-first read path that works without a connection
prereqs: f-m05
links: Networking and data | https://docs.flutter.dev/data-and-backend/networking ;; JSON and serialization | https://docs.flutter.dev/data-and-backend/serialization/json ;; http package | https://pub.dev/packages/http ;; dio package | https://pub.dev/packages/dio
---
## REST API integration

A Flutter app is a client of the same REST services you would build with Spring Boot. The client concerns are different from the server's: the network is slow, unreliable and hostile, the app can be killed at any time, and the user is watching a spinner. Keep all of this behind a boundary so screens never see HTTP:

```
UI (widgets) -> state (Cubit / Notifier) -> Repository -> API client (http / Dio) -> network
```

> [!NOTE] Coming from Spring: the repository is your service layer, the API client is a Feign or `RestClient` interface, and the model classes are your DTOs. Never let a DTO shape leak into widgets.

Rules that apply to every call: use HTTPS, set timeouts, send only the data you need, never log tokens, and expect failure.

## HTTP package

The `http` package is the small, official-style choice: plain functions, no configuration surface.

```dart
import 'dart:convert';
import 'package:http/http.dart' as http;

Future<List<Todo>> fetchTodos(http.Client client) async {
  final response = await client
      .get(Uri.https('api.example.com', '/v1/todos', {'done': 'false'}),
          headers: {'Accept': 'application/json'})
      .timeout(const Duration(seconds: 10));

  if (response.statusCode != 200) {
    throw ApiException(response.statusCode, response.body);
  }
  final list = jsonDecode(response.body) as List<dynamic>;
  return list.map((e) => Todo.fromJson(e as Map<String, dynamic>)).toList();
}
```

Build URIs with `Uri.https` so query parameters are encoded for you, pass the `Client` in so tests can use `MockClient`, and add a timeout because the default is effectively unlimited. It has no interceptors, cancellation or built-in retry, so you write those yourself or move to Dio.

## Dio

Dio is a fuller HTTP client with base options, interceptors, cancellation, timeouts per phase, form data, progress callbacks and a typed exception.

```dart
final dio = Dio(BaseOptions(
  baseUrl: 'https://api.example.com/v1',
  connectTimeout: const Duration(seconds: 8),
  receiveTimeout: const Duration(seconds: 15),
  headers: {'Accept': 'application/json'},
));

Future<Todo> fetchTodo(int id, {CancelToken? cancel}) async {
  final res = await dio.get<Map<String, dynamic>>('/todos/$id', cancelToken: cancel);
  return Todo.fromJson(res.data!);
}
```

Dio throws a `DioException` whose `type` (connection timeout, bad response, cancel, connection error and others) tells you what went wrong. Prefer one shared `Dio` instance per backend, configured once. Choose `http` for small apps with few endpoints, and Dio when you need interceptors, cancellation or uploads with progress. Confirm names against the version you install, since Dio has renamed exception types in the past.

## JSON serialization

JSON arrives as `dynamic`. Turn it into typed objects at the boundary, once.

Two approaches:

- **Manual** `fromJson` and `toJson`: clear, no tooling, right for a handful of models.
- **Code generation** with `json_serializable` and `build_runner`, or `freezed`: far less typing and fewer typos for large APIs.

```dart
import 'package:json_annotation/json_annotation.dart';
part 'todo.g.dart';

@JsonSerializable()
class Todo {
  Todo({required this.id, required this.title, required this.done, this.dueAt});
  final int id;
  final String title;
  final bool done;
  @JsonKey(name: 'due_at')
  final DateTime? dueAt;

  factory Todo.fromJson(Map<String, dynamic> json) => _$TodoFromJson(json);
  Map<String, dynamic> toJson() => _$TodoToJson(this);
}
// dart run build_runner build
```

Parse in a background isolate with `compute` or `Isolate.run` when a response is large (hundreds of kilobytes), so the UI thread does not drop frames. Do not decode and re-encode JSON just to copy an object.

## Model classes

Good models are **immutable**, have `final` fields, a `const` constructor when possible, and value equality so state management can detect changes. Separate the layers:

- **DTO**: mirrors the wire format, including snake_case names and nullable fields.
- **Domain model**: what the app reasons about, with parsed dates, enums and non-null guarantees.

```dart
enum Priority { low, normal, high }

class TodoDto {
  TodoDto(this.id, this.title, this.priority);
  final int id; final String title; final String? priority;
}

class Todo {
  const Todo({required this.id, required this.title, required this.priority});
  final int id; final String title; final Priority priority;

  factory Todo.fromDto(TodoDto d) => Todo(
        id: d.id,
        title: d.title,
        priority: Priority.values.asNameMap()[d.priority] ?? Priority.normal,
      );
}
```

Mapping unknown enum values to a safe default keeps an old app working when the server adds a new value.

## API error handling

Do not let raw exceptions reach the UI. Translate every failure into a small sealed hierarchy that the screen can switch over.

```dart
sealed class AppFailure { const AppFailure(); }
class NoConnection extends AppFailure { const NoConnection(); }
class Timeout extends AppFailure { const Timeout(); }
class Unauthorized extends AppFailure { const Unauthorized(); }
class Validation extends AppFailure { const Validation(this.fields); final Map<String, String> fields; }
class ServerError extends AppFailure { const ServerError(this.status); final int status; }
class Unknown extends AppFailure { const Unknown(); }

AppFailure mapError(Object e) {
  if (e is DioException) {
    switch (e.type) {
      case DioExceptionType.connectionTimeout:
      case DioExceptionType.receiveTimeout:
      case DioExceptionType.sendTimeout:
        return const Timeout();
      case DioExceptionType.connectionError:
        return const NoConnection();
      case DioExceptionType.badResponse:
        final s = e.response?.statusCode ?? 0;
        if (s == 401) return const Unauthorized();
        if (s == 422) return Validation(parseFieldErrors(e.response?.data));
        if (s >= 500) return ServerError(s);
        return const Unknown();
      default:
        return const Unknown();
    }
  }
  return const Unknown();
}
```

Each failure maps to a user action: retry for timeout, "check your connection" for no connection, sign in again for unauthorised, field messages for validation. Log the technical detail, show the human message.

## Interceptors

An interceptor sees every request, response and error, so cross-cutting behaviour lives in one place, like a servlet filter.

```dart
class AuthInterceptor extends Interceptor {
  AuthInterceptor(this._tokens);
  final TokenStore _tokens;

  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) async {
    final token = await _tokens.accessToken();
    if (token != null) options.headers['Authorization'] = 'Bearer $token';
    handler.next(options);
  }
}

dio.interceptors.addAll([AuthInterceptor(tokens), LogInterceptor(requestHeader: false)]);
```

Typical interceptors: attach the access token, add a correlation id, refresh tokens on 401, retry transient errors, log in debug builds only, and record timing for monitoring. Order matters because each runs in the order added for requests. Never log the `Authorization` header.

## Request and response handling

Details that cause real bugs:

- **Methods and idempotency:** GET, PUT and DELETE are safe to repeat; POST is not. Send an `Idempotency-Key` header on payment-like POSTs so a retry cannot double-charge.
- **Status codes:** treat 2xx as success, 4xx as the client's fault (do not retry except 408 and 429), 5xx as possibly transient.
- **Headers:** honour `Retry-After` on 429 and 503, send `Accept-Language`, and use `ETag` with `If-None-Match` to save bandwidth.
- **Empty bodies:** 204 has no JSON, so do not call `jsonDecode` on it.
- **Character encoding:** `response.body` in `http` decodes by the declared charset; use `bodyBytes` for binary data.
- **Cancellation:** cancel requests when the screen is closed or the query changes.
- **Uploads and downloads:** use multipart and stream large files rather than loading them into memory.

## Authentication

Mobile apps authenticate with tokens, not server-side sessions. The pieces:

- **Access token**: short-lived (minutes), sent on every request.
- **Refresh token**: long-lived, used only to get a new access token, and stored in secure storage.
- **Sign-out**: delete both locally and revoke the refresh token on the server.

Keep tokens out of `SharedPreferences`, logs, analytics and crash reports. Keep the token store behind an interface so tests can fake it. The user-facing sign-in itself should use the system's secure flows (see OAuth below) rather than a password field that you handle yourself, when the identity provider supports it.

## JWT

A JSON Web Token has three base64url parts: header, payload (claims) and signature. The client can read the claims, such as `exp` (expiry) and `sub` (subject), but must never trust them for authorisation: only the server verifies the signature.

```dart
DateTime? tokenExpiry(String jwt) {
  final parts = jwt.split('.');
  if (parts.length != 3) return null;
  final payload = utf8.decode(base64Url.decode(base64Url.normalize(parts[1])));
  final exp = (jsonDecode(payload) as Map<String, dynamic>)['exp'];
  return exp is int ? DateTime.fromMillisecondsSinceEpoch(exp * 1000, isUtc: true) : null;
}
```

Use the expiry only as a hint to refresh slightly early. The app still has to handle a 401, because the server can revoke a token or the device clock may be wrong. Do not put secrets in a JWT: the payload is only encoded, not encrypted.

## OAuth 2.0

For third-party or enterprise sign-in use the **Authorization Code flow with PKCE** in the system browser, never an embedded web view. The app starts the flow, the user signs in on the provider's page, and the provider redirects back to the app through a custom scheme or an HTTPS app link with a one-time code, which the app exchanges for tokens together with the PKCE verifier.

```dart
// Sketch with the flutter_appauth package; check its README for the exact API of your version.
final result = await appAuth.authorizeAndExchangeCode(
  AuthorizationTokenRequest(
    clientId, 'com.example.app:/oauth2redirect',
    issuer: 'https://id.example.com',
    scopes: ['openid', 'profile', 'offline_access'],
  ),
);
await tokens.save(result.accessToken!, result.refreshToken);
```

A mobile app is a public client, so it cannot keep a client secret. PKCE replaces the secret by proving that the app that started the flow is the one finishing it. Request the smallest scopes you need.

## Token refresh

When a request returns 401, get a new access token and retry once. The classic bug is a burst of requests all failing and all starting a refresh at the same time; the refresh token rotates, so only the first succeeds and the user is logged out. Use a **single-flight** refresh:

```dart
class RefreshInterceptor extends QueuedInterceptor {
  RefreshInterceptor(this._dio, this._tokens);
  final Dio _dio;
  final TokenStore _tokens;

  @override
  Future<void> onError(DioException err, ErrorInterceptorHandler handler) async {
    if (err.response?.statusCode != 401 || err.requestOptions.extra['retried'] == true) {
      return handler.next(err);
    }
    try {
      await _tokens.refresh(); // QueuedInterceptor serialises concurrent callers
      final req = err.requestOptions..extra['retried'] = true;
      req.headers['Authorization'] = 'Bearer ${await _tokens.accessToken()}';
      handler.resolve(await _dio.fetch(req));
    } catch (_) {
      await _tokens.clear();
      handler.next(err); // the UI then routes to sign-in
    }
  }
}
```

`QueuedInterceptor` runs one error at a time, so the second 401 finds an already refreshed token. Mark the retried request so you never loop, and make the refresh call on a separate Dio without this interceptor.

## Pagination

Never fetch a whole table. There are three server styles:

- **Offset or page**: `?page=3&size=20`. Simple, but items can be skipped or repeated when data changes.
- **Cursor**: `?after=abc123`. Stable under inserts, the best choice for feeds.
- **Link or `next` URL** in the response.

```dart
class PagedList<T> {
  PagedList({this.items = const [], this.cursor, this.hasMore = true, this.loading = false});
  final List<T> items; final String? cursor; final bool hasMore; final bool loading;
}

Future<void> loadNext() async {
  if (state.loading || !state.hasMore) return;
  state = state.copyWith(loading: true);
  final page = await repo.todos(after: state.cursor, limit: 20);
  state = PagedList(items: [...state.items, ...page.items], cursor: page.next, hasMore: page.next != null);
}
```

Trigger the next load a screen-height before the end, never fire two loads at once, de-duplicate by id, and reset on pull-to-refresh.

## Retry mechanisms

Retry only what is safe and likely to succeed: network errors, timeouts, 502, 503 and 504, and 429 after the `Retry-After` time. Do not retry 400, 401 (handled by refresh), 403, 404 or 422. Use **exponential backoff with jitter** so thousands of clients do not retry in lockstep.

```dart
Future<T> withRetry<T>(Future<T> Function() op, {int max = 3}) async {
  final random = Random();
  for (var attempt = 0;; attempt++) {
    try {
      return await op();
    } on AppFailure catch (f) {
      final retryable = f is Timeout || f is NoConnection || (f is ServerError && f.status >= 502);
      if (!retryable || attempt >= max - 1) rethrow;
      final delayMs = 300 * (1 << attempt) + random.nextInt(200); // 300, 600, 1200 plus jitter
      await Future<void>.delayed(Duration(milliseconds: delayMs));
    }
  }
}
```

Only retry non-idempotent writes with an idempotency key. Keep the total time bounded so the user is not left waiting for a minute.

## Offline-first applications

Offline-first means the **local database is the source of truth for the UI**, and the network only keeps it up to date. The screen reads from storage, shows data immediately, and a background sync refreshes it.


```dart
class TodoRepository {
  TodoRepository(this._api, this._db);
  final TodoApi _api; final TodoDao _db;

  Stream<List<Todo>> watch() => _db.watchAll(); // UI listens here

  Future<void> refresh() async {
    final remote = await withRetry(_api.fetchAll);
    await _db.replaceAll(remote); // the stream emits the new rows
  }

  Future<void> add(String title) async {
    final local = await _db.insertPending(title); // visible at once
    try {
      await _api.create(local.clientId, title);
      await _db.markSynced(local.clientId);
    } catch (_) {
      // stays pending; a sync worker retries it when the network returns
    }
  }
}
```

Design decisions to make explicitly: a **pending queue** for writes made offline, a **conflict policy** (last write wins, server wins or merge), a stable **client-generated id** so retries are idempotent, a visible "last synced" and offline indicator, and connectivity as a hint only, because "connected" does not mean "reachable". The next module covers the databases and synchronisation in detail.

## Summary

Hide the network behind a repository, parse JSON once into immutable typed models, and convert every failure into a small set of domain errors. Use interceptors for authentication, logging and retries; use OAuth 2.0 with PKCE and short-lived JWT access tokens with a single-flight refresh. Page with cursors, retry only safe operations with backoff and jitter, and make the local database the source of truth so the app works offline.

## Knowledge check

### Why should an access token not be stored in `SharedPreferences`?
- It is too large
- It cannot store strings
- [x] It is plain, unencrypted storage that other tools or a rooted device can read
- It is deleted every time the app starts
Why: Tokens are credentials. Use secure storage backed by the Android Keystore and iOS Keychain instead.

### Several requests fail with 401 at the same moment. What prevents multiple simultaneous refresh calls?
- Increasing the timeout
- Retrying every request three times
- [x] A single-flight refresh, such as a `QueuedInterceptor` that serialises refresh attempts
- Decoding the JWT on the client
Why: Refresh tokens often rotate, so concurrent refreshes invalidate each other. Serialising them lets later requests reuse the first new token.

### Which failure should normally not be retried automatically?
- A connection timeout
- A 503 response
- [x] A 422 validation error
- A 429 response after waiting for `Retry-After`
Why: A validation error will fail the same way every time. Retries are for transient failures such as timeouts and 5xx or rate limits.

### What does PKCE add to the OAuth 2.0 authorization code flow for mobile apps?
- A client secret stored in the app
- Encryption of the access token
- [x] Proof that the app finishing the flow is the one that started it, without a secret
- Automatic token refresh
Why: A mobile app is a public client and cannot protect a secret. PKCE uses a one-time verifier and challenge, so an intercepted code is useless to another app.

### In an offline-first design, what does the UI read from?
- The network response directly
- A global variable
- [x] The local database, which the repository keeps in sync with the server
- The service worker cache
Why: Reading from local storage gives instant, consistent data with or without a connection. Network calls update the database, which notifies the UI.

## Exercises

### Map transport errors to domain failures {easy}
Write `AppFailure mapStatus(int status)` that returns `Unauthorized` for 401, `Validation` (with no fields) for 422, `ServerError` for 500 and above, and `Unknown` otherwise, using the sealed class from the lesson.
Input: 401, 422, 503, 404
Expected: Unauthorized, Validation, ServerError(503), Unknown
Hint: A `switch` with relational patterns handles ranges.
Solution:
```dart
AppFailure mapStatus(int status) => switch (status) {
      401 => const Unauthorized(),
      422 => const Validation({}),
      >= 500 => ServerError(status),
      _ => const Unknown(),
    };
```
Explain: Switch expressions return a value directly. The `>= 500` relational pattern is checked after the exact matches, and `_` is the default. Keeping this in one function means every screen reacts to the same set of failures. Reference code, not executed here.

### Single-flight token refresh {hard}
Write a `TokenStore.refresh()` that, however many callers invoke it at once, performs only one network refresh and returns the same result to every caller.
Expected: Ten concurrent calls trigger exactly one HTTP request.
Complexity: O(1) extra memory
Hint: Keep the in-flight `Future` in a field and clear it when it finishes.
Hint: Use `whenComplete` to reset the field, including on error.
Solution:
```dart
class TokenStore {
  TokenStore(this._api, this._storage);
  final AuthApi _api;
  final SecureStore _storage;
  Future<String>? _inFlight;

  Future<String> refresh() {
    return _inFlight ??= _doRefresh().whenComplete(() => _inFlight = null);
  }

  Future<String> _doRefresh() async {
    final refreshToken = await _storage.read('refresh_token');
    if (refreshToken == null) throw const Unauthorized();
    final tokens = await _api.refresh(refreshToken);
    await _storage.write('access_token', tokens.access);
    await _storage.write('refresh_token', tokens.refresh);
    return tokens.access;
  }
}
```
Explain: The first caller creates the future and stores it; later callers receive that same future. Dart runs on one thread per isolate, so the `??=` check and assignment cannot interleave. `whenComplete` clears the field on success and failure, so a failed refresh can be tried again later. Reference code, not executed here.

### Backoff delay with jitter {medium}
Write `Duration backoff(int attempt)` that returns a base delay of 300 ms doubled for each attempt, capped at 5 seconds, plus a random jitter of up to 200 ms.
Input: attempt 0, 1, 2, 10
Expected: about 300, 600, 1200 and 5000 ms, each plus 0 to 199 ms
Hint: Use `min` from `dart:math`.
Solution:
```dart
import 'dart:math';

final _random = Random();

Duration backoff(int attempt) {
  final base = min(300 * (1 << attempt), 5000);
  return Duration(milliseconds: base + _random.nextInt(200));
}
```
Explain: Doubling spreads retries over time, the cap bounds the wait, and jitter stops many clients from retrying in the same instant. For very large `attempt` values the shift could overflow, so clamp the attempt count (for example at 10) before shifting in production. Reference code, not executed here.

## Interview

### How would you structure networking in a Flutter app? {beginner}
Short: Hide the HTTP client behind a repository, parse JSON into typed models, and map errors to domain failures.
Detail: Widgets talk to a state holder, which talks to a repository, which uses an API client built on `http` or Dio. The client is configured once with a base URL, timeouts and interceptors. DTOs mirror the wire format and are mapped to domain models. The repository returns domain objects or typed failures, so tests can fake it and the UI never sees status codes or JSON.
Mistake: Calling `http.get` inside widgets, and parsing JSON in the UI.
Follow-up: When would you pick Dio over http? | How do you test the API client?

### How do you implement token refresh without logging the user out by accident? {intermediate}
Short: Retry once after a 401 using a single-flight refresh, and sign out only when the refresh itself is rejected.
Detail: An interceptor attaches the access token. On a 401 it calls a refresh method that is serialised so concurrent failures share one network call, then replays the original request once with the new token. If the refresh token is rejected, it clears storage and routes to sign-in. Use a separate client for the refresh endpoint, mark replayed requests to prevent loops, and treat a network failure during refresh as retryable, not as a logout.
Mistake: Refreshing in parallel with a rotating refresh token, so the second refresh invalidates the first.
Follow-up: Where should the tokens be stored? | What happens if the device clock is wrong?

### How would you make a list screen work offline and sync safely? {advanced}
Short: Read from the local database, queue writes with client ids, retry in the background, and define a conflict policy.
Detail: The repository exposes a stream from the database. Refreshes fetch from the API and write into the database, which notifies the UI. Offline writes go to a pending table with a client-generated id, and a sync worker replays them with an idempotency key when the network returns, using backoff. Choose a conflict policy up front: server wins, last write wins using timestamps or versions, or field-level merge. Show sync status, handle deletions with tombstones, and make migrations preserve pending items.
Mistake: Using the connectivity flag as proof that the server is reachable, or losing queued writes on app update.
Follow-up: How do you prevent duplicate creates after a timeout? | What changes if two devices edit the same item?
