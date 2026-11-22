@AGENTS.md

## Working with Codex

The Codex CLI is installed and signed in on this machine. Claude can ask it for a second opinion from the shell:

- Review uncommitted changes: `codex review`
- Ask a read-only question: `codex exec -s read-only "<question>"`

Default to read-only. Only one agent edits a given set of files at a time.
