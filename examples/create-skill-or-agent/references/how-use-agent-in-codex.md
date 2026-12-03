# Utiliser un agent canonique avec Codex CLI

Comment transformer un persona canonique (`.agents/<nom>.md`) en agent personnalisé Codex CLI **sans en copier le contenu**.

## Pourquoi ne pas dupliquer

Le TOML n'a pas de syntaxe d'inclusion de fichier, mais Codex peut lire les fichiers du dépôt : `developer_instructions` peut se limiter à une consigne de lecture du fichier canonique, au lieu d'en maintenir une copie.

`name` et `description` restent écrits en clair : ils permettent d'invoquer l'agent par son nom et indiquent à Codex quand il est pertinent, avant toute lecture de fichier.

## Étapes

```toml
name = "atlas-product"
description = "Product Owner : transforme une idée ou une demande en User Stories exploitables"

developer_instructions = """
Lis et applique la persona définie dans .agents/atlas-product.md avant de faire quoi que ce soit d'autre. Respecte exactement son Périmètre, son Hors périmètre, son Processus et son Contrat de sortie.
"""
```

Emplacement : `.codex/agents/<nom>.toml` (projet) ou `~/.codex/agents/<nom>.toml` (global).

## Utilisation

Codex ne délègue pas automatiquement comme Claude Code. On invoque l'agent explicitement par son `name`, dans un prompt ou dans `AGENTS.md` : *« Demande à `atlas-product` de rédiger la User Story de cette demande »*.

Source — vérifier les noms de champs actuels avant de s'y fier : https://developers.openai.com/codex/subagents

## Commandes de livraison

Le fichier d'un agent Codex ne peut pas changer ses permissions de commandes : les règles (`prefix_rule`, dans `~/.codex/rules/*.rules`) valent pour tous les agents. `.codex/rules/delivery.rules` impose donc une confirmation (`decision = "prompt"`) avant `git push`, `gh pr create` (et son alias `gh pr new`) et `glab mr create` (`glab mr new`), pour tous les agents, courier-git compris. Une règle ne compare que le début de la commande, sans joker au milieu : les formes qui cachent une livraison demandent donc aussi confirmation dans leur ensemble, soit tout `git` précédé d'une option globale (`git -C . push`), tout `gh` ou `glab` avec `-R` avant la sous-commande, et toute commande lancée par un intermédiaire (`pnpm exec`, `npx`, `env`, `xargs`…). C'est un garde-fou, pas un bac à sable : un script maison qui pousse n'est pas reconnu. `scripts/sync-agents.sh codex` le copie dans `~/.codex/rules/` sans toucher aux autres fichiers (dont `default.rules`). Pour tester une commande : `codex execpolicy check --rules .codex/rules/delivery.rules git push`.

Désactiver le shell des agents qui n'en ont pas besoin (`[features] shell_tool = false`) n'est pas fait : Codex lit et cherche dans le code par le shell, l'agent ne pourrait plus rien lire.
