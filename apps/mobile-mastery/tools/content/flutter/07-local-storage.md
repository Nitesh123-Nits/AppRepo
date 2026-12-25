---
id: f-m07
module: f-m07
title: Local Storage
blurb: Choose the right store for the data: SharedPreferences, SQLite and Drift, Hive and Isar, secure storage, caches, safe migrations and synchronisation with a server.
mins: 50
objectives: Pick the correct storage mechanism for settings, relational data, documents and secrets | Define a typed Drift schema with queries, streams and a tested migration | Build a cache with a clear freshness policy and eviction | Design a sync strategy with a pending queue, conflict policy and tombstones
prereqs: f-m06
links: Persist data with SQLite | https://docs.flutter.dev/cookbook/persistence/sqlite ;; Store key-value data on disk | https://docs.flutter.dev/cookbook/persistence/key-value ;; drift | https://pub.dev/packages/drift ;; flutter_secure_storage | https://pub.dev/packages/flutter_secure_storage
---
## Choosing a store

Match the store to the shape of the data:

| Data | Store |
|---|---|
| A few settings, flags, last-used values | SharedPreferences |
| Relational data, queries, joins, transactions | SQLite, usually through Drift |
| Many documents or objects with simple queries | Hive or Isar (see the maintenance note below) |
| Tokens, keys, anything secret | Secure storage |
| Re-downloadable content | A cache with an expiry |

> [!NOTE] Coming from Spring: SQLite plus Drift is your JPA and Flyway on a very small, single-user database. Think "one embedded database per install" instead of a shared server.

## SharedPreferences

`shared_preferences` stores small key-value pairs (bool, int, double, String, List of String) in the platform's preference store. It is for **settings**, not data.

```dart
final prefs = await SharedPreferences.getInstance();
await prefs.setString('theme', 'dark');
final theme = prefs.getString('theme') ?? 'system';
```

Limits: values are not encrypted, there are no queries or transactions, large values are slow and can be lost if the write is interrupted, and there is no schema, so you must version your keys yourself. Never put tokens or personal data here. Wrap it in a small class with typed getters so the key strings live in one place.

## SQLite

SQLite is an embedded, transactional SQL database in a single file, with no server. The `sqflite` package and `sqlite3` with Drift are the common routes. Use it when data has relationships, you need filtering and sorting, or a few thousand rows must stay consistent.

```dart
final db = await openDatabase(
  join(await getDatabasesPath(), 'app.db'),
  version: 1,
  onCreate: (db, v) => db.execute(
    'CREATE TABLE todos(id INTEGER PRIMARY KEY, title TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0)',
  ),
);
await db.insert('todos', {'title': 'Write tests', 'done': 0});
final rows = await db.query('todos', where: 'done = ?', whereArgs: [0], orderBy: 'id DESC');
```

Always use `?` placeholders and `whereArgs`, never string concatenation, to avoid SQL injection. Use a `batch` or a `transaction` for many writes, because each separate write is a disk sync. Indices on columns you filter by keep queries fast as data grows.

## Drift

Drift (formerly Moor) is a type-safe layer over SQLite: tables are Dart classes, queries are checked at compile time, and results can be **streams** that re-emit when the underlying rows change, which is ideal for offline-first screens.

```dart
class Todos extends Table {
  IntColumn get id => integer().autoIncrement()();
  TextColumn get title => text().withLength(min: 1, max: 200)();
  BoolColumn get done => boolean().withDefault(const Constant(false))();
  DateTimeColumn get updatedAt => dateTime().withDefault(currentDateAndTime)();
}

@DriftDatabase(tables: [Todos])
class AppDatabase extends _$AppDatabase {
  AppDatabase(super.e);
  @override
  int get schemaVersion => 1;

  Stream<List<Todo>> watchOpen() =>
      (select(todos)..where((t) => t.done.equals(false))..orderBy([(t) => OrderingTerm.desc(t.updatedAt)])).watch();

  Future<int> add(String title) => into(todos).insert(TodosCompanion.insert(title: title));
}
// dart run build_runner build
```

Run it with `drift_flutter` or the platform's native executor, and keep heavy queries off the UI thread by using a background isolate executor. Check the documentation for the setup of the version you use, since the connection helpers have changed between releases.

## Hive

