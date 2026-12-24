package io.github.nitesh123nits.bookshelf.data

import android.content.res.AssetManager
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext

/** Reads the notes packaged as assets; each book is parsed once and kept. */
class ContentRepository(private val assets: AssetManager) {
    private val books = mutableMapOf<String, Book>()
    private val lock = Mutex()

    suspend fun library(): Library = withContext(Dispatchers.IO) { json.decodeFromString(read("library.json")) }

    suspend fun book(id: String): Book = lock.withLock {
        books[id] ?: withContext(Dispatchers.IO) { json.decodeFromString<Book>(read("books/$id.json")) }.also { books[id] = it }
    }

    private fun read(path: String) = assets.open(path).bufferedReader().use { it.readText() }
}
