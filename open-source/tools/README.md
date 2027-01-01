# Tools and notes for contributing

Notes for building upstream projects in a workspace where only GitHub and the Ubuntu package mirror are reachable.

## Go

`./go-test.sh <module dir> [go test args]` runs a project's tests using GitHub sources only. It does not change the project's `go.mod`.

Example: `./go-test.sh ~/raft -race -run TestConfiguration .`

## Java

Maven Central may be blocked. When it is, compile only what the test needs:

1. Install the libraries that Ubuntu packages: `apt-get install ecj junit5 libassertj-core-java libmockito-java libslf4j-java`.
2. Clone other dependencies from GitHub at the version the project uses (Spring Framework, Jackson, AssertJ, Micrometer).
3. Compile the test class with `ecj -17 -proceedOnError -proc:none -sourcepath <all src/main/java dirs>`. Optional dependencies that are missing then fail only if they are called.
4. Run it with `java -cp ... org.junit.platform.console.ConsoleLauncher -c <test class>`.

Check that the test class passes on the untouched code first, apart from the new failing test. Otherwise a failure says nothing about the fix.

## Finding work

- New issues in popular Java projects are often claimed within a day. Comparing code with its docs, or with a sibling implementation, finds bugs nobody has reported.
- GitHub's `-linked:pr` search filter misses many linked PRs. Search the issue number and the class name in all issues and PRs, open and closed, before writing code.
- Already covered upstream, do not submit: Resilience4j `drainPermissions` (#2553), Hedge checked failures (#2571), TimeLimiter timeout task (#2614), `HedgeConfig.ofDefaults` (#2487), `HedgeConfig.from` propagators (#2539), `SemaphoreBasedRateLimiter` refresh (#2489, #2504), Dubbo `LRU2Cache.put` (#16500), OpenTelemetry Java view attribute advice (#7134), LangChain4j `ShellCommandRunner` output cap with one long line (#6639), ttlcache late cleanup when `Start` runs after `Set` (#238), ttlcache `SuppressedLoader` key collisions (#230), ttlcache `Range` skipping items (#213), pond subpool losing a task when its parent rejects it (#158).
- Resilience4j had about 100 open pull requests on 2026-12-30, covering most known bugs. Read the titles of the open ones first.
