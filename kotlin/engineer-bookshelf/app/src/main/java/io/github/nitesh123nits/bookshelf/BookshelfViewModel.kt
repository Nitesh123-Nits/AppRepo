package io.github.nitesh123nits.bookshelf

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import io.github.nitesh123nits.bookshelf.data.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

data class SyncState(val busy: Boolean = false, val message: String = "")

class BookshelfViewModel(app: Application) : AndroidViewModel(app) {
    private val content = ContentRepository(app.assets)
    private val store = ProgressStore(app)
    private val client = SyncClient()

    private val _library = MutableStateFlow<Library?>(null)
    val library: StateFlow<Library?> = _library.asStateFlow()
    /** Null until the saved state has been read, so the app never opens in the wrong mode. */
    val progress: StateFlow<Progress?> = store.progress.stateIn(viewModelScope, SharingStarted.Eagerly, null)
    private val _sync = MutableStateFlow(SyncState())
    val sync: StateFlow<SyncState> = _sync.asStateFlow()

    private val index = viewModelScope.async(start = kotlinx.coroutines.CoroutineStart.LAZY) {
        val books = content.library().books.map { content.book(it.id) }
        withContext(Dispatchers.Default) { SearchIndex(books) }
    }

    init { viewModelScope.launch { _library.value = content.library() } }

    suspend fun book(id: String) = content.book(id)

    suspend fun search(query: String): List<Hit> {
        val ready = index.await()
        return withContext(Dispatchers.Default) { ready.search(query) }
    }

    fun toggleCompleted(bookId: String, chapterId: String) = update { it.change(bookId, chapterId, now()) { m -> m.copy(completed = !m.completed) } }
    fun toggleBookmark(bookId: String, chapterId: String) = update { it.change(bookId, chapterId, now()) { m -> m.copy(bookmarked = !m.bookmarked) } }
    fun opened(bookId: String, chapterId: String) = update { it.copy(last = LastRead(bookId, chapterId)) }
    fun changeText(by: Float) = update { it.copy(textScale = (it.textScale + by).coerceIn(0.85f, 1.5f)) }

    fun chooseMode(dark: Boolean, deviceIsDark: Boolean) = update { it.copy(dark = modeToRemember(dark, deviceIsDark)) }

    fun signIn(register: Boolean, server: String, email: String, password: String) = syncing {
        val session = client.signIn(register, server, email, password)
        store.update { it.copy(session = session) }
        exchange(session)
    }

    fun syncNow() = syncing {
        val session = store.progress.first().session?.takeIf { it.expiresAt > now() } ?: throw SyncException("Your sign-in has expired. Sign in again.")
        exchange(session)
    }

    fun signOut() {
        update { it.copy(session = null) }
        _sync.value = SyncState(message = "Signed out. Your progress stays on this phone.")
    }

    private suspend fun exchange(session: Session): String {
        val merged = client.sync(session, store.progress.first().marks.values)
        store.update { it.merge(merged) }
        return "${merged.size} chapters in sync."
    }

    private fun syncing(work: suspend () -> String) {
        if (_sync.value.busy) return
        _sync.value = SyncState(busy = true)
        viewModelScope.launch {
            val message = try { work() } catch (e: SyncException) { e.message.orEmpty() } catch (e: kotlinx.serialization.SerializationException) { "That address did not answer like a Bookshelf server." }
            _sync.value = SyncState(message = message)
        }
    }

    private fun update(change: (Progress) -> Progress) { viewModelScope.launch { store.update(change) } }
    private fun now() = System.currentTimeMillis()
}
