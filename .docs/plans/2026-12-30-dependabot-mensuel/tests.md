# Tests : mises à jour Dependabot mensuelles

> US : #132
> Specimen · 2026-12-30 · feat/136-dependabot-mensuel (tâche #136)

Les chemins sont relatifs à `.agents/skills/ingenierie/`. Les étapes citées sont celles de `implementation.md`.

## Stratégie

- La tâche ne change que deux modèles YAML et deux lignes de texte, sans code dans `src/`. Aucun test Vitest ni e2e n'est ajouté au dépôt.
- Les contrôles C1 à C5 lisent les vrais fichiers du dépôt, sans mock. Ils se lancent une fois, pendant le développement, et ne sont pas versionnés. Un script temporaire va hors du dépôt.
- YAML : le lire avec `ruby -ryaml` (`/usr/bin/ruby`), sans dépendance à ajouter.
- Le seul e2e est un dépôt GitHub d'essai (M1). Il n'est pas fait ici.
- `make check` ne prouve aucun critère de la tâche : Prettier ignore `*.yml` et `*.md`, et `check:content` ne lit pas les modèles.

## Couverture des critères

| Critère | Niveau | Contrôles | Étape |
|---|---|---|---|
| Rythme mensuel pour les dépendances et les actions, en-têtes compris | données réelles | C1, C3 | 1, 2 |
| `cooldown` de 7 jours sur chaque écosystème, une version de 3 jours n'est pas proposée | données réelles | C1 | 1, 2 |
| Les deux skills activent alertes et correctifs, commandes sans ambiguïté | données réelles | C4 | 3, 4 |
| Limite de 5 et groupe mineurs et correctifs conservés | données réelles | C1, C2 | 1, 2 |
| Aucun réglage ne limite les correctifs de sécurité à l'échéance (exception écrite : actions épinglées sur un SHA) | données réelles | C1, C3, C4 | 1 à 4 |
| Pas de régression hors du périmètre | diff et `make check` | C2, C5, C6 | 1 à 5 |
| Dependabot accepte le fichier, alertes et correctifs activés | e2e manuel | M1 (non fait) | 5 |

## Contrôles

### C1 : réglages des deux modèles (étapes 1 et 2)

Charger `convention-project-setup/references/github/dependabot.yml` et `convention-rust-setup/references/github/dependabot.yml`.

- Nominal :
  - `version` vaut 2.
  - Exactement deux entrées : `npm` et `github-actions` pour Node, `cargo` et `github-actions` pour Rust.
  - Sur chacune des quatre entrées, `schedule` vaut exactement `interval: monthly` et `cooldown` vaut exactement `default-days: 7`.
  - Sur `npm` et `cargo`, `open-pull-requests-limit` vaut 5 et `groups.minor-and-patch.update-types` vaut `[minor, patch]`.
- Cas d'erreur :
  - Le fichier ne se charge pas : échec.
  - Une entrée porte `ignore`, `allow` ou `target-branch`, ou un groupe porte `applies-to` : échec. `ignore` et `allow` touchent aussi les correctifs de sécurité.
- Limite : `github-actions` n'a ni limite ni groupe, et ne doit pas en gagner.

### C2 : seul le rythme a changé (étapes 1 et 2)

- Charger chaque modèle tel qu'il est au point de départ de la branche (`git merge-base origin/master HEAD`, puis `git show <commit>:<fichier>`).
- Y remplacer `weekly` par `monthly` : la structure obtenue est égale à celle du fichier modifié.
- Protège ce que C1 ne nomme pas : `directory`, préfixes de `commit-message`, ordre des entrées.

### C3 : commentaires des modèles (étapes 1 et 2)

- Ni `weekly` ni `hebdomadaire` dans les deux fichiers, sans tenir compte de la casse.
- La ligne 1 dit `Mises à jour mensuelles` (Node) et `Monthly updates` (Rust).
- L'en-tête dit, dans la langue du fichier, que les correctifs de sécurité des dépendances n'attendent pas l'échéance, et que celui d'une action épinglée sur un SHA suit le rythme mensuel.

### C4 : étape 9 des deux skills (étapes 3 et 4)

Dans chaque `SKILL.md`, isoler la ligne qui commence par `9. `.

- Elle contient `gh api -X PUT repos/<owner>/<repo>/vulnerability-alerts`, puis, plus loin, `gh api -X PUT repos/<owner>/<repo>/automated-security-fixes`.
- Elle dit que les mises à jour courantes sont mensuelles et que les correctifs de sécurité des dépendances n'attendent pas.
- Juste après la consigne d'épinglage, elle dit que Dependabot ne crée pas d'alerte pour une action épinglée sur un SHA et qu'il faut la monter à la main si un avis la vise.
- Skill Rust : `(même étape)` après les alertes Dependabot a disparu. La mention « comme à l'étape 9 de `convention-project-setup` », à propos de l'épinglage, reste.
- Skill Node : « Ne pas les activer par défaut sur le compte » reste.

### C5 : périmètre du diff (étapes 3 à 5)

- `git diff --unified=0 <commit de départ> --` sur les deux `SKILL.md` : une ligne retirée et une ajoutée par fichier, toutes deux commençant par `9. `. Les étapes 8 et 14, laissées à #143, ne bougent pas.
- `git diff --stat <commit de départ>` et `git status` : les quatre fichiers et les plans de ce dossier, rien d'autre. `.github/dependabot.yml` du dépôt est inchangé.
- Si la branche est mise à jour après la fusion de #143, relancer C4 et vérifier que l'étape 8 de #143 est intacte.

### C6 : porte du dépôt (étape 5)

- `make check` passe, dont `check:content` (skills cohérents, 100 lignes au plus).
- Un test qui dépasse son délai est relancé seul avant de conclure, et c'est dit.

## Preuve que les contrôles protègent

- Avant les étapes 1 à 4, lancer C1, C2, C3 et C4 : ils échouent (`weekly`, pas de mention mensuelle, commandes absentes du skill Rust). La présence des commandes dans le skill Node passe déjà.
- Après les étapes, ils passent.
- Sur une copie hors du dépôt, retirer un `cooldown`, puis ajouter un `ignore` : C1 échoue dans les deux cas.

## Tests existants

- `src/content/content-coherence.spec.ts` et `content-size.spec.ts` : lancés par C6, sans modification. Ils ne protègent aucun critère de #136.
- Aucun test de `src/` ne lit `dependabot.yml`. Aucun test à mettre à jour.

## Non testable automatiquement

- **M1, dépôt d'essai (non fait ici, aucun dépôt n'est créé)** : au premier dépôt installé, Node puis Rust :
  - l'onglet Dependabot (Insights, Dependency graph) ne montre pas d'erreur de configuration ;
  - `gh api -i repos/<owner>/<repo>/vulnerability-alerts` répond 204 (404 si les alertes sont désactivées) ;
  - `gh api repos/<owner>/<repo>/automated-security-fixes` répond `enabled: true` et `paused: false`.
