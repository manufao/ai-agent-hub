# Utiliser un agent canonique avec Claude Code

Comment transformer un persona canonique (`.agents/<nom>.md`) en subagent Claude Code **sans en copier le contenu**.

## Pourquoi ne pas dupliquer

Claude Code n'a pas de syntaxe d'inclusion pour le corps d'un subagent. Mais l'agent dispose de l'outil `Read` : le wrapper peut donc simplement lui demander de lire lui-même le fichier canonique, au lieu d'en maintenir une copie.

Seuls `description` (et `name`) doivent être écrits en clair dans le wrapper : c'est le seul signal que Claude utilise pour décider de déléguer automatiquement à cet agent, avant d'avoir lu le moindre fichier.

## Étapes

1. Frontmatter YAML, avec une `description` explicite :

   ```yaml
   ---
   name: atlas-product
   description: "Product Owner : transforme une idée ou une demande en User Stories exploitables."
   tools: Read, Grep, Glob, Skill
   model: inherit
   ---
   ```

   Mettre `description` entre guillemets dès qu'elle contient un deux-points, sinon le YAML est invalide.

   Ajouter `Skill` à `tools` dès que la persona cite des skills (section « Skills associés ») : sans cet outil, l'agent ne peut pas les charger et applique ses propres règles à la place.

   `tools` est une liste blanche : les outils web et les serveurs MCP n'y sont pas hérités. Un agent qui s'appuie sur des bibliothèques, des frameworks ou des services y ajoute `WebSearch`, `WebFetch` et `mcp__context7__*` (tous les outils du serveur Context7), sinon il ne peut que se fier à ses connaissances, parfois dépassées.

   Claude Code n'exige pas que `name` soit identique au nom du fichier, mais c'est la convention de ce dépôt. Une faute de frappe dans un nom de champ (camelCase, comme `maxTurns`) n'est pas signalée : le champ est ignoré, et `claude --debug` liste ceux qu'il n'a pas reconnus.

2. Corps : une seule ligne qui pointe vers le fichier canonique, rien de plus :

   ```markdown
   Lis et applique la persona définie dans `.agents/atlas-product.md`. Respecte exactement son Périmètre, son Hors périmètre, son Processus et son Contrat de sortie.
   ```

