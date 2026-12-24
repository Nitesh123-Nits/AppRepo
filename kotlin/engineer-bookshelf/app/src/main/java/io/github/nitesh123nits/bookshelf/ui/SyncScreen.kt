package io.github.nitesh123nits.bookshelf.ui

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import io.github.nitesh123nits.bookshelf.SyncState
import io.github.nitesh123nits.bookshelf.data.Session

@Composable
fun SyncScreen(session: Session?, state: SyncState, onSignIn: (Boolean, String, String, String) -> Unit, onSync: () -> Unit, onSignOut: () -> Unit) {
    var server by rememberSaveable { mutableStateOf("") }
    var email by rememberSaveable { mutableStateOf("") }
    var password by remember { mutableStateOf("") }          // not saved to instance state
    val shape = RoundedCornerShape(6.dp)
    Column(Modifier.verticalScroll(rememberScrollState()).imePadding().padding(20.dp).widthIn(max = 560.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        Text("Sync between devices", style = MaterialTheme.typography.headlineLarge)
        Text("Everything works without an account; progress is kept on this phone. To share it with the web app, run the Bookshelf server and sign in here and there.")
        if (session != null) {
            Text("Signed in as ${session.email} at ${session.server}")
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Button(onSync, enabled = !state.busy, shape = shape) { Text("Sync now") }
                OutlinedButton(onSignOut, enabled = !state.busy, shape = shape) { Text("Sign out") }
            }
        } else {
            OutlinedTextField(server, { server = it }, Modifier.fillMaxWidth(), label = { Text("Server address") }, placeholder = { Text("https://bookshelf.example.com") },
                singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri))
            OutlinedTextField(email, { email = it }, Modifier.fillMaxWidth(), label = { Text("Email") }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email))
            OutlinedTextField(password, { password = it }, Modifier.fillMaxWidth(), label = { Text("Password") }, supportingText = { Text("At least 8 characters") },
                singleLine = true, visualTransformation = PasswordVisualTransformation(), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password))
            val ready = !state.busy && server.isNotBlank() && email.isNotBlank() && password.length >= 8
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Button({ onSignIn(false, server, email, password) }, enabled = ready, shape = shape) { Text("Sign in and sync") }
                OutlinedButton({ onSignIn(true, server, email, password) }, enabled = ready, shape = shape) { Text("Create account") }
            }
        }
        if (state.busy) LinearProgressIndicator(Modifier.fillMaxWidth())
        if (state.message.isNotEmpty()) Text(state.message)
        HorizontalDivider(Modifier.padding(vertical = 8.dp))
        Text(
            "These are original study notes, not the books’ text. Contents lists were checked against publisher, author or library pages; the notes were written without the books at hand, so check exact figures and wording in the book.",
            style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}
