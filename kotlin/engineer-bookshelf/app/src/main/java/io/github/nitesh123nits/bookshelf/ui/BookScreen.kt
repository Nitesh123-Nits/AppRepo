package io.github.nitesh123nits.bookshelf.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.unit.dp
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
            Row(Modifier.fillMaxWidth().background(bookColor(book.color)).padding(20.dp), horizontalArrangement = Arrangement.spacedBy(18.dp)) {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(book.title, style = MaterialTheme.typography.headlineMedium, color = Color.White)
                    Text(book.subtitle, color = Color.White)
                    Text("${book.authors}. ${book.edition}.", style = MaterialTheme.typography.bodyMedium, color = Color.White)
                    if (next != null) Button(
                        onClick = { onChapter(next.id) }, shape = RoundedCornerShape(6.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = Color.White, contentColor = Color(0xFF14171C)),
                    ) { Text("${if (done > 0) "Continue" else "Start"}: ${next.title}") }
                }
            }
        }
        item {
            Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(book.about, style = MaterialTheme.typography.bodyLarge)
                LinearProgressIndicator(progress = { if (total == 0) 0f else done / total.toFloat() }, modifier = Modifier.fillMaxWidth())
                Text("$done of $total completed", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        itemsIndexed(book.chapters, key = { _, c -> c.id }) { i, c ->
            if (c.part.isNotEmpty() && c.part != book.chapters.getOrNull(i - 1)?.part)
                Text(c.part, style = MaterialTheme.typography.titleLarge, modifier = Modifier.padding(start = 20.dp, end = 20.dp, top = 22.dp, bottom = 6.dp))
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
    Column(Modifier.clickable(onClick = onClick).padding(horizontal = 20.dp)) {
        Row(Modifier.padding(vertical = 14.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Text(c.number, Modifier.width(30.dp), color = MaterialTheme.colorScheme.onSurfaceVariant)
            Text(c.title, Modifier.weight(1f))
            Text(state, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        HorizontalDivider()
    }
}

@Composable
fun SavedScreen(library: Library, progress: Progress, onChapter: (String, String) -> Unit) {
    val groups = library.books.map { b -> b to b.chapters.filter { progress.mark(b.id, it.id)?.bookmarked == true } }.filter { it.second.isNotEmpty() }
    LazyColumn(contentPadding = PaddingValues(vertical = 20.dp)) {
        item { Text("Saved chapters", style = MaterialTheme.typography.headlineLarge, modifier = Modifier.padding(horizontal = 20.dp)) }
        if (groups.isEmpty()) item { Text("Nothing saved yet. Open a chapter and press Save to keep it here.", Modifier.padding(20.dp)) }
        groups.forEach { (b, chapters) ->
            item(key = b.id) { Text(b.title, style = MaterialTheme.typography.titleLarge, modifier = Modifier.padding(start = 20.dp, end = 20.dp, top = 24.dp, bottom = 4.dp)) }
            itemsIndexed(chapters, key = { _, c -> "${b.id}/${c.id}" }) { _, c -> ChapterRow(c, progress.mark(b.id, c.id)) { onChapter(b.id, c.id) } }
        }
    }
}
