package io.github.nitesh123nits.bookshelf

import io.github.nitesh123nits.bookshelf.data.*
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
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

    @Test fun `search ranks a chapter about the subject first`() {
        val index = SearchIndex(books)
        assertEquals("Transactional Sagas", index.search("transactional sagas").first().chapter.title)
        assertTrue(index.search("zzzz idempotency").isEmpty())
        assertTrue(index.search(" ()*[ ").isEmpty())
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
