# Shell tool ignored its timeout when a command started a background process

| | |
|---|---|
| Project | [LangChain4j](https://github.com/langchain4j/langchain4j) |
| Pull request | Not open yet. [Open it with the title and description filled in](https://github.com/langchain4j/langchain4j/compare/main...Nitesh123-Nits:langchain4j:fix/shell-command-timeout-background-process?expand=1&title=Skills%3A%20apply%20the%20shell%20command%20timeout%20to%20background%20processes&body=%23%23%20Issue%0ANo%20issue.%20Found%20by%20reading%20the%20code.%0A%0A%23%23%20Change%0A%60ShellCommandRunner%60%20applied%20%60timeout_seconds%60%20only%20to%20the%20shell%20itself%2C%20and%20then%20read%20stdout%20and%20stderr%20with%20%60Future.get%28%29%60%20without%20a%20limit.%20A%20process%20started%20in%20the%20background%20inherits%20both%20streams%20and%20keeps%20them%20open%2C%20so%20a%20command%20like%20%60server%20%26%60%20could%20block%20the%20%60run_shell_command%60%20tool%20until%20that%20process%20ended.%0A%0AReading%20the%20output%20now%20counts%20towards%20the%20same%20timeout.%20When%20it%20expires%2C%20the%20tool%20reports%20the%20timeout%20with%20the%20output%20read%20so%20far%2C%20as%20it%20already%20does%20for%20a%20slow%20command.%20Commands%20that%20redirect%20the%20output%20of%20the%20background%20process%20still%20return%20right%20away.%0A%0A-%20After%20the%20shell%20exits%2C%20at%20least%201%20second%20is%20left%20for%20reading%2C%20so%20a%20command%20that%20ends%20just%20before%20its%20timeout%20does%20not%20lose%20its%20output.%0A-%20The%20background%20process%20itself%20is%20not%20killed%3A%20once%20the%20shell%20has%20exited%2C%20it%20is%20no%20longer%20a%20descendant%20of%20it.%0A-%20%236639%20changes%20%60readStream%60%20in%20the%20same%20file%20for%20a%20different%20problem%2C%20so%20whichever%20is%20merged%20second%20needs%20a%20small%20rebase.%0A%0AI%20ran%20the%20unit%20tests%20of%20this%20module%20on%20Linux%2C%20outside%20Maven.%20The%20Windows%20tests%20and%20the%20full%20build%20were%20not%20run.%0A%0A%23%23%20General%20checklist%0A-%20%5BX%5D%20There%20are%20no%20breaking%20changes%20%28API%2C%20behaviour%29%0A-%20%5BX%5D%20I%20have%20added%20unit%20and%2For%20integration%20tests%20for%20my%20change%0A-%20%5BX%5D%20The%20tests%20cover%20both%20positive%20and%20negative%20cases%0A-%20%5B%20%5D%20I%20have%20manually%20run%20all%20the%20unit%20and%20integration%20tests%20in%20the%20module%20I%20have%20added%2Fchanged%2C%20and%20they%20are%20all%20green%0A-%20%5B%20%5D%20I%20have%20manually%20run%20all%20the%20unit%20and%20integration%20tests%20in%20the%20core%20and%20main%20modules%2C%20and%20they%20are%20all%20green%0A-%20%5B%20%5D%20I%20have%20added%2Fupdated%20the%20documentation%20%28not%20needed%29%0A) |
| Branch | [fix/shell-command-timeout-background-process](https://github.com/Nitesh123-Nits/langchain4j/tree/fix/shell-command-timeout-background-process) |
| Issue | None. Found by reading the code |
| Prepared | 2026-12-31 |
| Area | Timeouts, processes |
| Full diff | [change.patch](change.patch) |

**Before opening the pull request:** run `./mvnw spotless:apply` in the module and commit the result. The project checks formatting in CI, for every file a change touches, and the formatter could not be downloaded in the workspace where this was prepared. Expect it to reformat older lines of the two files too.

## Problem

The `run_shell_command` tool has a timeout, 30 seconds by default. A command like `server &` could block the tool call until the server ended, whatever the timeout was.

## Why it matters

Starting a server in the background is a normal thing for an AI agent to do. The call then holds its thread and the agent never gets an answer.

## Root cause

The timeout covered `process.waitFor(...)`, which ends when the shell exits. The code then called `stdOutFuture.get()` without a limit. That read ends only when every process holding the pipe has closed it, and a background process inherits stdout and stderr from the shell.

It depended on timing. If the shell exited before the reader blocked, the JDK closed the stream by itself and the call returned.

## Fix

Reading the output now counts towards the same timeout:

```java
boolean finished = process.waitFor(timeoutSeconds, TimeUnit.SECONDS)
        && waitForOutput(outputFuture, Math.max(deadline - System.nanoTime(), MIN_OUTPUT_WAIT_NANOS));
```

The lines read so far moved from local variables into a small synchronized class, `OutputTail`. Closing the stream does not wake a reader blocked on a pipe, so the partial output has to be readable from another thread.

## How it was checked

- 3 new tests. The one for a background process that keeps the output open failed before the fix: the call returned normally after the 15 second process had ended, with a timeout of 2 seconds. It passes after the fix.
- The other two cover behaviour that must stay: redirected output returns right away, and output of a background process that ends in time is captured. They passed before the fix too.
- The module's 3 unit test classes on Linux, compiled with `ecj` outside Maven: 26 passed, 17 Windows tests skipped, 5 runs in a row.
- Not run: the Windows tests, `ShellSkillsIT`, Spotless, the full build.

## Trade-off

- A command whose background process keeps the output open is reported as timed out, even though the shell succeeded. Python's `subprocess.run(timeout=...)` does the same. The way out is to redirect the output of the background process.
- The background process is not killed, and the thread reading its output stays blocked until it writes or ends. Once the shell has exited, the JDK no longer lists it as a descendant.
- [#6639](https://github.com/langchain4j/langchain4j/pull/6639) is open and changes `readStream` in the same file for a different bug (one very long line). Whichever is merged second needs a rebase.

## In an interview

> A tool that lets an AI agent run shell commands had a timeout, but only on the shell process. If the command started something in the background, that child inherited the output pipe, and the code waited for end of file with no limit. I put both waits under one deadline and made the output collected so far readable from another thread, because closing the stream does not wake a blocked reader.

### Likely questions

**Why not close the stream to unblock the reader?**

I tried it on JDK 21 on Linux: `close()` returned, but the blocked read went on until the child exited.

**Why one deadline and not a timeout for each wait?**

Separate timeouts add up. The caller asked for a limit on the whole command.
