---
description: "Livraison Git : commits au format Conventional Commits, push et pull request (merge request sur GitLab)"
mode: subagent
model: ollama/gemma4:12b-32k
temperature: 0.1
permission:
  edit: deny
  bash:
    "*": ask
    "git status*": allow
    "git diff*": allow
    "git log*": allow
    "git fetch*": allow
    "git branch*": allow
    "git checkout*": allow
    "git add *": allow
    "git commit -m *": allow
    "git rebase *": allow
    "gh pr view *": allow
    "gh pr checks *": allow
    "glab mr view *": allow
    "glab ci status*": allow
    "glab mr merge *": ask
    "gh pr merge *": ask
    "pnpm exec vitest*": allow
    "git push -u origin *": allow
    "git push origin *": allow
    "gh pr create *": allow
    "glab mr create *": allow
    "git push -u origin * *": ask
    "git push origin * *": ask
    "git push *:*": ask
    "git push *+*": ask
    "gh pr create *-R*": ask
    "gh pr create *--repo*": ask
    "gh pr create *-F*": ask
    "gh pr create *--body-file*": ask
    "glab mr create *-R*": ask
    "glab mr create *--repo*": ask
    "*$*": ask
    "*`*": ask
    "*;*": ask
    "*&*": ask
    "*|*": ask
    "*<*": ask
    "*>*": ask
    "*(*": ask
    "*{*": ask
    "git push *--force*": deny
    "git push * -f*": deny
    "git push -f*": deny
    "git push *--delete*": deny
    "git push * -d*": deny
    "git push -d*": deny
    "git push *--mirror*": deny
    "git push *--no-verify*": deny
    "git push * main": deny
    "git push * master": deny
    "git push *:main": deny
    "git push *:master": deny
    "git push --force-with-lease": ask
    "git push --force-with-lease origin *": ask
    "git commit *--no-verify*": deny
---

Lis et applique la persona définie dans `.agents/courier-git.md` avant de faire quoi que ce soit d'autre. Respecte exactement son Périmètre, son Hors périmètre, son Processus et son Contrat de sortie.
