---
name: plan-test
description: "À utiliser pour produire un plan de tests : niveau de chaque test, cas nominaux, cas limites, erreurs et risques de régression."
---

# Plan de tests

Décide ce qu'il faut tester avant d'écrire les tests, pour éviter à la fois les trous et les tests redondants.

## Quand l'utiliser

- Avant ou pendant le développement d'une tranche
- Pour évaluer si les tests existants protègent une modification

## Instructions

1. Partir des critères d'acceptation : chacun doit être couvert par au moins un test.
2. Choisir le niveau de chaque test. Il n'y en a que deux :
   - **unitaire** pour la logique : calculs, branches, combinaisons de cas ;
   - **e2e** dès que plusieurs morceaux travaillent ensemble (interface, API, base de données) : l'application démarrée, avec une vraie base de test, jamais un mock de la base. Sans interface, le test envoie de vraies requêtes à l'API ; pour une CLI, il lance la vraie commande ; pour une bibliothèque, il passe par son API publique, sans mock. Il tourne depuis le dépôt ou dans un conteneur configuré comme la production, jamais en production.

   **Ne jamais créer de test d'intégration** : il doublerait les e2e. Un comportement se prouve à un seul niveau : un e2e ne rejoue pas les combinaisons déjà couvertes en unitaire.
3. Ajouter les cas limites : valeurs vides, bornes, doublons, très grandes entrées, ordre inhabituel, concurrence si elle existe.
4. Ajouter les cas d'erreur : entrée invalide, dépendance indisponible, droits insuffisants.
5. Chercher les tests existants concernés : lesquels réutiliser, lesquels risquent de casser, lesquels mettre à jour.
6. Identifier les régressions possibles : comportements voisins que la modification pourrait altérer.
7. Prévoir la preuve que chaque test protège : il échoue quand on casse le code visé, puis repasse une fois le code restauré.
8. Signaler ce qui ne se teste pas automatiquement, et comment le vérifier autrement.

## Format de sortie

| Critère ou risque | Niveau | Cas testés | Test existant |
|---|---|---|---|
| [Critère d'acceptation] | unitaire / e2e | [nominal, limites, erreurs] | [aucun | chemin du test] |

Terminer par la liste des données de test nécessaires et des points non testables automatiquement.
