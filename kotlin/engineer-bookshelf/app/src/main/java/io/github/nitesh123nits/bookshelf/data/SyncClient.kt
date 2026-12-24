package io.github.nitesh123nits.bookshelf.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URI

class SyncException(message: String) : Exception(message)

@Serializable private data class Credentials(val email: String, val password: String)
@Serializable private data class Token(val accessToken: String, val expiresInSeconds: Long, val email: String)
@Serializable private data class Items(val items: List<Mark>)
@Serializable private data class FieldError(val field: String, val message: String)
@Serializable private data class Problem(val detail: String? = null, val errors: List<FieldError> = emptyList())

/** Talks to the Spring Boot server in java/engineer-bookshelf. */
class SyncClient(private val now: () -> Long = System::currentTimeMillis) {

    suspend fun signIn(register: Boolean, address: String, email: String, password: String): Session {
        val server = serverAddress(address)
        val body = json.encodeToString(Credentials(email.trim(), password))
        val token = json.decodeFromString<Token>(call("POST", "$server/api/auth/${if (register) "register" else "login"}", body, null))
        return Session(server, token.accessToken, token.email, now() + token.expiresInSeconds * 1000)
    }

    /** Sends all marks; the server merges them and answers with the full merged set. */
    suspend fun sync(session: Session, marks: Collection<Mark>): List<Mark> =
        json.decodeFromString<Items>(call("PUT", "${session.server}/api/progress", json.encodeToString(Items(marks.toList())), session.token)).items

    private suspend fun call(method: String, url: String, body: String, token: String?): String = withContext(Dispatchers.IO) {
        val connection = URI(url).toURL().openConnection() as HttpURLConnection
        try {
            connection.requestMethod = method
            connection.connectTimeout = 10_000
            connection.readTimeout = 20_000
            connection.instanceFollowRedirects = false          // never carry a password or token to another address
            connection.doOutput = true
            connection.setRequestProperty("Content-Type", "application/json")
            token?.let { connection.setRequestProperty("Authorization", "Bearer $it") }
            connection.outputStream.use { it.write(body.toByteArray()) }
            val status = connection.responseCode
            if (status in 200..299) return@withContext connection.inputStream.bufferedReader().use { it.readText() }
            val problem = runCatching { json.decodeFromString<Problem>(connection.errorStream.bufferedReader().use { it.readText() }) }.getOrNull()
            throw SyncException(problem?.errors?.takeIf { it.isNotEmpty() }?.joinToString(". ") { "${it.field}: ${it.message}" }
                ?: problem?.detail
                ?: if (status == 401) "Your sign-in has expired. Sign in again." else "The server answered $status.")
        } catch (e: IOException) {
            throw SyncException("Could not reach the server. Check the address and your connection.")
        } finally {
            connection.disconnect()
        }
    }

    companion object {
        fun serverAddress(input: String): String {
            val uri = runCatching { URI(input.trim()) }.getOrNull()
            if (uri?.host == null) throw SyncException("Enter the full address, such as https://bookshelf.example.com")
            val local = uri.host in setOf("localhost", "127.0.0.1", "10.0.2.2")
            if (uri.scheme != "https" && !(local && uri.scheme == "http"))
                throw SyncException("Use an https address, so your password is not sent in the clear.")
            return "${uri.scheme}://${uri.authority}${uri.path.orEmpty().trimEnd('/')}"
        }
    }
}
