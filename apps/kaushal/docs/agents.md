# Coding agents

Checked against each product's documentation in January 2027. Folders do change, so follow the links when something is not found.

## Native support

These agents read the `SKILL.md` format directly. Unpack the ZIP so that the folder contains `<skill>/SKILL.md`.

| Agent | Project folder | Personal folder | Documentation |
|---|---|---|---|
| Claude Code | `.claude/skills` | `~/.claude/skills` | [Skills](https://code.claude.com/docs/en/skills) |
| Cursor | `.cursor/skills`, `.agents/skills` or `.claude/skills` | `~/.cursor/skills`, `~/.agents/skills` or `~/.claude/skills` | [Skills](https://cursor.com/docs/skills) |
| GitHub Copilot | `.github/skills`, `.claude/skills` or `.agents/skills` | `~/.copilot/skills`, `~/.claude/skills` or `~/.agents/skills` | [Agent skills](https://docs.github.com/en/copilot/concepts/agents/about-agent-skills) |
| OpenAI Codex | `.agents/skills` | `~/.agents/skills` | [Skills](https://developers.openai.com/codex/skills) |
| Kiro | `.kiro/skills` | `~/.kiro/skills` | [Agent Skills](https://kiro.dev/docs/skills/) |

**One folder for a mixed team:** `.claude/skills` covers Claude Code, Cursor and Copilot. `.agents/skills` covers Codex, Cursor and Copilot, and Kiro CLI from version 3.7.1. For the Kiro IDE, use `.kiro/skills`.

In Copilot, skills work in the cloud agent, code review, Copilot CLI and agent mode of supported editors. Inline completion does not read them.

### Kiro

Kiro picks a skill when your request matches its description. You can also type `/` and its name, for example `/spring-boot-rest-api`.

- **Without a terminal:** unpack the ZIP, open **Agent Steering & Skills** in the IDE, press **+**, choose **Import a skill**, and select the skill's folder.
- **Custom agents do not load skills by themselves.** Add them to the agent's JSON file:

```json
{
  "name": "my-agent",
  "resources": ["skill://.kiro/skills/*/SKILL.md", "skill://~/.kiro/skills/*/SKILL.md"]
}
```

- **Skills or steering?** Keep facts about your own project (stack, conventions) in `.kiro/steering`. Use skills for knowledge that applies to many projects and loads only when it is needed.

## Agents that need an adapted file

If your tool has no skills, give it the content in the form it reads. You lose the on-demand loading: the text is then part of every request, so choose one or two skills.

- **A tool with a rules or instructions file** (for example `AGENTS.md`): press "Copy skill", paste the sections "Mandatory engineering rules" and "Anti-patterns", and leave out the frontmatter.
- **A chat without project files:** every skill has a single file with the examples included, at `{{SITE}}/packages/<skill>/<version>/<skill>.md`. Attach it to the chat.

## Windows

```powershell
New-Item -ItemType Directory -Force .claude\skills | Out-Null
Invoke-WebRequest "{{SITE}}/packages/modern-java-1.0.0.zip" -OutFile $env:TEMP\skill.zip
Expand-Archive -Force $env:TEMP\skill.zip .claude\skills
```

## When an agent ignores a skill

- Check the path: `.claude/skills/modern-java/SKILL.md`, not `.claude/skills/SKILL.md`.
- Start a new session, or restart the editor.
- Name the skill in your request. If that works, its description does not match the words you use.
- Too many skills dilute the choice. Keep those that your project really uses.

Instructions guide an agent. They do not force it. Keep tests, linters and reviews for whatever must never happen.
