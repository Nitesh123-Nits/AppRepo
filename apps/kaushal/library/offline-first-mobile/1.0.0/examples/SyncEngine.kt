/** Pure logic without Android classes, so it runs in plain unit tests. WorkManager only calls sync(). */
data class Note(val id: String, val text: String, val version: Long, val deleted: Boolean = false)
data class PendingChange(val key: String, val note: Note) // key: idempotency key, created with the edit

sealed interface PushResult {
    data class Accepted(val version: Long) : PushResult
    data class Conflict(val server: Note) : PushResult
    data class Rejected(val reason: String) : PushResult
    data object Unavailable : PushResult // network error or 5xx: try again later
}

interface SyncApi {
    fun push(change: PendingChange): PushResult
    fun changesSince(cursor: String?): Pair<List<Note>, String>
}

interface LocalStore {
    fun outbox(): List<PendingChange>                          // oldest first
    fun markSynced(change: PendingChange, version: Long)       // both calls also remove the outbox entry,
    fun markProblem(change: PendingChange, state: String, server: Note?) // in one transaction
    fun cursor(): String?
    fun saveFromServer(notes: List<Note>, cursor: String)      // one transaction
}

class SyncEngine(private val api: SyncApi, private val store: LocalStore) {
    /** Returns false when the caller should schedule a retry with backoff. */
    fun sync(): Boolean {
        val blocked = mutableSetOf<String>()
        val accepted = mutableMapOf<String, Long>() // a second edit of a record builds on the version the first one got
        for (change in store.outbox()) {
            if (change.note.id in blocked) continue // later edits build on the one that failed
            val base = accepted[change.note.id] ?: change.note.version
            when (val result = api.push(change.copy(note = change.note.copy(version = base)))) {
                is PushResult.Accepted -> { store.markSynced(change, result.version); accepted[change.note.id] = result.version }
                is PushResult.Conflict -> { store.markProblem(change, "CONFLICT", result.server); blocked += change.note.id }
                is PushResult.Rejected -> { store.markProblem(change, "REJECTED", null); blocked += change.note.id }
                PushResult.Unavailable -> return false
            }
        }
        val (changes, next) = api.changesSince(store.cursor())
        val unsent = store.outbox().map { it.note.id }.toSet() + blocked
        // A pulled record must not overwrite an edit that has not been sent yet. The server reports that one as a conflict.
        store.saveFromServer(changes.filter { it.id !in unsent }, next)
        return true
    }
}
