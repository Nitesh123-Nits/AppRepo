package io.github.nitesh123nits.bookshelf.data

data class Hit(val bookId: String, val bookTitle: String, val color: String, val chapter: Chapter, val score: Int, val snippet: String)

/** Same rules as the web app: every word must occur; titles outrank concept names, which outrank the text. */
class SearchIndex(books: List<Book>) {
    private class Doc(val book: Book, val chapter: Chapter) {
        val pieces = (chapter.summary + chapter.depth + chapter.concepts.map { "${it.name}: ${it.text}" } + chapter.principles + chapter.examples +
            chapter.realWorld + chapter.takeaways + chapter.questions.map { "${it.q} ${it.a}" } + chapter.revision + chapter.code.map { it.title })
            .map { it.replace("`", "").replace("**", "") }
        val title = "${chapter.title} ${book.title}".lowercase()
        val names = chapter.concepts.joinToString(" ") { it.name }.lowercase()
        val body = pieces.joinToString("\n").lowercase()
    }

    private val docs = books.flatMap { b -> b.chapters.filter { it.unavailable.isEmpty() }.map { Doc(b, it) } }

    fun search(query: String, limit: Int = 60): List<Hit> {
        val words = terms(query)
        if (words.isEmpty()) return emptyList()
        val phrase = words.joinToString(" ")
        return docs.filter { d -> words.all { it in d.title || it in d.body } }.map { d ->
            var score = words.sumOf { w ->
                (if (w in d.title) 10 else 0) + (if (w in d.names) 5 else 0) + minOf(d.body.split(w).size - 1, 5)
            }
            if (phrase in d.title) score += 20
            if (phrase in d.names) score += 10
            val best = d.pieces.maxBy { p -> p.lowercase().let { l -> words.count { it in l } + if (phrase in l) 1 else 0 } }
            Hit(d.book.id, d.book.title, d.book.color, d.chapter, score, best)
        }.sortedByDescending { it.score }.take(limit)
    }

    companion object {
        private val separators = Regex("[^\\p{L}\\p{N}+#]+")
        fun terms(query: String) = query.lowercase().split(separators).filter { it.isNotEmpty() }
    }
}