Hive is a lightweight key-value and object store written in Dart. Data lives in "boxes", and objects can be stored with generated adapters.

```dart
await Hive.initFlutter();
final box = await Hive.openBox<String>('cache');
await box.put('greeting', 'hello');
final value = box.get('greeting');
```

It is fast for simple reads and writes and needs no native code, but it has no relational queries, no real migrations (you manage schema changes in adapters), and the original package has had long gaps in maintenance. Community forks exist. Check the repository's recent activity before you adopt it for a long-lived product.

## Isar

Isar is an object database with indexes, queries, links between objects and watchers, built for Flutter. It is attractive when you want fast, queryable collections without writing SQL.

```dart
@collection
class Note {
  Id id = Isar.autoIncrement;
  @Index() late String title;
  late DateTime createdAt;
}

final isar = await Isar.open([NoteSchema], directory: dir.path);
await isar.writeTxn(() => isar.notes.put(Note()..title = 'Idea'..createdAt = DateTime.now()));
final recent = await isar.notes.where().sortByCreatedAtDesc().findAll();
```

Important caveat: the original Isar project's maintenance slowed, and community continuations exist. Verify the current state of the package you intend to depend on, and keep data access behind a repository interface so that you can swap the engine. For relational data with long-term support needs, Drift on SQLite is the safer default.

## Secure storage

Secrets go in the platform's secure storage: the Keychain on iOS and an encrypted store backed by the Keystore on Android. The `flutter_secure_storage` package wraps both.

```dart
const storage = FlutterSecureStorage();
await storage.write(key: 'refresh_token', value: token);
final saved = await storage.read(key: 'refresh_token');
await storage.delete(key: 'refresh_token');
```

Practical points:

- Store only small secrets (tokens, keys, a database passphrase), not bulk data.
- On Android, `flutter_secure_storage` options and minimum SDK requirements have changed between versions, so read the README for yours.
- iOS Keychain items can survive an uninstall, so clear them on first launch after a fresh install if that matters to you.
- Secure storage protects data at rest on an unrooted device. It does not protect against a compromised device or against secrets embedded in the app binary.
- To encrypt a whole database, use SQLCipher-based packages and keep the passphrase in secure storage.

## Caching

A cache holds a copy of data that is expensive to fetch. Decide four things up front:

1. **What is cached:** responses, images, computed results.
2. **Where:** memory (fast, lost on restart), disk (survives), or both.
3. **Freshness:** a time-to-live, an `ETag`, or "serve stale, then refresh" (stale-while-revalidate).
4. **Eviction:** a size or age limit, so the cache cannot grow forever.

```dart
class TtlCache<T> {
  TtlCache(this.ttl, {this.maxEntries = 100});
  final Duration ttl;
  final int maxEntries;
  final _map = <String, ({T value, DateTime at})>{};

  T? get(String key) {
    final e = _map.remove(key);
    if (e == null) return null;
    if (DateTime.now().difference(e.at) > ttl) return null;
    _map[key] = e; // re-insert: most recently used goes last
    return e.value;
  }

  void put(String key, T value) {
    _map.remove(key);
    _map[key] = (value: value, at: DateTime.now());
    if (_map.length > maxEntries) _map.remove(_map.keys.first); // evict least recently used
  }
}
```

Dart's map keeps insertion order, which makes this small LRU possible. For images use `cached_network_image`, which handles disk caching. Remember to clear user-specific caches on sign-out.

## Database migrations

The schema of an installed app must evolve without losing the user's data, and a user may jump several versions at once. Every change needs a migration step from version N to N+1, and the steps run in order.

```dart
@override
int get schemaVersion => 3;

@override
MigrationStrategy get migration => MigrationStrategy(
      onCreate: (m) => m.createAll(),
      onUpgrade: (m, from, to) async {
        if (from < 2) await m.addColumn(todos, todos.dueAt);
        if (from < 3) {
          await m.createTable(tags);
          await customStatement('CREATE INDEX idx_todos_done ON todos(done)');
        }
      },
      beforeOpen: (details) async {
        await customStatement('PRAGMA foreign_keys = ON');
      },
    );
```

Rules: never edit an old migration after release, prefer additive changes (new nullable columns or tables), test an upgrade from every shipped version using a real old database file, and take a backup or copy before a destructive step. Drift can also generate and verify schema snapshots to test migrations. Without a migration, an app update can crash on startup for existing users.