- **Version de 3 jours non proposée** : vérifié à la relecture du réglage (C1), comme le demande l'issue.
- **Correctifs sans attendre** : vaut pour les dépendances, et repose sur le comportement documenté de Dependabot (ci-dessous), pas sur un essai. Exception : une action épinglée sur un SHA n'a ni alerte ni pull request de sécurité ; son correctif arrive avec la mise à jour mensuelle ou à la main.
- **Suivi de l'étape 9 par l'agent qui installe** : seule la présence des consignes se vérifie.

## Faits vérifiés

[Référence des options Dependabot](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference) :

- `monthly` tourne le premier jour de chaque mois.
- `schedule` et `cooldown` ne valent que pour les mises à jour de version. Sans `cooldown`, le délai est de 3 jours.
- `default-days` est pris en charge pour `npm`, `cargo` et `github-actions`.
- La limite par défaut est de 5 pour les versions. Les correctifs ont une limite distincte et fixe de 10.
- `ignore` et `allow` valent aussi pour les correctifs de sécurité.

[Usage sécurisé des actions](https://docs.github.com/en/actions/reference/security/secure-use) et [alertes Dependabot](https://docs.github.com/en/code-security/dependabot/dependabot-alerts/about-dependabot-alerts) : Dependabot ne crée d'alerte que pour les actions en version sémantique, pas pour celles épinglées sur un SHA.

[API REST des dépôts](https://docs.github.com/en/rest/repos/repos) : codes 204 et 404 des alertes, champs `enabled` et `paused` des correctifs.

## Décisions

- Pas de test Vitest versionné sur les modèles : la tâche se limite à l'étape 9 et aux deux `dependabot.yml`, et l'issue demande `make check` et une relecture. Une régression future des modèles ne sera donc vue qu'à la relecture.
