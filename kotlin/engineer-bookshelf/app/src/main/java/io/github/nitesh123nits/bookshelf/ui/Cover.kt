package io.github.nitesh123nits.bookshelf.ui

import android.graphics.Matrix
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.imageResource
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.LineBreak
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import io.github.nitesh123nits.bookshelf.R
import io.github.nitesh123nits.bookshelf.data.BookSummary

/** A book cloth: the colour with the linen weave repeated over it, 80 dp to a tile. */
@Composable
fun Modifier.cloth(color: Color): Modifier {
    val tile = ImageBitmap.imageResource(R.drawable.cloth)
    val density = LocalDensity.current.density
    val weave = remember(tile, density) {
        val size = 80 * density / tile.width
        ShaderBrush(ImageShader(tile, TileMode.Repeated, TileMode.Repeated).apply { setLocalMatrix(Matrix().apply { setScale(size, size) }) })
    }
    return drawBehind { drawRect(color); drawRect(weave) }
}

/** A clothbound, foil-stamped cover drawn for this library; publishers' cover art is not reproduced. */
@Composable
fun Cover(book: BookSummary, width: Dp, modifier: Modifier = Modifier) {
    val motif = remember(book.motif) { PathParser().parsePathString(book.motif).toPath() }
    val shape = RoundedCornerShape(topStart = 2.dp, bottomStart = 2.dp, topEnd = 4.dp, bottomEnd = 4.dp)
    val hinge = remember {
        Brush.horizontalGradient(
            0f to Color.Black.copy(alpha = .34f), .025f to Color.White.copy(alpha = .12f), .045f to Color.Transparent,
            .07f to Color.Black.copy(alpha = .3f), .095f to Color.Transparent, 1f to Color.Transparent,
        )
    }
    // Lettering is part of the cover, so it follows the cover's size and not the reader's font setting.
    fun part(share: Float) = width * share
    val density = LocalDensity.current
    fun type(share: Float) = with(density) { part(share).toSp() }
    Column(
        modifier.size(width, width / .69f).shadow(8.dp, shape).clip(shape).cloth(bookColor(book.color)).drawBehind {
            drawRect(hinge)
            val at = Offset(size.width * .13f, size.height * .046f)
            val frame = Size(size.width * .81f, size.height * .908f)
            drawRoundRect(Foil.copy(alpha = .28f), at - Offset(3.dp.toPx(), 3.dp.toPx()), Size(frame.width + 6.dp.toPx(), frame.height + 6.dp.toPx()), CornerRadius(2.dp.toPx()), Stroke(.75.dp.toPx()))
            drawRoundRect(Foil.copy(alpha = .62f), at, frame, CornerRadius(1.dp.toPx()), Stroke(1.dp.toPx()))
        }.clearAndSetSemantics { }.padding(start = part(.17f), end = part(.11f), top = part(.15f), bottom = part(.12f)),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Spacer(Modifier.size(part(.44f)).drawBehind {
            scale(size.width / 100f, pivot = Offset.Zero) { drawPath(motif, Foil, style = Stroke(1.15f, cap = StrokeCap.Round, join = StrokeJoin.Round)) }
        })
        Spacer(Modifier.weight(1f))
        Text(
            book.title, color = Foil, textAlign = TextAlign.Center, maxLines = 5, overflow = TextOverflow.Ellipsis,
            style = TextStyle(fontFamily = Newsreader, fontWeight = FontWeight.Medium, fontSize = type(.107f), lineHeight = type(.118f), lineBreak = LineBreak.Heading),
        )
        Spacer(Modifier.height(part(.05f)))
        Text(
            surnames(book.authors), color = Foil.copy(alpha = .86f), textAlign = TextAlign.Center, maxLines = 2,
            style = TextStyle(fontFamily = Inter, fontWeight = FontWeight.Medium, fontSize = type(.056f), lineHeight = type(.073f)),
        )
    }
}

fun surnames(authors: String): String {
    val names = authors.replace(", Jr.", "").replace(" with ", ", ").split(',').map { it.trim().substringAfterLast(' ') }.filter { it.isNotEmpty() }
    return if (names.size > 2) "${names[0]} and others" else names.joinToString(" and ")
}

@Composable
fun foilButton() = ButtonDefaults.buttonColors(containerColor = Foil, contentColor = FoilInk)

/** Shows the mode it switches to; used on cloth, so it is always foil. */
@Composable
fun ModeButton(dark: Boolean, onClick: () -> Unit, modifier: Modifier = Modifier) = IconButton(onClick, modifier) {
    Icon(painterResource(if (dark) R.drawable.ic_sun else R.drawable.ic_moon), if (dark) "Use light mode" else "Use dark mode", tint = Foil)
}

val Corner = RoundedCornerShape(3.dp)