## Data synchronization

Sync keeps the local database and the server consistent when both can change and the network is unreliable. The main building blocks:

- **Client-generated ids** (UUID) so creates can be retried safely.
- **Pending queue:** each local change is recorded with a state (`pending`, `synced`, `failed`) and sent in order.
- **Change tracking:** `updated_at` or a version number on every row, and a `since` token to pull only changes after the last sync.
- **Tombstones:** deleting marks a row as deleted instead of removing it, so the deletion can reach other devices.
- **Conflict policy:** server wins, last write wins by version, or merge per field.

```dart
Future<void> sync() async {
  // 1. push local changes
  for (final change in await _db.pendingChanges()) {
    try {
      await _api.upsert(change.toDto(), idempotencyKey: change.id);
      await _db.markSynced(change.id);
    } on Conflict catch (c) {
      await _db.applyServerVersion(c.serverVersion); // server wins
    }
  }
  // 2. pull remote changes since the last cursor
  final delta = await _api.changesSince(await _db.lastCursor());
  await _db.transaction(() async {
    await _db.applyChanges(delta.items, tombstones: delta.deletedIds);
    await _db.saveCursor(delta.nextCursor);
  });
}
```

Push first so the server can resolve conflicts, then pull. Do the apply step in one transaction and save the cursor with it, so a crash cannot leave the data half-updated. Trigger sync on app start, on connectivity regained, after a local write (debounced), and periodically in a background task. Show the user when the last sync happened.

## Summary

Use SharedPreferences for small settings, SQLite through Drift for relational data with streams and verified migrations, an object store only after checking its maintenance, and secure storage for secrets. Give every cache a freshness rule and a size limit, ship a migration for every schema change and test upgrades from old databases, and base synchronisation on client ids, a pending queue, change cursors, tombstones and a stated conflict policy.

## Knowledge check

### Which data belongs in SharedPreferences?
- A refresh token
- A table of 20,000 orders
- [x] The user's chosen theme and a few feature flags
- A user's password
Why: SharedPreferences is for small, non-sensitive settings. Secrets belong in secure storage and large relational data in a database.

### Why does Drift expose queries as streams?
- To make SQLite faster
- To avoid writing migrations
- [x] So the UI automatically updates when the underlying rows change
- To encrypt the database
Why: A `watch()` stream re-emits when affected tables change, which fits an offline-first design where the database is the source of truth.

### An app update adds a column. Existing users crash on launch. What is the most likely cause?
- The column name was too long
- SQLite does not support new columns
- [x] The schema version was not raised and no migration step adds the column
- The device is offline
Why: Existing databases keep the old schema. Without a higher `schemaVersion` and an `onUpgrade` step, queries reference a column that does not exist.

### Why use tombstones for deleted records in a synchronised app?
- To save disk space
- To speed up inserts
- [x] So the deletion can be sent to the server and to other devices
- To avoid needing ids
Why: If a row is physically removed, there is nothing left to tell other replicas it was deleted. A deleted marker can be synchronised and cleaned up later.

### What is the main risk of relying on secure storage alone for protecting data?
- It cannot store strings
- It is slower than a network call
- [x] It does not protect against a compromised device, or secrets compiled into the app
- It works only on Android
Why: Secure storage protects data at rest under normal operating system rules. Rooted devices, malware and hard-coded secrets are outside its guarantees.

## Exercises

### A typed settings wrapper {easy}
Create `AppSettings` around `SharedPreferences` with a typed `themeMode` getter and setter that stores the enum name and returns `ThemeMode.system` when nothing is stored or the value is unknown.
Expected: Invalid or missing values give `ThemeMode.system`.
Hint: `ThemeMode.values.asNameMap()` converts a name to a value.
Solution:
```dart
class AppSettings {
  AppSettings(this._prefs);
  final SharedPreferences _prefs;
  static const _key = 'theme_mode';

  ThemeMode get themeMode =>
      ThemeMode.values.asNameMap()[_prefs.getString(_key)] ?? ThemeMode.system;

  Future<void> setThemeMode(ThemeMode mode) => _prefs.setString(_key, mode.name);
}
```
Explain: Keeping the key and the conversion in one class means the rest of the app never touches strings. An unknown stored value (for example from a future version) safely falls back to the default. Reference code, not executed here.

