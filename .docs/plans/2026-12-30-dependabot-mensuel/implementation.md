# Proposer les mises à jour Dependabot une fois par mois

> US : #132
> Forge · 2026-12-30 · feat/136-dependabot-mensuel (tâche #136)

Un point ouvert, non bloquant : la montée de version de Semgrep (voir « Points ouverts »). Le code peut être écrit sans réponse.

Les chemins sont relatifs à `.agents/skills/ingenierie/`. Seuls quatre fichiers changent, en plus de ce plan.

## Étapes

### Étape 1 — Passer le modèle Node à un rythme mensuel

- Fichier : `convention-project-setup/references/github/dependabot.yml` (modifié)
- Changement :
  - Ligne 1, remplacer `Mises à jour hebdomadaires.` par `Mises à jour mensuelles.`. Le reste de l'en-tête ne change pas.
  - Remplacer `interval: weekly` par `interval: monthly` aux deux endroits (`npm` et `github-actions`).
  - Après la ligne 3 de l'en-tête, ajouter :

    ```yaml
    # Les correctifs de sécurité des dépendances n'attendent pas cette échéance : ils s'activent sur le dépôt, pas ici.
    # Exception : une action épinglée sur un SHA n'a pas d'alerte, son correctif suit le rythme mensuel.
    ```

  - Ne pas toucher à `cooldown`, `open-pull-requests-limit`, `groups` ni `commit-message`.
- Vérification : la recherche de `weekly|hebdomadaire` dans le fichier ne donne rien ; `interval: monthly` et `default-days: 7` y figurent deux fois chacun ; `open-pull-requests-limit: 5` et `minor-and-patch` sont toujours là.

### Étape 2 — Passer le modèle Rust à un rythme mensuel

- Fichier : `convention-rust-setup/references/github/dependabot.yml` (modifié)
- Changement :
  - Ligne 1, remplacer `Weekly updates.` par `Monthly updates.`.
  - Remplacer `interval: weekly` par `interval: monthly` aux deux endroits (`cargo` et `github-actions`).
  - Après la ligne 2 de l'en-tête, ajouter :

    ```yaml
    # Dependency security fixes do not wait for this schedule: they are enabled on the repository, not here.
    # Exception: an action pinned to a SHA gets no alert, so its fix follows the monthly schedule.
    ```

  - Ne pas toucher aux autres réglages.
- Vérification : la même qu'à l'étape 1.

### Étape 3 — Préciser l'étape 9 du skill Node

- Fichier : `convention-project-setup/SKILL.md`, étape 9 seulement (modifié)
- Changement : remplacer ce passage

  ```markdown
  pour les mises à jour automatiques. Ce fichier n'active pas les alertes de sécurité, réglées dépôt par dépôt : `gh api -X PUT repos/<owner>/<repo>/vulnerability-alerts`, puis `gh api -X PUT repos/<owner>/<repo>/automated-security-fixes` pour les pull requests de correctif.
  ```

  par

  ```markdown
  pour les mises à jour courantes, proposées une fois par mois. Ce fichier n'active ni les alertes ni les correctifs de sécurité des dépendances, qui n'attendent pas cette échéance et se règlent dépôt par dépôt : `gh api -X PUT repos/<owner>/<repo>/vulnerability-alerts` pour les alertes, puis `gh api -X PUT repos/<owner>/<repo>/automated-security-fixes` pour les pull requests de correctif.
  ```

  Juste après la consigne d'épinglage (avant « Les références gardent des tags »), ajouter :

  ```markdown
  Dependabot ne crée pas d'alerte pour une action épinglée sur un SHA : son correctif arrive avec la mise à jour mensuelle ; si un avis de sécurité la vise, la monter à la main sans attendre.
  ```

  La phrase suivante (« Ne pas les activer par défaut sur le compte… ») reste telle quelle. Le paragraphe reste sur une seule ligne.
- Vérification : le diff du fichier ne porte que sur la ligne de l'étape 9 ; `pnpm run check:content` passe.

### Étape 4 — Lever l'ambiguïté de l'étape 9 du skill Rust

- Fichier : `convention-rust-setup/SKILL.md`, étape 9 seulement (modifié)
- Changement : remplacer

  ```markdown
  Activer les alertes Dependabot du dépôt (même étape).
  ```

  par

  ```markdown
  Dependabot propose les mises à jour courantes une fois par mois. Activer sur le dépôt ses alertes, puis les correctifs de sécurité des dépendances, qui n'attendent pas cette échéance : `gh api -X PUT repos/<owner>/<repo>/vulnerability-alerts`, puis `gh api -X PUT repos/<owner>/<repo>/automated-security-fixes`.
  ```

  Juste après la consigne d'épinglage, ajouter :

  ```markdown
  Dependabot ne crée pas d'alerte pour une action épinglée sur un SHA : son correctif arrive avec la mise à jour mensuelle ; si un avis de sécurité la vise, la monter à la main sans attendre.
  ```

- Vérification : le diff du fichier ne porte que sur la ligne de l'étape 9 ; `pnpm run check:content` passe.

### Étape 5 — Vérifier l'ensemble

- Fichiers : aucun
- Vérification :
  - `make check` passe.
  - Relire les deux `dependabot.yml` en entier. Prettier ignore `*.yml` et `*.md` (`.prettierignore`) : `make check` ne contrôle ni leur format ni leur contenu.
  - `git diff --stat origin/master` ne montre que les quatre fichiers et ce plan.
- Non fait ici, à signaler au propriétaire : l'essai sur un dépôt GitHub. Au premier dépôt installé, vérifier que l'onglet Dependabot (Insights, Dependency graph) ne montre pas d'erreur de configuration, que `gh api -i repos/<owner>/<repo>/vulnerability-alerts` répond 204 et que `gh api repos/<owner>/<repo>/automated-security-fixes` indique les correctifs activés.

## Tests

Aucun test automatisé à ajouter : la tâche ne change que des modèles et des textes, sans code dans `src/`. `check:content` couvre la cohérence et la taille des skills.

## Risques

- Faille dans une action épinglée sur un SHA — ni alerte ni pull request de sécurité, et l'attente peut dépasser un mois. Les skills demandent de la monter à la main dès qu'un avis la vise.
- Conflit avec #143 — cette tâche modifie l'étape 8 du même `SKILL.md`, sur la ligne juste au-dessus de l'étape 9. Git peut signaler un conflit sur ces lignes voisines. À la mise à jour de la seconde branche, garder l'étape 8 de #143 et l'étape 9 de #136.
- Correctif de sécurité publié depuis moins de 7 jours — la pull request arrive, mais l'installation peut la refuser. L'exception existe déjà (`references/install.md` côté Node, étape 6 côté Rust) et la US l'accepte.
- Modèle refusé par Dependabot — peu probable, `monthly` est une valeur documentée, mais non vérifié sur un vrai dépôt.

## Décisions

- Quel jour du mois ? Aucun réglage : `monthly` tourne le premier jour de chaque mois. Source : fait, [référence des options Dependabot](https://docs.github.com/en/code-security/dependabot/working-with-dependabot/dependabot-options-reference).
- Le rythme mensuel retarde-t-il les correctifs de sécurité ? Non pour les dépendances : `schedule` est marqué « Version updates only », et un correctif part d'une alerte. Oui pour les actions épinglées sur un SHA, ce que l'étape 9 impose : Dependabot ne crée pas d'alerte pour elles, donc pas de pull request de correctif. Leur correctif attend la mise à jour mensuelle, `cooldown` compris. Le rythme `monthly`, demandé par la US, est gardé et l'exception est écrite dans les skills et les modèles. Source : fait, même référence, [usage sécurisé des actions](https://docs.github.com/en/actions/reference/security/secure-use), [alertes Dependabot](https://docs.github.com/en/code-security/dependabot/dependabot-alerts/about-dependabot-alerts) et [présentation des correctifs de sécurité](https://docs.github.com/en/code-security/dependabot/dependabot-security-updates/about-dependabot-security-updates).
- Le délai de 7 jours et la limite de 5 les freinent-ils ? Non : le `cooldown` ne vaut que pour les versions courantes, et les correctifs ont leur propre limite, fixée à 10. Source : fait, même référence.
- Faut-il garder `cooldown` explicite ? Oui : sans lui, Dependabot n'attend que 3 jours. Source : fait, même référence.
- Les deux commandes existent-elles toujours ? Oui, et `vulnerability-alerts` active aussi le graphe de dépendances, d'où l'ordre. Source : fait, [API REST des dépôts](https://docs.github.com/en/rest/repos/repos).
- Skill Rust : nommer les commandes ou renvoyer au skill Node ? Les nommer : « même étape » suit une phrase sur le DAST, et le renvoi était ambigu. Source : hypothèse, l'issue permet les deux.
- Ajouter une limite et un groupe aux actions GitHub ? Non : l'issue demande de conserver l'existant, et la limite par défaut est déjà de 5. Source : fait, issue #136 et référence des options.

## Points ouverts

- **Version de Semgrep** (non bloquant) : `../2026-12-30-controles-securite-poste-ci/architecture.md` renvoie à « l'US sur Dependabot » le choix de qui la monte et à quel rythme. Ni #132 ni #136 ne le reprennent. Recommandation : ne rien ajouter ici et trancher avec #130, qui introduit Semgrep par Compose.

## Hors plan

- `.github/dependabot.yml` et le `README.md` de ce dépôt, qui restent hebdomadaires : la US exclut les projets déjà installés.
- Les étapes 8 et 14 de `convention-project-setup/SKILL.md`, traitées par #143.
