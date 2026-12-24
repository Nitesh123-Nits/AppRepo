package io.github.nitesh123nits.bookshelf.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import io.github.nitesh123nits.bookshelf.data.BookSummary
import io.github.nitesh123nits.bookshelf.data.Library
import io.github.nitesh123nits.bookshelf.data.Progress

@Composable
fun ShelfScreen(library: Library, progress: Progress, onBook: (String) -> Unit, onChapter: (String, String) -> Unit) {
    fun done(b: BookSummary) = b.chapters.count { progress.mark(b.id, it.id)?.completed == true }
    fun total(b: BookSummary) = b.chapters.count { it.hasNotes }
    val lastBook = library.books.find { it.id == progress.last?.bookId }
    val lastChapter = lastBook?.chapters?.find { it.id == progress.last?.chapterId }

    LazyVerticalGrid(
        columns = GridCells.Adaptive(290.dp),
        contentPadding = PaddingValues(20.dp),
        horizontalArrangement = Arrangement.spacedBy(24.dp),
        verticalArrangement = Arrangement.spacedBy(20.dp),
    ) {
        item(span = { GridItemSpan(maxLineSpan) }) {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("Twenty books, one chapter at a time", style = MaterialTheme.typography.headlineLarge)
                Text("${library.books.sumOf(::done)} of ${library.books.sumOf(::total)} chapters completed", color = MaterialTheme.colorScheme.onSurfaceVariant)
                if (lastBook != null && lastChapter != null)
                    Button(onClick = { onChapter(lastBook.id, lastChapter.id) }, shape = RoundedCornerShape(6.dp)) {
                        Text("Continue: ${lastBook.title}, ${lastChapter.title}", maxLines = 2, overflow = TextOverflow.Ellipsis)
                    }
            }
        }
        items(library.books, key = { it.id }) { b ->
            Row(
                Modifier.fillMaxWidth().clip(RoundedCornerShape(6.dp)).clickable { onBook(b.id) },
                horizontalArrangement = Arrangement.spacedBy(16.dp), verticalAlignment = Alignment.CenterVertically,
            ) {
                Cover(b.title, b.authors, b.color, 84.dp)
                Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    Text(b.title, style = MaterialTheme.typography.titleMedium)
                    Text(b.authors, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Text(
                        if (done(b) > 0) "${done(b)} of ${total(b)} completed" else "${b.chapters.size} ${if (b.id == "taocp-1") "sections" else "chapters"}",
                        style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
        }
    }
}

/** A plain typographic cover in the book's own colour; publishers' cover art is not reproduced. */
@Composable
fun Cover(title: String, authors: String, color: String, width: Dp) {
    val scale = width.value / 84f
    Row(Modifier.size(width, width * 1.42f).clip(RoundedCornerShape(3.dp)).background(bookColor(color)).clearAndSetSemantics { }) {
        Box(Modifier.width(5.dp * scale).fillMaxHeight().background(Color.Black.copy(alpha = .32f)))
        Column(Modifier.padding(8.dp * scale).fillMaxSize(), verticalArrangement = Arrangement.SpaceBetween) {
            Text(title, color = Color.White, fontFamily = FontFamily.Serif, fontWeight = FontWeight.SemiBold,
                fontSize = 11.5.sp * scale, lineHeight = 13.sp * scale, maxLines = 6, overflow = TextOverflow.Ellipsis)
            Text(authors.substringBefore(','), color = Color.White.copy(alpha = .9f), fontSize = 8.5.sp * scale, lineHeight = 10.sp * scale, maxLines = 2)
        }
    }
}
