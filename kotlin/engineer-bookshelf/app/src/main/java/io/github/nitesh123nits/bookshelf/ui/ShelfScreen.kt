package io.github.nitesh123nits.bookshelf.ui

import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.material3.Button
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.layout.layout
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.zIndex
import io.github.nitesh123nits.bookshelf.data.BookSummary
import io.github.nitesh123nits.bookshelf.data.Library
import io.github.nitesh123nits.bookshelf.data.Progress

private val front = listOf("mythical-man-month", "ddia", "clrs")
private val gutter = 22.dp

@Composable
fun ShelfScreen(library: Library, progress: Progress, dark: Boolean, onMode: () -> Unit, onBook: (String) -> Unit, onChapter: (String, String) -> Unit) {
    fun done(b: BookSummary) = b.chapters.count { progress.mark(b.id, it.id)?.completed == true }
    fun total(b: BookSummary) = b.chapters.count { it.hasNotes }
    var theme by rememberSaveable { mutableStateOf("") }
    val themes = remember(library) { listOf("") + library.books.map { it.theme }.distinct() }

    LazyVerticalGrid(
        columns = GridCells.Adaptive(140.dp),
        contentPadding = PaddingValues(start = gutter, end = gutter, bottom = 40.dp),
        horizontalArrangement = Arrangement.spacedBy(gutter),
        verticalArrangement = Arrangement.spacedBy(34.dp),
    ) {
        item(key = "hero", span = { GridItemSpan(maxLineSpan) }) { Hero(library, progress, dark, onMode, library.books.sumOf(::done), library.books.sumOf(::total), onBook, onChapter) }
        item(key = "filter", span = { GridItemSpan(maxLineSpan) }) {
            Column {
                Text("The collection", style = MaterialTheme.typography.headlineLarge, modifier = Modifier.semantics { heading() })
                Filter(themes, theme) { theme = it }
            }
        }
        items(library.books.filter { theme.isEmpty() || it.theme == theme }, key = { it.id }) { b ->
            Column(Modifier.clickable(remember { MutableInteractionSource() }, indication = null) { onBook(b.id) }) {
                BoxWithConstraints { Cover(b, maxWidth) }
                Text(b.title, style = MaterialTheme.typography.titleLarge.copy(fontSize = 18.sp, lineHeight = 21.5.sp), modifier = Modifier.padding(top = 14.dp))
                Text(surnames(b.authors), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(top = 3.dp))
                if (done(b) > 0) Bar(done(b), total(b), Modifier.padding(top = 10.dp).fillMaxWidth())
                else Text("${b.chapters.size} ${if (b.id == "taocp-1") "sections" else "chapters"}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}

@Composable
private fun Hero(library: Library, progress: Progress, dark: Boolean, onMode: () -> Unit, read: Int, total: Int, onBook: (String) -> Unit, onChapter: (String, String) -> Unit) {
    val lastBook = library.books.find { it.id == progress.last?.bookId }
    val lastChapter = lastBook?.chapters?.find { it.id == progress.last?.chapterId }
    Column(
        // runs over the grid's side padding to both edges of the screen
        Modifier.layout { measurable, limits ->
            val side = gutter.roundToPx()
            val wide = measurable.measure(limits.copy(minWidth = limits.maxWidth + 2 * side, maxWidth = limits.maxWidth + 2 * side))
            layout(limits.maxWidth, wide.height) { wide.place(-side, 0) }
        }.cloth(Green).padding(start = gutter, end = gutter, top = 30.dp, bottom = 36.dp),
    ) {
        Row {
            Text("The engineer’s bookshelf", style = MaterialTheme.typography.displayMedium, color = Ivory, modifier = Modifier.weight(1f).semantics { heading() })
            // the icon, and not its larger touch area, lines up with the margin
            ModeButton(dark, onMode, Modifier.offset(x = 12.dp))
        }
        Text("Twenty essential software books, explained chapter by chapter in original study notes.",
            style = MaterialTheme.typography.bodyLarge, color = Ivory.copy(alpha = .84f), modifier = Modifier.widthIn(max = 420.dp).padding(top = 14.dp, bottom = 22.dp))
        Button(
            onClick = { if (lastBook != null && lastChapter != null) onChapter(lastBook.id, lastChapter.id) else onChapter("pragmatic-programmer", "1") },
            shape = Corner, colors = foilButton(), contentPadding = PaddingValues(horizontal = 20.dp, vertical = 12.dp),
        ) {
            if (lastChapter == null) Text("Start reading")
            else Column {
                Text("Continue reading", style = MaterialTheme.typography.bodySmall)
                Text(lastChapter.title, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
        }
        if (read > 0) Text("$read of $total chapters completed", style = MaterialTheme.typography.bodySmall, color = Ivory.copy(alpha = .84f), modifier = Modifier.padding(top = 14.dp))
        BoxWithConstraints(Modifier.fillMaxWidth().padding(top = 34.dp), contentAlignment = Alignment.BottomCenter) {
            val middle = minOf(maxWidth * .42f, 190.dp)
            val side = middle * .84f
            val books = front.mapNotNull { id -> library.books.find { it.id == id } }
            books.forEachIndexed { i, b ->
                Cover(b, if (i == 1) middle else side, Modifier.zIndex(if (i == 1) 1f else 0f).offset(x = (middle * .8f) * (i - 1)).clickable(onClickLabel = "Open ${b.title}") { onBook(b.id) })
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun Filter(themes: List<String>, chosen: String, onChoose: (String) -> Unit) {
    val brass = MaterialTheme.colorScheme.secondary
    FlowRow(horizontalArrangement = Arrangement.spacedBy(20.dp), modifier = Modifier.padding(top = 4.dp)) {
        themes.forEach { t ->
            val on = t == chosen
            Text(
                t.ifEmpty { "All twenty" }, style = MaterialTheme.typography.labelLarge,
                color = if (on) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.clickable { onChoose(t) }.drawBehind {
                    if (on) drawRect(brass, Offset(0f, size.height - 2.dp.toPx()), Size(size.width, 2.dp.toPx()))
                }.padding(vertical = 13.dp).semantics { contentDescription = "Show ${t.ifEmpty { "all twenty books" }}" + if (on) ", selected" else "" },
            )
        }
    }
}

@Composable
fun Bar(done: Int, total: Int, modifier: Modifier = Modifier) = LinearProgressIndicator(
    progress = { if (total == 0) 0f else done / total.toFloat() }, modifier = modifier.height(3.dp),
    color = MaterialTheme.colorScheme.secondary, trackColor = MaterialTheme.colorScheme.outlineVariant, gapSize = 0.dp, drawStopIndicator = { },
)
