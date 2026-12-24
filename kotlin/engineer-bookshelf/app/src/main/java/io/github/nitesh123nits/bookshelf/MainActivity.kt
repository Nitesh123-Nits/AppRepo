package io.github.nitesh123nits.bookshelf

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.windowInsetsTopHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.List
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.style.TextOverflow
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import io.github.nitesh123nits.bookshelf.data.Book
import io.github.nitesh123nits.bookshelf.data.Progress
import io.github.nitesh123nits.bookshelf.ui.*

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            val model: BookshelfViewModel = viewModel()
            val progress = model.progress.collectAsStateWithLifecycle().value
            val deviceIsDark = isSystemInDarkTheme()
            val dark = progress?.dark ?: deviceIsDark
            LaunchedEffect(dark) {
                val clear = android.graphics.Color.TRANSPARENT
                // the bar behind the status icons is always a dark cloth colour, so those icons stay light
                enableEdgeToEdge(SystemBarStyle.dark(clear), if (dark) SystemBarStyle.dark(clear) else SystemBarStyle.light(clear, clear))
            }
            if (progress != null) BookshelfTheme(dark) { BookshelfApp(model, progress, dark) { model.chooseMode(!dark, deviceIsDark) } }
        }
    }
}

private enum class Tab(val route: String, val label: String, val icon: ImageVector) {
    Shelf("shelf", "Books", Icons.AutoMirrored.Filled.List),
    Search("search", "Search", Icons.Filled.Search),
    Saved("saved", "Saved", Icons.Filled.Star),
    Sync("sync", "Sync", Icons.Filled.Refresh),
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun BookshelfApp(model: BookshelfViewModel, progress: Progress, dark: Boolean, onMode: () -> Unit) {
    val library = model.library.collectAsStateWithLifecycle().value ?: return Loading()
    val sync by model.sync.collectAsStateWithLifecycle()
    val nav = rememberNavController()
    val entry by nav.currentBackStackEntryAsState()
    val route = entry?.destination?.route
    val inBook = route?.startsWith("book/") == true
    val openChapter = { bookId: String, chapterId: String -> nav.navigate("book/$bookId/$chapterId") }

    Scaffold(
        topBar = {
            val open = library.books.find { it.id == entry?.arguments?.getString("bookId") }
            if (inBook && open != null) TopAppBar(
                modifier = Modifier.cloth(bookColor(open.color)),
                colors = TopAppBarDefaults.topAppBarColors(containerColor = Color.Transparent, scrolledContainerColor = Color.Transparent, navigationIconContentColor = Foil, titleContentColor = Ivory),
                title = { if (route != "book/{bookId}") Text(open.title, maxLines = 1, overflow = TextOverflow.Ellipsis, style = MaterialTheme.typography.titleMedium) },
                navigationIcon = { IconButton({ nav.popBackStack() }) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "Back") } },
                actions = { ModeButton(dark, onMode) },
            )
            else Box(Modifier.fillMaxWidth().windowInsetsTopHeight(WindowInsets.statusBars).background(Green))
        },
        bottomBar = {
            NavigationBar(containerColor = MaterialTheme.colorScheme.surfaceContainer) {
                Tab.entries.forEach { tab ->
                    NavigationBarItem(
                        selected = route == tab.route || (inBook && tab == Tab.Shelf),
                        onClick = {
                            nav.navigate(tab.route) {
                                popUpTo(nav.graph.findStartDestination().id) { saveState = tab != Tab.Shelf }
                                launchSingleTop = true
                                restoreState = tab != Tab.Shelf
                            }
                        },
                        icon = { Icon(tab.icon, null) }, label = { Text(tab.label) },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = MaterialTheme.colorScheme.secondary, selectedTextColor = MaterialTheme.colorScheme.onSurface,
                            indicatorColor = MaterialTheme.colorScheme.secondaryContainer,
                        ),
                    )
                }
            }
        },
    ) { insets ->
        NavHost(nav, startDestination = Tab.Shelf.route, modifier = Modifier.padding(insets).consumeWindowInsets(insets)) {
            composable(Tab.Shelf.route) { ShelfScreen(library, progress, dark, onMode, { nav.navigate("book/$it") }, openChapter) }
            composable(Tab.Search.route) { SearchScreen(model::search, openChapter) }
            composable(Tab.Saved.route) { SavedScreen(library, progress, openChapter) }
            composable(Tab.Sync.route) { SyncScreen(progress.session, sync, model::signIn, model::syncNow, model::signOut) }
            composable("book/{bookId}") { at ->
                val book = library.books.find { it.id == at.arguments?.getString("bookId") } ?: return@composable
                BookScreen(book, progress) { openChapter(book.id, it) }
            }
            composable("book/{bookId}/{chapterId}") { at ->
                val bookId = at.arguments?.getString("bookId").orEmpty()
                val chapterId = at.arguments?.getString("chapterId").orEmpty()
                val book by produceState<Book?>(null, bookId) { value = model.book(bookId) }
                val chapter = book?.chapters?.find { it.id == chapterId }
                LaunchedEffect(bookId, chapterId) { model.opened(bookId, chapterId) }
                val loaded = book
                if (loaded == null || chapter == null) Loading()
                else ChapterScreen(
                    loaded, chapter, progress.mark(bookId, chapterId), progress.textScale,
                    onCompleted = { model.toggleCompleted(bookId, chapterId) },
                    onSave = { model.toggleBookmark(bookId, chapterId) },
                    onText = { model.changeText(it) },
                    // replace this chapter, so that Back returns to the contents and not through every chapter read
                    onChapter = { nav.navigate("book/$bookId/$it") { popUpTo("book/{bookId}/{chapterId}") { inclusive = true } } },
                )
            }
        }
    }
}

@Composable
private fun Loading() = Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { CircularProgressIndicator() }
