package io.github.nitesh123nits.bookshelf.data

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

val json = Json { ignoreUnknownKeys = true; encodeDefaults = true }

@Serializable data class Library(val version: String, val books: List<BookSummary>)

@Serializable
data class BookSummary(
    val id: String, val position: Int, val title: String, val subtitle: String, val authors: String,
    val edition: String, val about: String, val color: String, val theme: String, val motif: String, val source: String, val chapters: List<ChapterRef>,
)

@Serializable
data class ChapterRef(val id: String, val no: String, val title: String, val part: String, val minutes: Int, val hasNotes: Boolean) {
    /** Unnumbered sections such as "Intermezzo" show no number. */
    val number: String get() = if (no.firstOrNull()?.isDigit() == true) no else ""
}

@Serializable data class Book(val id: String, val position: Int, val title: String, val color: String, val chapters: List<Chapter>)

@Serializable
data class Chapter(
    val id: String, val no: String, val title: String, val part: String, val minutes: Int, val unavailable: String,
    val summary: List<String>, val depth: List<String> = emptyList(), val concepts: List<Concept>, val principles: List<String>, val examples: List<String>,
    val realWorld: List<String>, val code: List<CodeSample>, val diagrams: List<Diagram>, val takeaways: List<String>,
    val questions: List<Question>, val revision: List<String>,
)

@Serializable data class Concept(val name: String, val text: String)
@Serializable data class Question(val q: String, val a: String)
@Serializable data class CodeSample(val lang: String, val title: String, val text: String)
@Serializable data class Diagram(val title: String, val rows: List<List<LaneNode>>)
@Serializable data class LaneNode(val label: String, val text: String)

/** One record per chapter; updatedAt (epoch ms) decides which device wins when progress is synced. */
@Serializable
data class Mark(val bookId: String, val chapterId: String, val completed: Boolean = false, val bookmarked: Boolean = false, val updatedAt: Long = 0)

@Serializable data class Session(val server: String, val token: String, val email: String, val expiresAt: Long)
@Serializable data class LastRead(val bookId: String, val chapterId: String)

@Serializable
data class Progress(
    val marks: Map<String, Mark> = emptyMap(), val last: LastRead? = null, val textScale: Float = 1f, val session: Session? = null,
    val dark: Boolean? = null, // null follows the phone
) {
    fun mark(bookId: String, chapterId: String) = marks[key(bookId, chapterId)]

    fun change(bookId: String, chapterId: String, now: Long, edit: (Mark) -> Mark): Progress {
        val old = mark(bookId, chapterId) ?: Mark(bookId, chapterId)
        return copy(marks = marks + (key(bookId, chapterId) to edit(old).copy(updatedAt = maxOf(now, old.updatedAt + 1))))
    }

    /** Last writer wins, per chapter. */
    fun merge(remote: List<Mark>) = copy(marks = marks + remote
        .filter { it.updatedAt > (mark(it.bookId, it.chapterId)?.updatedAt ?: -1) }
        .associateBy { key(it.bookId, it.chapterId) })

    companion object { fun key(bookId: String, chapterId: String) = "$bookId/$chapterId" }
}

/** Nothing to remember when the choice matches the phone, so that the app follows the phone again. */
fun modeToRemember(dark: Boolean, deviceIsDark: Boolean): Boolean? = dark.takeIf { it != deviceIsDark }
