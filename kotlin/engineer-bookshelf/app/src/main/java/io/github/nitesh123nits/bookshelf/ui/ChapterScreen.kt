package io.github.nitesh123nits.bookshelf.ui

import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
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
                Column(Modifier.fillMaxWidth().cloth(bookColor(book.color)), horizontalAlignment = Alignment.CenterHorizontally) {
                    Column(Modifier.widthIn(max = 720.dp).fillMaxWidth().padding(start = 22.dp, end = 22.dp, top = 14.dp, bottom = 30.dp)) {
                        if (chapter.no.first().isDigit()) Text("${if ('.' in chapter.no) "Section" else "Chapter"} ${chapter.no}", style = MaterialTheme.typography.titleLarge, color = Foil)
                        Text(chapter.title, style = MaterialTheme.typography.displaySmall, color = Ivory, modifier = Modifier.padding(top = 6.dp).semantics { heading() })
                        if (chapter.unavailable.isEmpty()) {
                            Text("${chapter.minutes} min read", style = MaterialTheme.typography.bodyMedium, color = Ivory.copy(alpha = .8f), modifier = Modifier.padding(top = 10.dp, bottom = 18.dp))
                            Tools(mark, onCompleted, onSave, onText)
                        }
                    }
                }
            }
            if (chapter.unavailable.isNotEmpty()) block { Heading("No notes for this section"); Prose(chapter.unavailable) }
            else notes(chapter, bookColor(book.color))
            block {
                if (chapter.unavailable.isEmpty()) CompleteButton(mark, onCompleted)
                Rule(Modifier.padding(top = 32.dp, bottom = 16.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Box(Modifier.weight(1f)) { previous?.let { PagerLink("Previous", it.title, TextAlign.Start) { onChapter(it.id) } } }
                    Box(Modifier.weight(1f)) { next?.let { PagerLink("Next", it.title, TextAlign.End) { onChapter(it.id) } } }
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun Tools(mark: Mark?, onCompleted: () -> Unit, onSave: () -> Unit, onText: (Float) -> Unit) = FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
    val quiet = ButtonDefaults.outlinedButtonColors(contentColor = Ivory)
    val chosen = ButtonDefaults.outlinedButtonColors(contentColor = Foil)
    val edge = BorderStroke(1.dp, Ivory.copy(alpha = .34f))
    val room = PaddingValues(horizontal = 18.dp)
    if (mark?.completed == true) OutlinedButton(onCompleted, shape = Corner, colors = chosen, border = BorderStroke(1.dp, Foil), contentPadding = room) { Text("Completed") }
    else Button(onCompleted, shape = Corner, colors = foilButton(), contentPadding = room) { Text("Mark as completed") }
    if (mark?.bookmarked == true) OutlinedButton(onSave, shape = Corner, colors = chosen, border = BorderStroke(1.dp, Foil), contentPadding = room) { Text("Saved") }
    else OutlinedButton(onSave, shape = Corner, colors = quiet, border = edge, contentPadding = room) { Text("Save") }
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        listOf(Triple("A−", "Smaller text", -0.1f), Triple("A+", "Larger text", 0.1f)).forEach { (label, meaning, step) ->
            OutlinedButton({ onText(step) }, Modifier.width(44.dp).semantics { contentDescription = meaning }, shape = Corner, colors = quiet, border = edge, contentPadding = PaddingValues(0.dp)) { Text(label) }
        }
    }
}

@Composable
private fun CompleteButton(mark: Mark?, onClick: () -> Unit) =
    if (mark?.completed == true) OutlinedButton(onClick, shape = Corner, border = BorderStroke(1.dp, MaterialTheme.colorScheme.secondary)) { Text("Completed", color = MaterialTheme.colorScheme.secondary) }
    else Button(onClick, shape = Corner) { Text("Mark as completed") }

@Composable
private fun PagerLink(label: String, title: String, align: TextAlign, onClick: () -> Unit) = Column(Modifier.fillMaxWidth().clickable(onClick = onClick).padding(vertical = 10.dp)) {
    Text(label, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, textAlign = align, modifier = Modifier.fillMaxWidth().padding(bottom = 4.dp))
    Text(title, style = MaterialTheme.typography.titleLarge, textAlign = align, modifier = Modifier.fillMaxWidth())
}

private fun LazyListScope.block(content: @Composable ColumnScope.() -> Unit) = item {
    Column(Modifier.widthIn(max = 720.dp).fillMaxWidth().padding(start = 22.dp, end = 22.dp, top = 40.dp), content = content)
}

private fun LazyListScope.notes(c: Chapter, color: Color) {
    block { Heading("Summary"); c.summary.forEachIndexed { i, x -> if (i == 0) Lead(x) else Prose(x) } }
    if (c.depth.isNotEmpty()) block { Heading("In depth"); c.depth.forEach { Prose(it) } }
    block {
        Heading("Major concepts")
        c.concepts.forEachIndexed { i, x ->
            if (i > 0) Rule(Modifier.padding(vertical = 14.dp))
            Text(styled(x.name), style = MaterialTheme.typography.titleLarge, fontSize = 20.sp * LocalScale.current, lineHeight = 25.sp * LocalScale.current, modifier = Modifier.padding(bottom = 5.dp))
            Prose(x.text)
        }
    }
    if (c.diagrams.isNotEmpty()) block { Heading("How it flows"); c.diagrams.forEach { Flow(it) } }
    block { Heading("Principles"); Bullets(c.principles) }
    block { Heading(if (c.examples.size > 1) "Practical examples" else "Practical example"); c.examples.forEach { Prose(it) } }
    if (c.code.isNotEmpty()) block { Heading("Code"); c.code.forEach { Code(it) } }
    block { Heading("In real systems"); Bullets(c.realWorld) }
    block {
        Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(4.dp)).cloth(color).padding(start = 22.dp, end = 22.dp, top = 26.dp, bottom = 18.dp)) {
            Heading("Key takeaways", Ivory)
            c.takeaways.forEach { Bullet(it, Ivory, Foil, Newsreader, 19) }
        }
    }
    block { Heading("Interview questions"); c.questions.forEach { Answer(it) } }
    block { Heading("Revision notes"); Bullets(c.revision) }
}

