# AI Skill

A skill is a short reference that a coding agent, such as Claude Code, Cursor or Codex, loads when it needs it. The skill for Atscript covers the language, the command line, validation, metadata, JSON Schema, plugins and the editor extension.

Run this in the folder of your project:

```bash
npx skills add moostjs/atscript
```

The command asks which agents you use, and installs the skill for them. Restart the agent afterwards.

You do not have to call the skill. The agent loads it when your task is about Atscript, and reads only the parts that this task needs.

[Atscript DB](https://db.atscript.dev), [Atscript UI](https://ui.atscript.dev/guide/ai-skill) and [Moost](https://moost.org/#ai-agent-skill) have skills of their own. Their sites say how to install them.

For agents without skills there is the whole documentation as text: [llms.txt](https://atscript.dev/llms.txt) lists the pages, and [llms-full.txt](https://atscript.dev/llms-full.txt) has them in one file. More about skills is on [skills.sh](https://skills.sh).
