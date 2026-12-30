---
name: code-review-checklist
description: "À utiliser pour relire une modification ou une pull request : checklist de revue, gravité des remarques et décision finale."
---

# Checklist de revue de code

Une revue utile trouve les problèmes qui coûteront cher plus tard, et ignore les préférences personnelles.

## Quand l'utiliser

- Avant de fusionner une pull request
- Pour relire un diff produit par un agent ou une autre personne

## Instructions

1. Lire d'abord l'intention de la modification (description, story), puis le diff complet, puis le code autour des zones modifiées.
2. Passer la checklist ci-dessous. Ne signaler que ce qui s'appuie sur un élément concret du code.
3. Pour chaque remarque : fichier, zone, numéro de ligne (ou plage de lignes), raison, et correction réalisable. La ligne est celle de la version relue (branche ou commit de la PR), pas celle de la branche locale.
4. Classer : **bloquant** (bug, faille, perte de données), **important** (risque réel, test manquant, dette qui coûtera), **amélioration** (lisibilité, simplification).
5. Ne pas commenter un choix de style qui ne nuit ni à la lisibilité ni au projet.
6. Conclure par une décision.

## Checklist

- Le comportement correspond aux critères d'acceptation et n'en ajoute pas d'autres
- Les cas limites et d'erreur sont gérés
- Aucune entrée utilisateur n'est utilisée sans validation ; aucun secret dans le code
- Pas de régression sur les comportements voisins
- Les tests couvrent le nouveau comportement et échoueraient s'il cassait
- Les responsabilités sont séparées ; pas de duplication évitable
- Aucun mécanisme existant n'est réécrit : pour chaque élément ajouté (route, service, composant, hook, exception, utilitaire), chercher dans le reste du dépôt, code partagé et autres applications compris, et dans le framework comment le même besoin est déjà traité, puis comparer. Lire d'abord le modèle que cite la story ou la tâche. Un mécanisme réécrit sans raison est **important**, avec le fichier du modèle cité dans la remarque
- Les noms disent ce que font les fonctions ; la complexité est justifiée
- Le coût de performance est raisonnable sur les volumes réels
- Aucun code de debug laissé (`console.log`, `debugger`), aucun code mort ou commenté
- Pas de `any` implicite ni de cast qui masque un type faux
- Les fichiers ajoutés sont exportés par le barrel de leur dossier quand celui-ci en a un (voir `convention-project-structure`)
- Une migration de base de données a sa migration inverse (`down`), ou la PR dit pourquoi elle est irréversible
- Le nouveau code respecte les conventions des skills du domaine : `convention-project-structure` pour la structure et le nommage, `convention-unit-test` et `convention-e2e-test` pour les tests, et selon le code `convention-react`, `convention-svelte`, `convention-rust` ou `convention-styling`, et `convention-accessibility` pour une interface

## Format de sortie

```markdown
### Remarques
1. **[Bloquant | Important | Amélioration]** — `chemin/fichier.ts:L42` ou `chemin/fichier.ts:L42-L45` (zone) : [problème] → [correction proposée]

### Décision
APPROUVER | APPROUVER AVEC RÉSERVES | DEMANDER DES MODIFICATIONS — [une phrase de justification]
```
