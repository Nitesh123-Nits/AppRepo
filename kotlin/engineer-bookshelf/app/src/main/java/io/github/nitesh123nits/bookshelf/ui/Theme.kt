package io.github.nitesh123nits.bookshelf.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import io.github.nitesh123nits.bookshelf.R

// The web app's palette: bottle green, ivory, ink and brass.
val Green = Color(0xFF10291F)
val Foil = Color(0xFFD9BD82)
val Ivory = Color(0xFFF8F6F0)
val FoilInk = Color(0xFF1C1A12)
val CodePanel = Color(0xFF0F1F19)

private val light = lightColorScheme(
    primary = Green, onPrimary = Ivory, primaryContainer = Green, onPrimaryContainer = Ivory,
    secondary = Color(0xFF80602A), onSecondary = Ivory, secondaryContainer = Color(0xFFEAE2CC), onSecondaryContainer = Color(0xFF18211D),
    tertiary = Color(0xFF80602A), background = Ivory, onBackground = Color(0xFF18211D), surface = Ivory, onSurface = Color(0xFF18211D),
    surfaceVariant = Color(0xFFE0DCCF), onSurfaceVariant = Color(0xFF59645E), surfaceTint = Color.Transparent,
    surfaceContainerLowest = Color(0xFFFFFEFB), surfaceContainerLow = Color(0xFFFFFEFB), surfaceContainer = Color(0xFFFFFEFB),
    surfaceContainerHigh = Color(0xFFF1EDE2), surfaceContainerHighest = Color(0xFFEBE6D8), outline = Color(0xFF8C8872), outlineVariant = Color(0xFFE0DCCF),
)
private val dark = darkColorScheme(
    primary = Foil, onPrimary = FoilInk, primaryContainer = Green, onPrimaryContainer = Ivory,
    secondary = Foil, onSecondary = FoilInk, secondaryContainer = Color(0xFF2C3B34), onSecondaryContainer = Color(0xFFEBE9E0),
    tertiary = Foil, background = Color(0xFF0D1512), onBackground = Color(0xFFEBE9E0), surface = Color(0xFF0D1512), onSurface = Color(0xFFEBE9E0),
    surfaceVariant = Color(0xFF283630), onSurfaceVariant = Color(0xFFA0ACA5), surfaceTint = Color.Transparent,
    surfaceContainerLowest = Color(0xFF14201B), surfaceContainerLow = Color(0xFF14201B), surfaceContainer = Color(0xFF14201B),
    surfaceContainerHigh = Color(0xFF1B2923), surfaceContainerHighest = Color(0xFF22322B), outline = Color(0xFF74847B), outlineVariant = Color(0xFF283630),
)

val Newsreader = FontFamily(
    Font(R.font.newsreader_regular, FontWeight.Normal), Font(R.font.newsreader_medium, FontWeight.Medium), Font(R.font.newsreader_semibold, FontWeight.SemiBold),
)
val Inter = FontFamily(
    Font(R.font.inter_regular, FontWeight.Normal), Font(R.font.inter_medium, FontWeight.Medium), Font(R.font.inter_semibold, FontWeight.SemiBold),
)

private fun serif(size: Int, line: Float = 1.12f) =
    TextStyle(fontFamily = Newsreader, fontWeight = FontWeight.Medium, fontSize = size.sp, lineHeight = (size * line).sp, letterSpacing = (-0.01 * size).sp)

private fun sans(size: Float, line: Float, weight: FontWeight = FontWeight.Normal) =
    TextStyle(fontFamily = Inter, fontWeight = weight, fontSize = size.sp, lineHeight = line.sp)

private val type = Typography(
    displayLarge = serif(44), displayMedium = serif(40), displaySmall = serif(36),
    headlineLarge = serif(34), headlineMedium = serif(28), headlineSmall = serif(26), titleLarge = serif(21, 1.2f),
    titleMedium = sans(15.5f, 21f, FontWeight.Medium), titleSmall = sans(14f, 19f, FontWeight.Medium),
    bodyLarge = sans(16f, 25f), bodyMedium = sans(14.5f, 21f), bodySmall = sans(13f, 18f),
    labelLarge = sans(14.5f, 20f, FontWeight.Medium), labelMedium = sans(12.5f, 16f, FontWeight.Medium), labelSmall = sans(11.5f, 15f, FontWeight.Medium),
)

@Composable
fun BookshelfTheme(isDark: Boolean = isSystemInDarkTheme(), content: @Composable () -> Unit) =
    MaterialTheme(colorScheme = if (isDark) dark else light, typography = type, content = content)

fun bookColor(hex: String) = Color(android.graphics.Color.parseColor(hex))
