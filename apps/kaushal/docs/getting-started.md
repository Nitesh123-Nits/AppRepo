# Getting started

A skill is a folder with a `SKILL.md` file. It tells a coding agent, or a person, how a certain kind of work is done: the rules, the reasons, the mistakes to avoid and the checks before you finish. The format is the open [Agent Skills](https://agentskills.io) standard.

## Use a skill in three steps

1. Find one in [Explore](/explore/), or describe your project in [Match my project](/match/).
2. Download the ZIP and unpack it into the skills folder of your agent. For Claude Code that is `.claude/skills` in your project.
3. Commit the folder, so that the whole team and every agent follow the same rules.

Or do it in one line. This installs the REST API skill for Claude Code, Cursor and GitHub Copilot at once, because all three read this folder:

```bash
mkdir -p .claude/skills && curl -fsSL "{{SITE}}/packages/spring-boot-rest-api-1.0.0.zip" -o /tmp/skills.zip && unzip -oq /tmp/skills.zip -d .claude/skills
```

## What happens then

The agent reads only the name and description of each skill at first, which costs about a hundred tokens per skill. When your request matches, it opens the whole `SKILL.md`, and opens example files only when it needs them. You can also name the skill yourself: "Use the spring-boot-rest-api skill and review OrderController".

## What is in a package

```text
spring-boot-rest-api/
├── SKILL.md                       the rules, in 18 sections
├── examples/OrderController.java  code that follows them
├── templates/review-checklist.md  copy this into a pull request
├── CHANGELOG.md
└── LICENSE
```

Larger skills for an industry, such as `banking-backend`, also have `references/` and ready-made code in `assets/`.

## Without an agent

The skills are written for people too. Use the rules in code reviews, the checklist in pull requests, and the Definition of Done in your team agreement.
