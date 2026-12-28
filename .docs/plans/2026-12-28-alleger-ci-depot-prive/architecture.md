# Alléger la CI installée par `convention-project-setup` sur un dépôt privé

> Session principale · 2026-12-28 · docs/alleger-ci-depot-prive

Étude préalable à une décision : aucune option n'est retenue. Le propriétaire tranche, puis la section « Décisions » et le skill sont mis à jour dans une pull request distincte.

## Contexte

L'étape 9 du skill `convention-project-setup` copie deux workflows, `references/github/ci.yml` et `references/github/security-scan.yml`. Sur un dépôt public, les minutes Actions sont gratuites. Sur un dépôt privé, chaque job sur un runner hébergé par GitHub est décompté du quota mensuel du compte, **arrondi à la minute supérieure**. Une fois le quota épuisé, le budget par défaut (0 $, usage bloqué) empêche tout job de démarrer jusqu'à la période suivante : la CI de la branche par défaut échoue alors sans avoir tourné (« The job was not started because … your spending limit needs to be increased »).

C'est ce qui est arrivé sur un projet installé par le skill : dépôt privé, offre gratuite, site statique, CI des pull requests déjà coupée pour économiser des minutes, hook `pre-push` étendu en attendant (Gitleaks, audit, Semgrep, build, tests e2e).

## Mesures sur ce projet

Durée réelle des jobs d'un run de `security-scan.yml` au push sur la branche par défaut, et minutes facturées après arrondi :

| Job | Durée | Facturé |
| --- | --- | --- |
| Secret Scanning (Gitleaks) | 8 s | 1 min |
| Dependency Scanning (audit des dépendances) | 33 s | 1 min |
| SAST (Semgrep) | 42 s | 1 min |
| OWASP ZAP Scan (DAST) | 128 s | 3 min |
| Security Summary | 4 s | 1 min |
| **Total** | **3 min 35 s** | **7 min** |

Avec `ci.yml` (un job, environ 1 min), chaque fusion coûte environ **8 minutes**, dont la moitié vient de l'arrondi. Sur les 100 derniers runs du mois, `security-scan.yml` au push représente environ 210 minutes sur 320, très loin devant les autres déclencheurs (scan hebdomadaire 26, Dependabot 18).

Ce projet utilisait encore `pnpm audit` ; le gabarit actuel utilise OSV-Scanner, qui lit le lockfile sans installer les dépendances : le job est plus court, mais reste facturé une minute.

## Constats sur le gabarit

1. **Le job Security Summary coûte une minute par run** pour un tableau que l'onglet Actions montre déjà (statut de chaque job).
2. **Semgrep en CI n'échoue jamais sur un constat** : le premier passage finit par `|| true`, le second tourne sans `--error`. Sur un dépôt public, la valeur est dans l'onglet Security (SARIF) ; sur un dépôt privé sans Code Security, il ne reste qu'un artefact de 3 jours que personne n'ouvre.
3. **ZAP n'échoue jamais** (`-I`, `|| true`) et c'est le job le plus cher (3 minutes facturées). Il tourne au push sur la branche par défaut, chaque semaine et à la demande. Sur un site statique, ses alertes portent surtout sur les en-têtes HTTP, qui dépendent de l'hébergeur et non du build local.
4. **Le découpage en jobs parallèles multiplie l'arrondi.** Trois jobs de moins d'une minute coûtent trois minutes ; regroupés, ils en coûteraient une ou deux.
5. **Le hook `pre-push` du gabarit ne double pas la CI** : il lance types, lint, `lint:deps` et tests, pas Gitleaks (seulement au `pre-commit`, sur les fichiers indexés), ni l'audit, ni Semgrep, ni le build. Couper la CI d'un dépôt privé sans étendre le hook enlève donc des contrôles.
6. **Les pull requests de Dependabot ne passent jamais par le hook** : GitHub les pousse lui-même. Pour elles, la CI est le seul contrôle (audit des dépendances, build, tests).
7. **Sur un dépôt privé de l'offre gratuite, le ruleset n'existe pas** (étape 11 du skill) : les contrôles requis ne bloquent rien, la CI des pull requests n'y est qu'informative. Avec l'offre Pro, le ruleset exige `Lint, types and build`, `Secret Scanning (Gitleaks)` et `Dependency Scanning (OSV-Scanner)` : ces jobs doivent tourner sur chaque pull request, sous ces noms.

## Options

Estimation par fusion sur la branche par défaut, `ci.yml` compris, à partir des mesures ci-dessus.

| Option | Changement | Minutes par fusion | Ce qu'on perd |
| --- | --- | --- | --- |
| A. Statu quo | — | ≈ 8 | rien |
| B. Retirer Security Summary | supprimer le job | ≈ 7 | le tableau récapitulatif |
| C. ZAP hors push | `if` limité à `schedule` et `workflow_dispatch` | ≈ 5 (avec B) | ZAP à chaque fusion ; reste hebdomadaire |
| D. Regrouper Gitleaks, dépendances et Semgrep en un job | un job `security`, trois étapes, Semgrep par `docker run` ou installé | ≈ 3 (avec B et C) | le parallélisme ; les noms des contrôles requis du ruleset changent |
| E. Profil « dépôt privé » : sécurité hebdomadaire | `security-scan.yml` sans `push` ni `pull_request`, sauf pull requests de Dependabot | ≈ 1 (seul `ci.yml`) | les scans à chaque fusion ; à compenser par le hook |
| F. Hook `pre-push` étendu dans le profil privé | ajouter Gitleaks sur l'historique, l'audit des dépendances, Semgrep (Docker) et le build au hook du gabarit | 0 (sur le poste) | du temps à chaque push ; Docker requis sur le poste |

Écartée : faire tourner la CI sur un runner auto-hébergé. Les minutes sont gratuites, mais un runner sur le poste exécute le code de toute branche poussée et demande une isolation qui dépasse un gabarit d'installation.

## Questions pour le propriétaire

1. Le skill doit-il proposer **deux profils** (public : gabarit actuel ; privé : options retenues), choisis selon la visibilité du dépôt, demandée au début du skill, ou un seul gabarit allégé pour tous ?
2. Le rapport ZAP est-il lu ? Sinon, faut-il le garder même en hebdomadaire (option C) ou le retirer du profil privé ?
3. Les contrôles requis du ruleset (offre Pro) doivent-ils garder leurs noms actuels, ce qui exclut l'option D ou impose de mettre à jour `ruleset.json` avec elle ?
4. Pour les pull requests de Dependabot, quel contrôle minimal garder en CI sur un dépôt privé : audit des dépendances seul, ou aussi build et tests ?
5. L'extension du hook (option F) devient-elle la règle du profil privé, avec Docker comme prérequis du poste ?

## Recommandation (à valider)

B partout, puisque le job n'apporte rien. Pour le profil privé : C, puis E avec F, en gardant pour les pull requests de Dependabot un job unique qui audite les dépendances et lance build et tests. Le coût d'une fusion tombe à environ une minute, et les contrôles de sécurité passent sur le poste avant chaque push.

## Décisions

Aucune pour l'instant : en attente du propriétaire.
