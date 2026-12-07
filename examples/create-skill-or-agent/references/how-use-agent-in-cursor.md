# Utiliser un agent canonique avec Cursor

Cursor propose deux mécanismes pour packager un persona réutilisable, qui ne se comportent pas pareil :

| Mise en place | Fichier | Contexte isolé | Utilisation automatique | Déclenchée par |
|---|---|---|---|---|
| Subagent | `.cursor/agents/<nom>.md` | oui | oui, via `description` | Cursor, `/<nom>` ou une mention dans le prompt |
| Règle | `.cursor/rules/<nom>.mdc` | non : injectée dans l'agent courant | oui (« Apply Intelligently ») ou par `globs` | l'agent, ou `@<nom>` dans le chat |

Ce dépôt utilise les règles (voir plus bas). Les subagents sont l'alternative quand on veut un contexte isolé.

## Subagent

Même format que Claude Code : Markdown avec frontmatter `name` (facultatif, repris du nom du fichier), `description`, `model` (`inherit` ou un identifiant de modèle), `readonly` (aucune modification de fichier) et `is_background` (n'attend pas la fin). Le corps peut se limiter à lire le fichier canonique, comme pour Claude Code.

Emplacement : `.cursor/agents/<nom>.md` (projet) ou `~/.cursor/agents/<nom>.md` (personnel). Cursor lit aussi `.claude/agents/` et `~/.claude/agents/` : un wrapper Claude Code y est repris tel quel. En cas de nom en double, `.cursor/` l'emporte. Le CLI `cursor-agent` et les Cloud Agents ne lisent que `.cursor/agents/` du projet, pas les dossiers personnels.

## Règle : pourquoi ne pas dupliquer

Les règles `.mdc` de Cursor supportent la mention `@fichier`, qui indique à l'agent où lire : le contenu du fichier n'est pas inséré dans le prompt, l'agent l'ouvre avec ses outils quand il en a besoin. La règle ne peut donc pas diverger de sa source, mais ce qui doit toujours être dans le contexte doit être écrit dans le corps de la règle.

`description` doit rester écrite en clair : c'est ce que l'agent de Cursor lit pour décider si la règle est pertinente, avant de lire quoi que ce soit.

## Étapes

1. Frontmatter :

   ```yaml
   ---
   description: "Product Owner : transforme une idée ou une demande en User Stories exploitables"
   alwaysApply: false
   ---
   ```

   Ne pas renseigner `globs` sauf si le persona ne doit s'appliquer qu'à certains fichiers. `alwaysApply: true` chargerait le persona dans toutes les conversations : à éviter.

2. Corps : référencer le fichier canonique plutôt que de le coller :

   ```markdown
   @../../.agents/atlas-product.md

   Applique la persona ci-dessus telle quelle : son Périmètre, son Hors périmètre, son Processus et son Contrat de sortie.
   ```

3. Emplacement : `.cursor/rules/<nom>.mdc`. Un simple `.md` dans ce dossier est ignoré (pas de frontmatter).

## Utilisation

- **Apply Intelligently** (`alwaysApply: false`, `description` sans `globs`) : Cursor lit `description` et décide seul de charger la règle
- **Apply Manually** (ni `description` ni `globs`) : mention explicite `@<nom>` dans le chat

## Différence avec Claude Code et Codex

Une règle Cursor injecte du contenu dans le contexte de l'agent *courant* : elle ne s'exécute pas dans une fenêtre de contexte isolée comme un subagent Claude Code, un agent Codex ou un subagent Cursor.

Source — vérifier les noms de champs actuels avant de s'y fier : https://cursor.com/docs/subagents et https://cursor.com/docs/context/rules. Ces adresses redirigent aujourd'hui vers `docs.grok.com/build/agents-window/…`, une documentation « Grok Build » qui décrit les mêmes formats `.cursor/` : vérifier que la page correspond bien à l'outil utilisé.

## Commandes de livraison

Une règle s'exécute dans l'agent courant : Cursor ne peut pas réserver une commande à un agent. `.cursor/hooks.json` déclare un hook `beforeShellExecution` dont le `matcher` le déclenche sur `git … push`, `gh … pr create|new` et `glab … mr create|new`, y compris derrière une option globale (`git -C . push`) ou un lanceur (`pnpm exec git push`) ; son script (`.agents/hooks/ask-delivery.sh`) demande toujours confirmation. Le matcher est large : un message de commit qui contient « push » demande aussi confirmation. `failClosed: true` bloque la commande si le script ne peut pas s'exécuter (clone déplacé), au lieu de la laisser passer.

`scripts/sync-agents.sh cursor <projet>` l'ajoute aux hooks utilisateur (`~/.cursor/hooks.json`), valables dans tous les projets sans toucher à leurs fichiers versionnés, avec le chemin absolu du script entre guillemets. Les autres hooks sont conservés ; une version précédente de ce hook (ancien clone, ancien matcher) est remplacée.
