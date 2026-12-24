package io.github.nitesh123nits.bookshelf.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

private val Ink = Color(0xFF16191E)
private val Night = Color(0xFF14171C)

private val light = lightColorScheme(
    primary = Ink, onPrimary = Color.White, secondaryContainer = Color(0xFFE6E8EC), onSecondaryContainer = Ink,
    background = Color.White, onBackground = Ink, surface = Color.White, onSurface = Ink, onSurfaceVariant = Color(0xFF5A616C),
    surfaceContainer = Color(0xFFF3F4F6), surfaceContainerHigh = Color(0xFFE9EBEF), outline = Color(0xFF7A818C), outlineVariant = Color(0xFFDCDFE4),
)
private val dark = darkColorScheme(
    primary = Color(0xFFE8EAEE), onPrimary = Night, secondaryContainer = Color(0xFF323844), onSecondaryContainer = Color(0xFFE8EAEE),
    background = Night, onBackground = Color(0xFFE8EAEE), surface = Night, onSurface = Color(0xFFE8EAEE), onSurfaceVariant = Color(0xFFA2A9B5),
    surfaceContainer = Color(0xFF1D2128), surfaceContainerHigh = Color(0xFF282D36), outline = Color(0xFF8B929E), outlineVariant = Color(0xFF323844),
)

private fun serif(size: Int, weight: FontWeight = FontWeight.SemiBold) =
    TextStyle(fontFamily = FontFamily.Serif, fontWeight = weight, fontSize = size.sp, lineHeight = (size * 1.18f).sp)

private val type = Typography(
    headlineLarge = serif(34), headlineMedium = serif(28), headlineSmall = serif(23), titleLarge = serif(20),
    titleMedium = TextStyle(fontWeight = FontWeight.SemiBold, fontSize = 16.sp, lineHeight = 21.sp),
)

@Composable
fun BookshelfTheme(content: @Composable () -> Unit) =
    MaterialTheme(colorScheme = if (isSystemInDarkTheme()) dark else light, typography = type, content = content)

fun bookColor(hex: String) = Color(android.graphics.Color.parseColor(hex))
