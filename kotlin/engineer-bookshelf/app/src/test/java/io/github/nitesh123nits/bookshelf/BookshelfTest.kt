package io.github.nitesh123nits.bookshelf

import androidx.compose.ui.graphics.vector.PathParser
import io.github.nitesh123nits.bookshelf.data.*
import io.github.nitesh123nits.bookshelf.ui.surnames
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

class BookshelfTest {
    private val content = File(System.getProperty("content")!!)
    private val library = json.decodeFromString<Library>(content.resolve("library.json").readText())
    private val books = library.books.map { json.decodeFromString<Book>(content.resolve("books/${it.id}.json").readText()) }

    @Test fun `the packaged notes match the models`() {
        assertEquals(20, books.size)
        assertEquals(library.books.map { b -> b.chapters.map { it.id } }, books.map { b -> b.chapters.map { it.id } })
    }

    @Test fun `every chapter with notes has its longer explanation`() {
        assertEquals(emptyList<String>(), books.flatMap { b -> b.chapters.filter { it.unavailable.isEmpty() && it.depth.size < 2 }.map { "${b.id} ${it.no}" } })
    }

    @Test fun `every cover drawing can be parsed`() = library.books.forEach { assertTrue(it.id, PathParser().parsePathString(it.motif).toNodes().size > 3) }

    @Test fun `covers name one or two authors`() {
        assertEquals("Hunt and Thomas", surnames("Andrew Hunt, David Thomas"))
        assertEquals("Brooks", surnames("Frederick P. Brooks, Jr."))
        assertEquals("Cormen and others", surnames("Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest, Clifford Stein"))
    }

    @Test fun `search ranks a chapter about the subject first`() {
        val index = SearchIndex(books)
        assertEquals("Transactional Sagas", index.search("transactional sagas").first().chapter.title)
        assertTrue(index.search("zzzz idempotency").isEmpty())
        assertTrue(index.search(" ()*[ ").isEmpty())
    }

    @Test fun `a mode is remembered only while it differs from the phone`() {
        assertEquals(true, modeToRemember(dark = true, deviceIsDark = false))
        assertEquals(false, modeToRemember(dark = false, deviceIsDark = true))
        assertNull(modeToRemember(dark = true, deviceIsDark = true))
    }

    @Test fun `the newest change wins`() {
        val local = Progress().change("ddia", "5", 2000) { it.copy(completed = true) }
        assertTrue(local.merge(listOf(Mark("ddia", "5", updatedAt = 1000))).mark("ddia", "5")!!.completed)
        assertFalse(local.merge(listOf(Mark("ddia", "5", updatedAt = 3000))).mark("ddia", "5")!!.completed)
    }

    @Test fun `a change is always newer than the one before, even if the clock went back`() {
        val twice = Progress().change("ddia", "5", 2000) { it }.change("ddia", "5", 500) { it }
        assertEquals(2001, twice.mark("ddia", "5")!!.updatedAt)
    }

    @Test fun `passwords are only sent over https`() {
        assertThrows(SyncException::class.java) { SyncClient.serverAddress("http://example.com") }
        assertThrows(SyncException::class.java) { SyncClient.serverAddress("example") }
        assertEquals("https://example.com/shelf", SyncClient.serverAddress(" https://example.com/shelf/ "))
        assertEquals("http://10.0.2.2:8080", SyncClient.serverAddress("http://10.0.2.2:8080"))
    }
}
