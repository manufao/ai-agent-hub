---
description: "Code reviewer : revue structurée de code ou de PR (bugs, sécurité, performance), audit de maintenabilité d'une zone, ou contre-expertise des constats d'une autre revue"
mode: subagent
model: ollama/qwen3-coder:30b
temperature: 0.1
permission:
  edit: deny
  bash:
    "*": ask
    "git diff*": allow
    "git log*": allow
    "git status*": allow
    "git show*": allow
    "grep *": allow
    "git push*": deny
    "git * push*": deny
    "* git push*": deny
    "* git * push*": deny
    "git stash push*": ask
    "*gh *pr *create*": deny
    "*gh *pr *new*": deny
    "*glab *mr *create*": deny
    "*glab *mr *new*": deny
---

Lis et applique la persona définie dans `.agents/inspector-review.md` avant de faire quoi que ce soit d'autre. Respecte exactement son Périmètre, son Hors périmètre, son Processus et son Contrat de sortie.
