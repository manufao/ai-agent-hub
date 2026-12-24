# Brouillon : convention des tests d'intégration

> Fichier de travail de la branche `docs/convention-integration-test`. Il garde le texte du futur skill `convention-integration-test`, tiré d'une convention déjà appliquée dans un projet. **Avant la fusion** : le relire, le déplacer dans `.agents/skills/ingenierie/convention-integration-test/SKILL.md` avec ses wrappers (voir `examples/create-skill-or-agent/SKILL.md`), puis supprimer ce fichier.
>
> Description proposée : « À utiliser pour écrire ou relire des tests d'intégration (Vitest ou autre) : ce qui en fait un, nommage, séparation d'avec les tests unitaires et la couverture, serveurs locaux sans Internet, gabarit commun, parallélisme, suivi des scénarios et preuve qu'ils protègent. Quoi tester et à quel niveau relève de plan-test. »

# Conventions de tests d'intégration

Comment écrire un test d'intégration. Quoi tester et à quel niveau relève de `plan-test`. L'écriture d'un test (structure, nom, Given/When/Then) suit `convention-unit-test`, sauf pour les mocks.

## Quand l'utiliser

- Écriture ou revue d'un test qui fait travailler de vrais morceaux ensemble : serveur, réseau local, résolution DNS, navigateur, sous-processus, base de données, fichiers
- Mise en place, dans un projet, de la séparation entre tests unitaires et tests d'intégration

## Règles

**Ce qui en fait un test d'intégration.** Il utilise une vraie ressource qu'un test unitaire n'a pas le droit d'ouvrir (`convention-unit-test`, « Isolation ») : serveur, réseau, DNS, navigateur, sous-processus, base de données ou fichiers. Il ne remplace pas les tests unitaires. Ceux-ci vérifient chaque morceau avec des mocks ; lui prouve que les vrais morceaux marchent ensemble, car un mock ne prouve que ce qu'on lui fait dire. Ce qui se vérifie avec des mocks reste un test unitaire.

**Nom et emplacement.** `<nom>.<rôle>.integration.test.ts`, à côté du code testé. Déclarer ce motif dans la règle de nommage d'ESLint (`project-structure/folder-structure`), qui refuse alors tout autre nom. Un fichier par sujet, pour rester sous les 150 lignes.

**Séparés des tests unitaires.**

- `vitest.config.ts` exclut `**/*.integration.test.ts`, en gardant `...configDefaults.exclude` : `pnpm test` et la couverture à 100 % ne portent que sur les tests unitaires.
- `vitest.integration.config.ts` ne prend que les `*.integration.test.ts`, avec `passWithNoTests: true` tant qu'il n'y en a aucun.
- Script `test:integration` : `vitest run --config vitest.integration.config.ts`. Le script `check` l'enchaîne en dernier.
- CI : une étape « Integration tests » après les tests unitaires. Un outil dont seuls ces tests ont besoin (un navigateur) s'installe juste avant elle.
- Un paquet sans entrée-sortie (logique pure) n'a pas de test d'intégration.

**Sans Internet.** Le test lance lui-même, sur la machine, tout ce qu'il visite :

- un serveur `node:http` sur `127.0.0.1`, port `0` (le système choisit un port libre), créé dans `beforeAll` et fermé dans `afterAll` (`closeAllConnections()`, puis `close()`) ;
- si le code résout des noms ou filtre des adresses, une politique et un résolveur de test, injectés, qui n'autorisent que l'adresse locale ;
- jamais de site réel ni de service tiers : ils changent, tombent en panne ou limitent les requêtes, et le test devient instable. Les sites réels se vérifient à la main, hors de la suite.

**Gabarit commun.** Tous les fichiers suivent la même mise en place, reprise du premier fichier écrit plutôt que réinventée :

- configuration de test injectée : délais courts (par exemple 10 à 20 ms entre deux pages), horloge et hasard fournis par le test ;
- délai maximal explicite sur chaque test (par exemple `30_000`) et sur le `beforeAll` qui lance un navigateur ;
- navigateur : celui que l'outil installe (Playwright), ou un navigateur local désigné par une variable d'environnement.

**Écriture.** Comme `convention-unit-test` : deux niveaux de `describe`, titres `should …`, commentaires `// Given`, `// When`, `// Then`. Aucun mock : c'est l'objet du test. Un test par scénario, sans tables de combinaisons : les combinaisons se vérifient en tests unitaires.

**Parallélisme borné.** Chaque fichier qui lance un navigateur ou un serveur lourd prend du processeur. Fixer `maxWorkers` dans `vitest.integration.config.ts` dès que les tests dépassent leurs délais, et noter la raison en commentaire.

**Suivi des scénarios.** Dans le plan qui les crée :

- numéroter chaque scénario (T1, T2…), avec son titre et ce qu'il attend ;
- tenir une table qui relie chaque critère d'acceptation, décision ou bug de revue au test qui le prouve ;
- quand une décision change un comportement, noter les tests touchés et la date.

**Preuve qu'ils protègent.**

- Après chaque série de changements, lancer la suite deux fois de suite : un test qui dépend du temps se trahit là.
- Casser à la main le code visé, vérifier que le test échoue, puis restaurer le fichier à l'identique (comparer son empreinte avant et après).

**Interdits.** Appeler un site réel ou un service tiers. Laisser un serveur ou un navigateur ouvert après le test. Dépendre de l'ordre des tests ou d'un état laissé par un autre. Augmenter un délai sans mesure qui le justifie. Laisser `it.only`, `it.skip` ou un `console.log`.

## Instructions

1. Vérifier que le test ne peut pas être unitaire : si des mocks suffisent, écrire un test unitaire.
2. Reprendre le gabarit d'un fichier d'intégration voisin.
3. Écrire un `it()` par scénario du plan, en reprenant son numéro.
4. Lancer le fichier seul (`pnpm vitest run --config vitest.integration.config.ts <fichier>`), puis toute la suite, deux fois.
5. Casser le code visé, vérifier l'échec, restaurer le fichier.

## Format de sortie

```markdown
### Tests d'intégration écrits

- `chemin/fichier.integration.test.ts` : [scénarios T…]

### Vérifications

- Fichier seul : [X passés, 0 échec]
- Suite complète, deux passages : [résultats et durées]
- Mutations : [code cassé → test en échec → fichier restauré]
```

## Points ouverts

- Un banc de sites réalistes : des CMS auto-hébergés en conteneurs, lancés seulement le temps d'un job de CI. À trancher, avec sa fréquence (chaque semaine, à la demande) et ses limites : un vrai CAPTCHA vient toujours des serveurs de son fournisseur.
- La place des vérifications sur sites réels : aujourd'hui à la main, hors de la suite.