3. Emplacement : `.claude/agents/<nom>.md` (partagé avec l'équipe via git) ou `~/.claude/agents/<nom>.md` (personnel). Si deux agents ont le même nom, le plus prioritaire gagne : réglages gérés par l'organisation, puis option `--agents`, puis le projet, puis le dossier personnel.

## Autres champs du frontmatter

Seuls `name` et `description` sont obligatoires. Les autres champs utiles : `disallowedTools`, `permissionMode`, `maxTurns`, `isolation: worktree` (copie isolée du dépôt), `memory` (`user`, `project` ou `local`), `color`, `mcpServers`, `hooks`.

`skills` précharge le contenu complet des skills listés dans le contexte de l'agent au démarrage. Ce n'est pas la même chose que `Skill` dans `tools` : sans `skills`, l'agent peut quand même découvrir et appeler les skills disponibles, à condition d'avoir l'outil `Skill`.

## Trois mises en place possibles

| Mise en place | Fichiers | Contexte isolé | Délégation automatique | Déclenchée par |
|---|---|---|---|---|
| Persona seul | `.agents/<nom>.md` | sans objet | non : inerte tant que rien ne le référence | rien |
| Subagent (ce guide) | `.claude/agents/<nom>.md` → persona | oui | oui, via `description` | Claude, `@agent-<nom>` ou « Utilise l'agent `<nom>` » |
| Skill qui pointe vers le persona | `.claude/skills/<nom>/SKILL.md` → persona | seulement avec `context: fork` (et `agent:` pour choisir l'agent) | oui, via la `description` du skill | Claude, ou `/<nom>` tapé par un humain |

Le subagent et le skill ne s'excluent pas : les deux peuvent viser le même persona, pour avoir une commande tapée à la main et une délégation automatique sans dupliquer le persona.

## Utilisation

- Claude peut déléguer automatiquement en lisant `description`
- Ou invocation explicite : « Utilise l'agent `atlas-product` pour… », ou `@agent-atlas-product` dans la saisie, qui garantit la délégation
- Ou toute une session sous cet agent : `claude --agent atlas-product`, ou `"agent": "atlas-product"` dans `.claude/settings.json`
- Au démarrage, l'agent lit d'abord le fichier canonique, puis l'applique : un appel d'outil de plus, mais le persona ne diverge jamais entre le wrapper et la source

## Modèle et effort par agent

Le frontmatter accepte `model` (alias `sonnet`, `opus`, `haiku`, `fable`, identifiant complet comme `claude-opus-5-5`, ou `inherit`) et `effort` (`low`, `medium`, `high`, `xhigh`, `max`). Les niveaux d'effort dépendent du modèle : Haiku n'en a pas, donc le champ est omis pour lui (aucun agent n'en utilise plus ici). Ordre de priorité du modèle : le paramètre passé à l'appel, puis le frontmatter, puis `CLAUDE_CODE_SUBAGENT_MODEL`, puis le modèle de la conversation.

| Agents | Modèle | Effort | Raison |
|---|---|---|---|
| Blueprint | `opus` | `xhigh` | Définir la structure du projet : décision coûteuse à défaire, appelée rarement et seule |
| Inspector | `opus` | `xhigh` | Trouver des bugs, des régressions et des failles : un défaut manqué en revue coûte bien plus cher qu'une revue plus longue |
| Atlas, Forge, Palette | `opus` | `medium` | Cadrer le besoin en User Stories, produire un plan que Junior exécutera sans l'interpréter, choisir une direction visuelle propre au sujet |
| Specimen, Refactor | `sonnet` | `high` | Cas limites et régressions à imaginer, dépendances à comprendre pour un refactoring peu risqué |
| Verifier, Slice, Pulse, Gatekeeper, Courier, Scribe | `sonnet` | `medium` | Jugement sur des critères définis, ou tâches à plusieurs règles à respecter (conventions de projet, forge, affirmations vérifiées dans le code) |
| Junior, Styx | `sonnet` | `low` | Exécuter un plan précis, publier un texte déjà validé avec des commandes connues |

Pour vérifier ce qui tourne : `/tasks` affiche le modèle et l'effort de chaque sous-agent, `/effort` celui de la session. Un sous-agent reprend la réflexion étendue de la conversation : il n'existe pas de réglage de réflexion par agent. Blueprint tourne en session principale : on fixe aussi son effort au lancement (`claude --agent blueprint-architect --effort xhigh`), car la documentation ne dit pas que celui du frontmatter s'y applique.

Source — vérifier les noms de champs actuels avant de s'y fier : https://code.claude.com/docs/en/sub-agents

## Commandes de livraison réservées à courier-git

Seul courier-git pousse et ouvre les pull requests. Une règle de permission (`Bash(git push:*)`) vaudrait pour toute la session, agents compris : l'autorisation est donc portée par un hook déclaré dans l'en-tête de courier-git, qui ne s'exécute que pendant que cet agent travaille :

```yaml
hooks:
  PreToolUse:
    - matcher: Bash
      hooks:
        - type: command
          command: node "$CLAUDE_PROJECT_DIR/.agents/hooks/allow-delivery.ts"
```

Le script (TypeScript exécuté directement par Node 24, testé par `allow-delivery.spec.ts`) autorise sans confirmation une liste fermée de commandes, ce que le classifieur du mode auto refuse sinon à un sous-agent :

- `git push [-u|--set-upstream] origin <branche>`, jamais vers `main` ou `master`
- `gh pr create` avec `--base`, `--head`, `--title`, `--body`, `--draft`, `--fill` (et leurs formes courtes)
- `glab mr create` avec `--title`, `--description`, `--target-branch`, `--source-branch`, `--yes`, `--draft`, `--fill`, `--squash-before-merge`, `--remove-source-branch`

Il découpe la commande en mots selon une grammaire stricte : mots en caractères sûrs, ou textes entre guillemets sans `$`, accent grave, barre oblique inverse ni `!`, chacun formant un mot entier. Tout le reste (autre option, abréviation, push forcé, suppression, `--no-verify`, autre remote, `--repo`, `-F`, commande enchaînée ou substitution) ne reçoit aucune décision : les permissions habituelles s'appliquent. Les autres agents et la session principale n'ont pas ce hook. `scripts/sync-agents.sh claude-code` remplace `$CLAUDE_PROJECT_DIR` par le chemin absolu de ce dépôt.
