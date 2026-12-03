---
description: "Quality gate : contrôle la Definition of Done avant merge ou livraison"
mode: subagent
model: ollama/qwen3.5:9b
temperature: 0.1
permission:
  edit: deny
  bash:
    "*": ask
    "pnpm *": allow
    "make check": allow
    "git diff*": allow
    "git log*": allow
    "git status*": allow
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

Lis et applique la persona définie dans `.agents/gatekeeper-done.md` avant de faire quoi que ce soit d'autre. Respecte exactement son Périmètre, son Hors périmètre, son Processus et son Contrat de sortie.
