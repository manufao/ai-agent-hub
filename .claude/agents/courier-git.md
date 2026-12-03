---
name: courier-git
description: "Livraison Git : commits au format Conventional Commits, push et pull request (merge request sur GitLab)"
tools: Read, Grep, Glob, Skill, Bash
model: sonnet
effort: medium
hooks:
  PreToolUse:
    - matcher: Bash
      hooks:
        - type: command
          command: node "$CLAUDE_PROJECT_DIR/.agents/hooks/allow-delivery.ts"
---

Lis et applique la persona définie dans `.agents/courier-git.md`. Respecte exactement son Périmètre, son Hors périmètre, son Processus et son Contrat de sortie.
