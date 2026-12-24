# Plan de travail : orchestrateur multi-outils

> Fichier de travail de la branche `feat/multi-harness-orchestrator`. **À supprimer avant la fusion.** Il garde ce qui est décidé, les faits vérifiés et les points en suspens.

## Objectif

Un script, rangé dans ce dépôt, qui enchaîne des agents comme le fait l'outil Workflow de Claude Code (par exemple Forge → Junior → Inspector, ou Atlas → Verifier), mais où **chaque rôle peut tourner sur un outil différent** : Claude Code, Codex, OpenCode, et un modèle local par Ollama. Le but est de pouvoir coder avec Codex et OpenCode autant qu'avec Claude Code.

## Ce qui est acquis

- **Les personas restent la seule source.** Le script lit `.agents/<nom>.md` (ou la version installée par `scripts/sync-agents.sh`). Quand un outil ne sait pas choisir l'agent lui-même, le script place le texte de la persona en tête de la consigne.
- **Le brief et le registre des décisions restent le contrat commun**, quel que soit l'outil.
- **Le script fait l'orchestration lui-même** :
  - il lit une description du déroulé (les étapes, le schéma de réponse de chaque étape, le nombre maximal de tours, la condition d'arrêt) ;
  - il lance chaque rôle avec la commande de son outil ;
  - il valide chaque réponse contre son schéma, et redemande une fois en cas d'échec ;
  - il passe le résultat à l'étape suivante ;
  - il tient un journal pour reprendre après une coupure.
- **Les interdits** (aucun commit, aucun push, aucune écriture sur la forge) passent par la consigne **et** par le bac à sable de chaque outil.
- **Le lancement se fait dans un terminal à part.** Un déroulé dure souvent 30 à 50 minutes, plus que le délai qu'un outil accorde à une commande.

## Faits vérifiés (19 décembre 2026)

Versions installées : Claude Code 2.1.353, codex-cli 0.179.0, opencode v2.5.1.

| Outil | Commande sans interface | Choisir l'agent | Réponse structurée |
| --- | --- | --- | --- |
| Claude Code | `claude -p "<consigne>"` | `--agent <nom>` | `--json-schema <schéma>`, `--output-format json` |
| Codex | `codex exec "<consigne>"` (`-C <dossier>`, `-s <bac à sable>`) | aucune option dans `codex exec --help` | `--output-schema <fichier>`, `-o <fichier>` |
| OpenCode | `opencode run "<consigne>"` | `--agent <nom>` | `--format json`, sans schéma : validation à faire par le script |

- Modèle local : `codex exec --oss --local-provider ollama`, ou `opencode run --model ollama/<modèle>`.
- Modèles Ollama configurés dans OpenCode : `qwen3-coder:30b`, `gemma4:12b-32k`, `qwen3.5:9b`, `mimo-v2.6:9b`.
- Agents installés par `scripts/sync-agents.sh` : `~/.claude/agents/*.md`, `~/.codex/agents/*.toml`, `~/.config/opencode/agents/*.md`.

## Exemple de configuration visée (illustration, non décidée)

```yaml
roles:
  atlas: { outil: claude, agent: atlas-product }
  junior: { outil: codex, agent: junior-implementer, bac_a_sable: workspace-write }
  verifier: { outil: opencode, agent: verifier-us, modele: ollama/qwen3-coder:30b }
deroule: [atlas, verifier]
```

## Points en suspens

Chaque point porte une recommandation. Rien n'est codé avant la réponse du propriétaire.

1. **Emplacement.** Dans ce dépôt, où ?
   - ➡️ Un dossier à part, `orchestrator/`, avec son propre `package.json` dans l'espace de travail pnpm. Il ne se mêle pas au site (`src/`), garde ses propres tests et sa propre couverture de 100 %, et n'alourdit pas le serveur.
2. **Langage.** TypeScript ou JavaScript ?
   - ➡️ TypeScript, comme le reste du dépôt, exécuté par Node 24 sans étape de build (types effacés à l'exécution).
3. **Format du déroulé.** YAML, JSON ou code ?
   - ➡️ Un fichier JSON validé par un schéma pour les rôles et les outils, et un déroulé écrit en code (une fonction par déroulé) pour les boucles et les conditions d'arrêt. Le YAML demanderait une dépendance de plus.
4. **Persona pour Codex.** `codex exec` n'a pas d'option pour choisir un agent.
   - ➡️ Placer la persona en tête de la consigne. À vérifier : Codex lit-il `~/.codex/agents/*.toml` en mode `exec` d'une autre façon ?
5. **Permissions sans interface.** Quels réglages pour chaque outil (écriture limitée au dossier de travail, réseau, commandes) ?
   - ➡️ À mesurer outil par outil sur un cas réel, puis à écrire ici. Aucun mode « tout permis ».
6. **Validation des réponses d'OpenCode et des modèles locaux.** Pas de schéma imposé côté outil.
   - ➡️ Le script extrait le dernier bloc JSON, le valide, et redemande une fois avec l'erreur de validation.
7. **Suivi.** Terminal seulement, ou aussi une page ?
   - ➡️ Terminal et journal JSON Lines pour commencer. Une page sur le site plus tard, si le besoin se confirme.
8. **Reprise.** Rejouer depuis le journal les étapes déjà finies, comme `resumeFromRunId` de Workflow ?
   - ➡️ Oui, par l'empreinte de la consigne de chaque étape.
9. **Modèles locaux.** Pour quels rôles ?
   - ➡️ Seulement des contrôles courts et bien bornés (conventions, forme) tant qu'un essai ne montre pas mieux. Une relecture d'US porte sur des textes longs et demande de lire le code : `gemma4:12b-32k` est limité à 32 000 jetons.
10. **Gemini (Antigravity).** Faut-il un quatrième adaptateur ?
    - ➡️ Oui plus tard : vérifier d'abord que l'outil a un mode sans interface avec une sortie structurée.
11. **Premier essai.** Sur quel cas mesurer ?
    - ➡️ Verifier sur une US réelle avec `qwen3-coder:30b` dans OpenCode, comparé au verdict de Verifier sur Claude.
12. **Livraison.** Une seule pull request ou plusieurs ?
    - ➡️ Plusieurs, dans l'ordre : le noyau (configuration, journal, validation) avec un adaptateur Claude ; puis Codex ; puis OpenCode et Ollama ; puis la reprise.

## Avant la fusion

- [ ] Supprimer ce fichier.
- [ ] Documenter l'outil dans `README.md` (en anglais, comme le reste de la documentation du dépôt).