@Composable
private fun Rule(modifier: Modifier = Modifier) = HorizontalDivider(modifier, color = MaterialTheme.colorScheme.outlineVariant)

@Composable
private fun Heading(text: String, color: Color = Color.Unspecified) =
    Text(text, color = color, style = MaterialTheme.typography.headlineSmall, modifier = Modifier.padding(bottom = 14.dp).semantics { heading() })

@Composable
private fun Lead(text: String) = Text(
    styled(text), style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Normal, fontSize = 20.sp * LocalScale.current,
    lineHeight = 29.sp * LocalScale.current, letterSpacing = 0.sp, modifier = Modifier.padding(bottom = 14.dp),
)

@Composable
private fun Prose(text: String, color: Color = Color.Unspecified, font: FontFamily = Inter, size: Int = 16) = Text(
    styled(text), color = color, fontFamily = font, fontSize = size.sp * LocalScale.current, lineHeight = (size * 1.62f).sp * LocalScale.current,
    modifier = Modifier.padding(bottom = 12.dp),
)

@Composable
private fun Bullets(items: List<String>) = items.forEach { Bullet(it, Color.Unspecified, MaterialTheme.colorScheme.secondary, Inter, 16) }

@Composable
private fun Bullet(text: String, color: Color, dot: Color, font: FontFamily, size: Int) = Row {
    val scale = LocalScale.current
    // a short brass dash, centred on the first line
    Box(Modifier.padding(end = 13.dp).width(9.dp).height(with(LocalDensity.current) { (size * 1.62f * scale).sp.toDp() }), contentAlignment = Alignment.CenterStart) {
        Box(Modifier.size(9.dp, 1.5.dp).background(dot))
    }
    Prose(text, color, font, size)
}

@Composable
private fun Answer(x: Question) {
    var open by rememberSaveable(x.q) { mutableStateOf(false) }
    Rule()
    Column(Modifier.fillMaxWidth().clickable(onClickLabel = if (open) "Hide answer" else "Show answer") { open = !open }.padding(vertical = 16.dp).animateContentSize()) {
        Row(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
            Text(styled(x.q), fontFamily = Inter, fontWeight = FontWeight.SemiBold, fontSize = 15.5.sp * LocalScale.current, lineHeight = 23.sp * LocalScale.current, modifier = Modifier.weight(1f))
            Text(if (open) "−" else "+", style = MaterialTheme.typography.titleLarge, color = MaterialTheme.colorScheme.secondary)
        }
        if (open) { Spacer(Modifier.height(10.dp)); Prose(x.a) }
    }
}

/** Each lane reads from top to bottom, which suits a phone; the web app lays wide lanes out sideways. */
@Composable
private fun Flow(d: Diagram) = Column(
    Modifier.padding(bottom = 16.dp).fillMaxWidth().background(MaterialTheme.colorScheme.surfaceContainer, RoundedCornerShape(4.dp))
        .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(4.dp)).padding(20.dp),
) {
    val brass = MaterialTheme.colorScheme.secondary
    Text(d.title, style = MaterialTheme.typography.titleLarge, modifier = Modifier.padding(bottom = 18.dp))
    d.rows.forEachIndexed { i, row ->
        if (i > 0) Rule(Modifier.padding(vertical = 18.dp))
        row.forEachIndexed { j, node ->
            if (j > 0) Row(Modifier.fillMaxWidth().padding(vertical = 5.dp), horizontalArrangement = Arrangement.spacedBy(10.dp, Alignment.CenterHorizontally), verticalAlignment = Alignment.CenterVertically) {
                Canvas(Modifier.size(10.dp, 24.dp).semantics { contentDescription = "then" }) {
                    val x = size.width / 2; val end = size.height - 2.dp.toPx(); val head = 4.5.dp.toPx(); val line = 1.4.dp.toPx()
                    drawLine(brass, Offset(x, 0f), Offset(x, end), line)
                    drawLine(brass, Offset(x - head, end - head), Offset(x, end), line)
                    drawLine(brass, Offset(x + head, end - head), Offset(x, end), line)
                }
                if (node.label.isNotEmpty()) Text(node.label, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Text(node.text, style = MaterialTheme.typography.titleSmall, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth()
                .background(MaterialTheme.colorScheme.background, Corner)
                .border(1.dp, brass.copy(alpha = .5f), Corner).padding(horizontal = 14.dp, vertical = 11.dp))
        }
    }
}

@Composable
private fun Code(s: CodeSample) = Column(Modifier.padding(bottom = 20.dp).fillMaxWidth().background(CodePanel, RoundedCornerShape(5.dp))) {
    Text(s.title, style = MaterialTheme.typography.titleSmall, color = Ivory, modifier = Modifier.padding(horizontal = 18.dp, vertical = 13.dp))
    HorizontalDivider(color = Color(0xFF27382F))
    SelectionContainer {
        Text(s.text, color = Color(0xFFE9E6DA), fontFamily = FontFamily.Monospace, fontSize = 13.sp * LocalScale.current, lineHeight = 20.sp * LocalScale.current, softWrap = false,
            modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(18.dp))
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