### Write and test a migration {medium}
The `todos` table has `id` and `title`. Version 2 adds a nullable `due_at` column, and version 3 adds an index on `done`. Write the `onUpgrade` for Drift or SQLite so that a user upgrading from version 1 directly to version 3 gets both changes.
Expected: Upgrading 1 to 3 runs both steps in order; 2 to 3 runs only the index step.
Hint: Use independent `if (from < N)` checks, not `else if`.
Solution:
```dart
onUpgrade: (m, from, to) async {
  if (from < 2) {
    await m.addColumn(todos, todos.dueAt);
  }
  if (from < 3) {
    await customStatement('CREATE INDEX IF NOT EXISTS idx_todos_done ON todos(done)');
  }
},
```
Explain: Each check handles one version step, so a user who skips versions runs every missing step. `IF NOT EXISTS` makes the statement safe to repeat. To test it, create a version 1 database file, open it with the new code, and assert on the schema and the preserved rows. Reference code, not executed here.

### An LRU cache with a size limit {hard}
Implement a generic `LruCache<K, V>` with `get` and `put` where `get` marks an item as recently used and the cache evicts the least recently used item when it exceeds `capacity`.
Input: capacity 2; put a, put b, get a, put c
Expected: b is evicted; a and c remain
Complexity: O(1) per operation, O(capacity) memory
Hint: A Dart `LinkedHashMap` (the default `Map`) keeps insertion order.
Solution:
```dart
class LruCache<K, V> {
  LruCache(this.capacity) : assert(capacity > 0);
  final int capacity;
  final _map = <K, V>{};

  V? get(K key) {
    if (!_map.containsKey(key)) return null;
    final value = _map.remove(key) as V;
    _map[key] = value; // move to most recent
    return value;
  }

  void put(K key, V value) {
    _map.remove(key);
    _map[key] = value;
    if (_map.length > capacity) _map.remove(_map.keys.first);
  }
}
```
Explain: Removing and re-inserting moves an entry to the end of the iteration order, so the first key is always the least recently used. Each operation does a constant number of hash-map operations. A null value stored for a key is handled by `containsKey`. Reference code, not executed here.

## Interview

### When would you choose SQLite or Drift over SharedPreferences or Hive? {beginner}
Short: Choose SQLite when the data is relational or large, and needs queries, transactions and migrations.
Detail: SharedPreferences is for a handful of settings. Hive-style stores are simple and fast for flat objects but lack relational queries and a migration framework. SQLite with Drift gives joins, indices, transactions, type-safe queries, reactive streams and a defined migration path, which matters as the schema evolves over years of releases.
Mistake: Storing growing lists as one JSON string in SharedPreferences.
Follow-up: How do you test a Drift database? | What do you lose by using an object store?

### How do you migrate a local database safely across app versions? {intermediate}
Short: Increment the schema version, add one idempotent step per version, never edit shipped steps, and test upgrades from each old version.
Detail: Users can update from any previous version, so migrations are chained: each `from < N` block upgrades one step. Favour additive changes; for destructive changes create the new table, copy the data, then drop the old one inside a transaction. Keep sample databases from released versions in the test suite, and assert that data survives. A failed migration should not leave a half-migrated file, so use transactions where SQLite allows it.
Mistake: Dropping and recreating tables on upgrade, which deletes user data.
Follow-up: How do you roll back a bad migration after release? | How do you migrate when the old data is encrypted?

### How would you design synchronisation between a mobile database and a server? {advanced}
Short: Use client ids, a pending queue, change cursors, tombstones and an explicit conflict policy, applied transactionally.
Detail: Every local write is stored with a pending state and sent in order with an idempotency key. The server returns a version or timestamp so conflicts are detectable. Pulls use a cursor to fetch only changes since the last sync, and are applied in one transaction with the new cursor. Deletes are tombstones. The conflict policy depends on the data: server-wins is simplest, last-write-wins can lose edits, and field-level merge or operational transforms suit collaborative content. Monitor sync failures and expose status in the UI.
Mistake: Using the device clock for conflict resolution, since clocks differ and can be changed.
Follow-up: How do you sync large binary files? | What changes with a multi-device user?
