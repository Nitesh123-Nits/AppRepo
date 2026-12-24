package io.github.nitesh123nits.bookshelf.data

import android.content.Context
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import kotlinx.serialization.encodeToString

private val Context.dataStore by preferencesDataStore("progress")

class ProgressStore(private val context: Context) {
    private val key = stringPreferencesKey("progress")

    val progress: Flow<Progress> = context.dataStore.data.map { decode(it[key]) }

    /** DataStore runs edits one after another, so no change is lost. */
    suspend fun update(change: (Progress) -> Progress) {
        context.dataStore.edit { it[key] = json.encodeToString(change(decode(it[key]))) }
    }

    private fun decode(text: String?): Progress = text?.let { json.decodeFromString<Progress>(it) } ?: Progress()
}
