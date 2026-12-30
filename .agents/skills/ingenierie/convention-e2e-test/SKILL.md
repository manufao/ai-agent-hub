---
name: convention-e2e-test
description: "À utiliser pour écrire ou relire des tests end-to-end (Playwright, Cypress ou autre outil) : scénarios Gherkin en français, page objects, sélecteurs et data-testid, captures d'écran, accessibilité, données de test et tags. Quoi tester relève de plan-test."
---

# Conventions de tests e2e

Comment écrire un test e2e : un scénario Gherkin, des steps qui appellent des page objects, un navigateur réel. Valable quel que soit l'outil (Playwright avec un convertisseur Gherkin, Cypress avec Cucumber…). Quoi tester et à quel niveau relève de `plan-test`, les tests unitaires de `convention-unit-test`.

## Quand l'utiliser

- Écriture ou revue d'un scénario, d'un step, d'un page object ou d'une capture d'écran
- Ajout d'un `data-testid` dans un composant pour les besoins d'un test
- Migration de tests e2e existants vers cette convention

## Règles

**Scénarios.** Gherkin en français (`# language: fr`). Les critères d'acceptation de l'issue deviennent les scénarios. Un fichier `.feature` par fonctionnalité et par issue (nominal ou erreur), rangé dans le dossier de sa famille. Un scénario a exactement un `Quand` (l'action testée) et un `Alors` (le résultat attendu), et le `Alors` suit directement le `Quand` : jamais de `Et` ni de `Mais` entre les deux. Les étapes qui mènent à l'action testée sont des préconditions, à écrire dans `Étant donné` et ses `Et que` ; les vérifications supplémentaires suivent le `Alors` avec `Et`. Un second `Quand` ou un second `Alors` signale un autre comportement, à écrire dans un autre scénario.

**Steps.** Une phrase = une action ou une vérification d'un page object. Un step ne contient ni sélecteur ni logique métier. Un fichier de steps par page ou composant.

**Page objects.** Les sélecteurs ne s'écrivent que dans les page objects. Les steps passent par eux, jamais par l'API brute de l'outil.

**Sélecteurs.**

- Élément interactif ou structurant (bouton, lien, champ, titre, tableau, popin) : le `data-testid` combiné au rôle et au nom accessible. Le `data-testid` stabilise le sélecteur, le rôle et le nom vérifient l'accessibilité.
- Élément d'affichage pur (montant, cellule) : le `data-testid` seul.
- Jamais de classe CSS ni de texte brut comme sélecteur.

**`data-testid`.** En kebab-case et en anglais, au format `<page>-<élément>` (`dashboard-net-worth`). Un élément répété porte un `data-testid` commun, filtré par son nom. Il se pose dans le composant : c'est le seul changement de code source qu'un test e2e peut demander, et il se signale.

**Données.**

- L'action testée passe par l'interface.
- Les préconditions passent par la base.
- La base est une vraie base de test, du même moteur que la production, avec les migrations du projet appliquées. Jamais de mock, jamais la base de production ni une base partagée.
- Chaque scénario pose ses données et ne dépend pas de celles d'un autre.
- Un effet invisible à l'écran (contrainte, suppression en cascade, écritures concurrentes) se vérifie en relisant la base après l'action.
- Une précondition qui revient souvent devient un jeu de données nommé, désigné dans le scénario par sa description (« un compte "PEA de référence" »).

**Captures d'écran.**

- Une capture par page principale et par état, sur ordinateur (1280×800) et sur mobile (390×844), page entière.
- Références générées uniquement dans un conteneur Docker Linux, dont l'image est épinglée à la version de la CI, jamais depuis le poste.
- Horloge, fuseau et langue figés ; on ne masque que ce qui reste instable (dates du jour comprises).
- Données issues des jeux nommés, jamais aléatoires ni du jour.
- Animations et transitions désactivées, curseur de saisie masqué, polices chargées avant la capture.
- Tolérance de 1 % de pixels au plus ; la CI échoue sur tout écart, et un changement de référence se relit dans la PR comme du code.
- Tag `@visuel`.

**Accessibilité.** Un scénario axe par page, tag `@a11y` : les `data-testid` ne la garantissent pas.

**Tags.** `@visuel`, `@a11y` et un tag par famille (`@comptes-bancaires`). Pas d'autre tag sans décision de l'utilisateur. Tous les tests tournent en CI.

**Migration.** Famille par famille, une issue chacune, en commençant par une famille pilote. Jamais plusieurs familles d'un coup.

**Interdits.** Créer un test d'intégration : il n'existe que des tests unitaires et des e2e. Attente fixe (`sleep`, `wait(ms)`), `skip`, `only`, `console.log`, un scénario qui dépend d'un autre ou de leur ordre, un commentaire qui décrit ce que fait une ligne.

## Instructions

1. Lire l'issue et ses critères d'acceptation, la fonctionnalité voisine et ses page objects. Pour l'arborescence, voir `references/structure.md`.
2. Vérifier que chaque élément visé porte son `data-testid` ; sinon le poser dans le composant et le signaler.
3. Écrire le `.feature`, puis les steps, puis le page object qui manque.
4. Lancer le scénario seul, puis la famille entière, puis la suite. Pour une capture, régénérer la référence dans le conteneur Docker et en relire le rendu.

## Format de sortie

```markdown
### Scénarios écrits
- `features/<famille>/<fichier>.feature` : [nombre] scénarios (nominal X, erreur Y, @visuel Z, @a11y W)

### Vérifications
- Format / lint / types : [résultat]
- Famille : [X passés, 0 échec] — Suite complète : [résultat]
- Captures : [références créées ou modifiées, générées dans Docker]
```

Ne jamais annoncer un succès sans la sortie de l'exécution.
