package io.github.nitesh123nits.bookshelf.ui

import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import io.github.nitesh123nits.bookshelf.data.*

private val LocalScale = compositionLocalOf { 1f }

@Composable
fun ChapterScreen(
    book: Book, chapter: Chapter, mark: Mark?, textScale: Float,
    onCompleted: () -> Unit, onSave: () -> Unit, onText: (Float) -> Unit, onChapter: (String) -> Unit,
) {
    val at = book.chapters.indexOf(chapter)
    val previous = book.chapters.getOrNull(at - 1)
    val next = book.chapters.getOrNull(at + 1)
    CompositionLocalProvider(LocalScale provides textScale) {
        LazyColumn(contentPadding = PaddingValues(bottom = 32.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            item {
                Column(Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surfaceContainer)) {
                    Box(Modifier.fillMaxWidth().height(7.dp).background(bookColor(book.color)))
                    Column(Modifier.widthIn(max = 720.dp).padding(20.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        Text(if (chapter.no.first().isDigit()) "${chapter.no}  ${chapter.title}" else chapter.title,
                            style = MaterialTheme.typography.headlineLarge, modifier = Modifier.semantics { heading() })
                        if (chapter.unavailable.isEmpty()) Tools(mark, onCompleted, onSave, onText)
                    }
                }
            }
            if (chapter.unavailable.isNotEmpty()) block { Heading("No notes for this section"); Prose(chapter.unavailable) }
            else notes(chapter, bookColor(book.color))
            block {
                if (chapter.unavailable.isEmpty()) CompleteButton(mark, onCompleted)
                HorizontalDivider(Modifier.padding(vertical = 16.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Box(Modifier.weight(1f)) { previous?.let { PagerLink("Previous chapter", it.title) { onChapter(it.id) } } }
                    Box(Modifier.weight(1f)) { next?.let { PagerLink("Next chapter", it.title) { onChapter(it.id) } } }
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun Tools(mark: Mark?, onCompleted: () -> Unit, onSave: () -> Unit, onText: (Float) -> Unit) = FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
    CompleteButton(mark, onCompleted)
    OutlinedButton(onClick = onSave, shape = RoundedCornerShape(6.dp)) { Text(if (mark?.bookmarked == true) "Saved" else "Save") }
    TextButton(onClick = { onText(-0.1f) }, Modifier.semantics { contentDescription = "Smaller text" }) { Text("A−") }
    TextButton(onClick = { onText(0.1f) }, Modifier.semantics { contentDescription = "Larger text" }) { Text("A+") }
}

@Composable
private fun CompleteButton(mark: Mark?, onClick: () -> Unit) =
    if (mark?.completed == true) FilledTonalButton(onClick, shape = RoundedCornerShape(6.dp)) { Text("Completed") }
    else Button(onClick, shape = RoundedCornerShape(6.dp)) { Text("Mark as completed") }

@Composable
private fun PagerLink(label: String, title: String, onClick: () -> Unit) = Column(Modifier.fillMaxWidth().clickable(onClick = onClick).padding(vertical = 10.dp)) {
    Text(label, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    Text(title, style = MaterialTheme.typography.titleMedium)
}

private fun LazyListScope.block(content: @Composable ColumnScope.() -> Unit) = item {
    Column(Modifier.widthIn(max = 720.dp).fillMaxWidth().padding(start = 20.dp, end = 20.dp, top = 28.dp), content = content)
}

private fun LazyListScope.notes(c: Chapter, color: Color) {
    block { Heading("Summary"); c.summary.forEach { Prose(it) } }
    block {
        Heading("Major concepts")
        c.concepts.forEachIndexed { i, x ->
            if (i > 0) HorizontalDivider(Modifier.padding(vertical = 10.dp))
            Text(styled(x.name), fontWeight = FontWeight.Bold, fontSize = 17.sp * LocalScale.current)
            Prose(x.text)
        }
    }
    c.diagrams.forEach { d -> block { Flow(d, color) } }
    block { Heading("Principles"); Bullets(c.principles) }
    block { Heading(if (c.examples.size > 1) "Practical examples" else "Practical example"); c.examples.forEach { Prose(it) } }
    if (c.code.isNotEmpty()) block { Heading("Code"); c.code.forEach { Code(it) } }
    block { Heading("In real systems"); Bullets(c.realWorld) }
    block {
        Heading("Key takeaways")
        Column(Modifier.fillMaxWidth().background(color, RoundedCornerShape(4.dp)).padding(16.dp)) { Bullets(c.takeaways, Color.White) }
    }
    block { Heading("Interview questions"); c.questions.forEach { Answer(it) } }
    block { Heading("Revision notes"); Bullets(c.revision) }
}

@Composable
private fun Heading(text: String) = Text(text, style = MaterialTheme.typography.headlineSmall, modifier = Modifier.padding(bottom = 10.dp).semantics { heading() })

@Composable
private fun Prose(text: String, color: Color = Color.Unspecified) = Text(
    styled(text), color = color, fontFamily = FontFamily.Serif, fontSize = 17.sp * LocalScale.current, lineHeight = 27.sp * LocalScale.current,
    modifier = Modifier.padding(bottom = 8.dp),
)

@Composable
private fun Bullets(items: List<String>, color: Color = Color.Unspecified) = items.forEach {
    Row { Text("•", color = color, fontSize = 17.sp * LocalScale.current, modifier = Modifier.width(18.dp).padding(top = 1.dp)); Prose(it, color) }
}

@Composable
private fun Answer(x: Question) {
    var open by rememberSaveable(x.q) { mutableStateOf(false) }
    Column(Modifier.fillMaxWidth().clickable(onClickLabel = if (open) "Hide answer" else "Show answer") { open = !open }.padding(vertical = 12.dp).animateContentSize()) {
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Text(styled(x.q), fontWeight = FontWeight.SemiBold, fontSize = 16.sp * LocalScale.current, modifier = Modifier.weight(1f))
            Text(if (open) "−" else "+", fontSize = 20.sp)
        }
        if (open) { Spacer(Modifier.height(8.dp)); Prose(x.a) }
    }
    HorizontalDivider()
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun Flow(d: Diagram, color: Color) = Column(
    Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surfaceContainer, RoundedCornerShape(4.dp)).padding(16.dp),
    verticalArrangement = Arrangement.spacedBy(12.dp),
) {
    Text(d.title, style = MaterialTheme.typography.titleMedium)
    d.rows.forEachIndexed { i, row ->
        if (i > 0) HorizontalDivider()
        FlowRow(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            row.forEachIndexed { j, node ->
                Row(verticalAlignment = Alignment.CenterVertically) {
                    if (j > 0) Column(Modifier.widthIn(max = 120.dp).padding(horizontal = 7.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                        if (node.label.isNotEmpty()) Text(node.label, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text("→", color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.semantics { contentDescription = "then" })
                    }
                    Text(node.text, fontSize = 15.sp, lineHeight = 20.sp, modifier = Modifier.weight(1f, fill = false)
                        .background(MaterialTheme.colorScheme.surface, RoundedCornerShape(4.dp))
                        .border(1.5.dp, color, RoundedCornerShape(4.dp)).padding(horizontal = 11.dp, vertical = 8.dp))
                }
            }
        }
    }
}

@Composable
private fun Code(s: CodeSample) = Column(Modifier.padding(bottom = 18.dp)) {
    Text(s.title, style = MaterialTheme.typography.titleMedium, modifier = Modifier.padding(bottom = 6.dp))
    SelectionContainer {
        Text(s.text, fontFamily = FontFamily.Monospace, fontSize = 13.sp * LocalScale.current, lineHeight = 19.sp * LocalScale.current, softWrap = false,
            modifier = Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surfaceContainer, RoundedCornerShape(4.dp)).horizontalScroll(rememberScrollState()).padding(14.dp))
    }
}

private val marks = Regex("`([^`]+)`|\\*\\*([^*]+)\\*\\*")

/** `code` and **bold** inside a sentence. */
private fun styled(text: String): AnnotatedString = buildAnnotatedString {
    var at = 0
    for (m in marks.findAll(text)) {
        append(text.substring(at, m.range.first))
        if (m.groupValues[1].isNotEmpty()) withStyle(SpanStyle(fontFamily = FontFamily.Monospace)) { append(m.groupValues[1]) }
        else withStyle(SpanStyle(fontWeight = FontWeight.Bold)) { append(m.groupValues[2]) }
        at = m.range.last + 1
    }
    append(text.substring(at))
}
