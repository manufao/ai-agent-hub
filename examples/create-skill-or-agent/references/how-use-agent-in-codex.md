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

`name`, `description` et `developer_instructions` sont obligatoires. `name` identifie l'agent ; nommer le fichier comme lui est une convention.

Emplacement : `.codex/agents/<nom>.toml` (projet) ou `~/.codex/agents/<nom>.toml` (global).

## Champs optionnels

- `model`, `model_reasoning_effort` (les niveaux disponibles dépendent du modèle), `model_reasoning_summary`, `model_verbosity` : sans eux, l'agent hérite du parent
- Pour réduire ce que l'agent peut faire : `features.shell_tool`, `features.apps`, `features.plugins`, `features.memories`, `features.request_permissions_tool` à `false`, `skills.config` pour désactiver un skill

Un fichier d'agent ne peut pas modifier les permissions ni les connexions de la session : `sandbox_mode`, `approval_policy`, `model_provider` et `mcp_servers` placés dedans ne remplacent pas la configuration du parent. Ils se règlent sur la session parente.

## Utilisation

Codex ne délègue pas automatiquement comme Claude Code : `description` est un guide pour l'humain et pour les consignes qui nomment l'agent, pas un critère de sélection automatique. Les versions locales de Codex lancent un agent sur demande directe, ou quand un `AGENTS.md` ou un skill applicable le demande : *« Demande à `atlas-product` de rédiger la User Story de cette demande »*. La délégation proactive (niveau « Ultra ») est documentée pour ChatGPT, pas pour Codex en local. `/subagents` dans le CLI liste les agents en cours.

Source — vérifier les noms de champs actuels avant de s'y fier : https://learn.chatgpt.com/docs/agent-configuration/subagents (l'ancienne adresse `developers.openai.com/codex/subagents` y redirige)

## Commandes de livraison

Le fichier d'un agent Codex ne peut pas changer ses permissions de commandes : les règles (`prefix_rule`, dans `~/.codex/rules/*.rules`) valent pour tous les agents. `.codex/rules/delivery.rules` impose donc une confirmation (`decision = "prompt"`) avant `git push`, `gh pr create` (et son alias `gh pr new`) et `glab mr create` (`glab mr new`), pour tous les agents, courier-git compris. Une règle ne compare que le début de la commande, sans joker au milieu : les formes qui cachent une livraison demandent donc aussi confirmation dans leur ensemble, soit tout `git` précédé d'une option globale (`git -C . push`), tout `gh` ou `glab` avec `-R` avant la sous-commande, et toute commande lancée par un intermédiaire (`pnpm exec`, `npx`, `env`, `xargs`…). C'est un garde-fou, pas un bac à sable : un script maison qui pousse n'est pas reconnu. `scripts/sync-agents.sh codex` le copie dans `~/.codex/rules/` sans toucher aux autres fichiers (dont `default.rules`). Pour tester une commande : `codex execpolicy check --rules .codex/rules/delivery.rules git push`.

Désactiver le shell des agents qui n'en ont pas besoin (`[features] shell_tool = false`) n'est pas fait : Codex lit et cherche dans le code par le shell, l'agent ne pourrait plus rien lire.
