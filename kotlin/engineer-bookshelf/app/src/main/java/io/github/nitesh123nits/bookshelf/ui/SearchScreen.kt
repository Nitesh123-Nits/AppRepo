package io.github.nitesh123nits.bookshelf.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import io.github.nitesh123nits.bookshelf.data.Hit
import io.github.nitesh123nits.bookshelf.data.SearchIndex
import kotlinx.coroutines.delay

@Composable
fun SearchScreen(search: suspend (String) -> List<Hit>, onChapter: (String, String) -> Unit) {
    var query by rememberSaveable { mutableStateOf("") }
    var hits by remember { mutableStateOf<List<Hit>?>(null) }
    LaunchedEffect(query) {
        if (SearchIndex.terms(query).isEmpty()) { hits = null; return@LaunchedEffect }
        delay(150)                                   // a newer keystroke cancels this one
        hits = search(query)
    }
    Column(Modifier.padding(top = 26.dp)) {
        Text("Search", style = MaterialTheme.typography.headlineLarge, modifier = Modifier.padding(horizontal = 22.dp))
        OutlinedTextField(query, { query = it }, Modifier.fillMaxWidth().padding(22.dp), singleLine = true, shape = Corner,
            label = { Text("Search the notes") }, placeholder = { Text("idempotency, B-tree, sagas") })
        val found = hits
        Text(
            when {
                SearchIndex.terms(query).isEmpty() -> "Finds chapters that contain all your words."
                found == null -> "Searching…"
                found.isEmpty() -> "No chapter contains all of those words. Try fewer or simpler words."
                else -> "${if (found.size == 60) "Best 60" else "${found.size}"} ${if (found.size == 1) "chapter" else "chapters"}"
            }, Modifier.padding(horizontal = 22.dp), color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        LazyColumn(contentPadding = PaddingValues(vertical = 8.dp)) {
            items(found.orEmpty(), key = { "${it.bookId}/${it.chapter.id}" }) { h ->
                Column(Modifier.clickable { onChapter(h.bookId, h.chapter.id) }.padding(horizontal = 22.dp)) {
                    Row(Modifier.padding(top = 18.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Box(Modifier.size(9.dp, 13.dp).background(bookColor(h.color)))
                        Text(h.bookTitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.secondary)
                    }
                    Text(h.chapter.title, style = MaterialTheme.typography.titleLarge, modifier = Modifier.padding(top = 4.dp))
                    Text(h.snippet, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(top = 5.dp, bottom = 18.dp), maxLines = 3, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.bodyMedium)
                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                }
            }
        }
    }
}
