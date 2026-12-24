package io.github.nitesh123nits.bookshelf.ui

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material3.Button
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import io.github.nitesh123nits.bookshelf.data.BookSummary
import io.github.nitesh123nits.bookshelf.data.ChapterRef
import io.github.nitesh123nits.bookshelf.data.Library
import io.github.nitesh123nits.bookshelf.data.Mark
import io.github.nitesh123nits.bookshelf.data.Progress

@Composable
fun BookScreen(book: BookSummary, progress: Progress, onChapter: (String) -> Unit) {
    val links = LocalUriHandler.current
    val total = book.chapters.count { it.hasNotes }
    val done = book.chapters.count { progress.mark(book.id, it.id)?.completed == true }
    val next = book.chapters.find { it.hasNotes && progress.mark(book.id, it.id)?.completed != true }

    LazyColumn(contentPadding = PaddingValues(bottom = 32.dp)) {
        item {
            Column(Modifier.fillMaxWidth().cloth(bookColor(book.color)).padding(start = 22.dp, end = 22.dp, top = 14.dp, bottom = 32.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(20.dp)) {
                    Cover(book, 116.dp)
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(book.title, style = MaterialTheme.typography.headlineMedium, color = Ivory, modifier = Modifier.semantics { heading() })
                        Text(book.subtitle, style = MaterialTheme.typography.titleLarge.copy(fontSize = 17.sp, lineHeight = 22.sp, fontWeight = FontWeight.Normal), color = Ivory.copy(alpha = .92f))
                    }
                }
                Text("${book.authors}. ${book.edition}.", style = MaterialTheme.typography.bodyMedium, color = Ivory.copy(alpha = .82f), modifier = Modifier.padding(top = 22.dp))
                if (next != null) Button(
                    onClick = { onChapter(next.id) }, shape = Corner, colors = foilButton(), modifier = Modifier.padding(top = 16.dp),
                    contentPadding = PaddingValues(horizontal = 22.dp, vertical = 12.dp),
                ) { Text("${if (done > 0) "Continue" else "Start"}: ${next.title}") }
            }
        }
        item {
            Column(Modifier.padding(start = 22.dp, end = 22.dp, top = 30.dp, bottom = 14.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
                Text(book.about, style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Normal, fontSize = 20.sp, lineHeight = 28.sp))
                Bar(done, total, Modifier.fillMaxWidth())
                Text("$done of $total completed", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        itemsIndexed(book.chapters, key = { _, c -> c.id }) { i, c ->
            if (c.part.isNotEmpty() && c.part != book.chapters.getOrNull(i - 1)?.part)
                Text(c.part, style = MaterialTheme.typography.titleLarge, color = MaterialTheme.colorScheme.secondary, modifier = Modifier.padding(start = 22.dp, end = 22.dp, top = 28.dp, bottom = 4.dp))
            ChapterRow(c, progress.mark(book.id, c.id)) { onChapter(c.id) }
        }
        item { TextButton(onClick = { runCatching { links.openUri(book.source) } }, modifier = Modifier.padding(8.dp)) { Text("Where this contents list was checked") } }
    }
}

@Composable
fun ChapterRow(c: ChapterRef, mark: Mark?, onClick: () -> Unit) {
    val state = when {
        !c.hasNotes -> "No notes"
        mark?.completed == true -> "Completed"
        else -> "${c.minutes} min"
    } + if (mark?.bookmarked == true) ", saved" else ""
    Column(Modifier.clickable(onClick = onClick).padding(horizontal = 22.dp)) {
        Row(Modifier.padding(vertical = 16.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Text(c.number, Modifier.width(32.dp).alignByBaseline(), style = MaterialTheme.typography.titleLarge.copy(fontSize = 17.sp), color = MaterialTheme.colorScheme.secondary)
            Text(c.title, Modifier.weight(1f).alignByBaseline(), style = MaterialTheme.typography.titleMedium)
            Text(state, Modifier.alignByBaseline(), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
    }
}

@Composable
fun SavedScreen(library: Library, progress: Progress, onChapter: (String, String) -> Unit) {
    val groups = library.books.map { b -> b to b.chapters.filter { progress.mark(b.id, it.id)?.bookmarked == true } }.filter { it.second.isNotEmpty() }
    LazyColumn(contentPadding = PaddingValues(top = 26.dp, bottom = 32.dp)) {
        item { Text("Saved chapters", style = MaterialTheme.typography.headlineLarge, modifier = Modifier.padding(horizontal = 22.dp)) }
        if (groups.isEmpty()) item { Text("Nothing saved yet. Open a chapter and press Save to keep it here.", Modifier.padding(22.dp)) }
        groups.forEach { (b, chapters) ->
            item(key = b.id) { Text(b.title, style = MaterialTheme.typography.titleLarge, modifier = Modifier.padding(start = 22.dp, end = 22.dp, top = 24.dp, bottom = 4.dp)) }
            itemsIndexed(chapters, key = { _, c -> "${b.id}/${c.id}" }) { _, c -> ChapterRow(c, progress.mark(b.id, c.id)) { onChapter(b.id, c.id) } }
        }
    }
}
