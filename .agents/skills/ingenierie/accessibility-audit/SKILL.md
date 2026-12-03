---
name: accessibility-audit
description: "À utiliser pour auditer la conformité d'un site ou d'une application web au RGAA 4.1.2 : échantillon de pages, test des 106 critères page par page, taux de conformité, puis déclaration d'accessibilité et mentions obligatoires."
---

# Audit d'accessibilité RGAA

Mesure la conformité d'un service en ligne au RGAA 4.1.2 selon la méthode officielle, et produit ce que la loi demande d'en publier : taux de conformité, déclaration d'accessibilité, mention en page d'accueil. Le skill fixe les règles qui rendent un audit fiable et comparable d'une fois sur l'autre (échantillon, statut de chaque critère, calcul du taux), là où une revue de code ne fait que relever des écarts.

## Quand l'utiliser

- Audit de conformité d'un site, avant une mise en ligne ou une refonte
- Rédaction ou mise à jour de la déclaration d'accessibilité
- Mesure des progrès après des corrections (nouveau taux sur le même échantillon)

## Instructions

1. Cadrer : service audité, environnement maîtrisé ou non (un intranet aux postes connus se teste sur ces postes), auditeur (interne ou prestataire). Demander à l'utilisateur ce qui ne se déduit pas du code : nom de l'organisme, contact, dérogations envisagées.
2. Constituer l'échantillon, et le faire valider par l'utilisateur. Toutes les pages suivantes qui existent : accueil, contact, mentions légales, accessibilité, plan du site, aide, authentification. Puis une page par type de service et par rubrique principale (recherche comprise), un document téléchargeable par type de service, toutes les étapes d'un processus (formulaire en plusieurs pages, paiement), une page par gabarit distinct (tableaux, médias, formulaires). Enfin, au moins 10 % de pages tirées au hasard.
3. Fixer l'environnement de test selon le RGAA : sur ordinateur, NVDA (dernière version) ou JAWS (version précédente) avec Firefox, VoiceOver (dernière version) avec Safari ; sur mobile, VoiceOver sous iOS avec Safari ou TalkBack sous Android avec Chrome. Noter les versions utilisées. Les tests au lecteur d'écran sont faits par une personne : préparer la liste des parcours et des critères à vérifier, puis reporter ses résultats, sans jamais conclure à leur place.
4. Pour chaque page, donner à chacun des 106 critères un statut, en appliquant les règles et les vérifications du skill `convention-accessibility` et, en cas de doute, les tests officiels du critère :
   - **C** (conforme) : tous les éléments de la page passent tous les tests du critère ;
   - **NC** (non conforme) : un seul élément en échec suffit ; noter l'élément, sa page et la correction ;
   - **NA** (non applicable) : contenu absent de la page, contenu exempté, ou contenu sous dérogation pour charge disproportionnée doté d'une alternative accessible ;
   - dans un processus, un critère n'est conforme sur une page que s'il l'est sur toutes les pages du processus.
5. Calculer les taux. Un critère est validé s'il est conforme sur toutes les pages où il s'applique, et applicable s'il l'est sur au moins une page. Taux de conformité = critères validés ÷ critères applicables. Taux moyen = moyenne des taux de chaque page. État : totalement conforme (100 %), partiellement conforme (50 % au moins), non conforme (moins de 50 %, ou aucun audit valide).
6. Rédiger la déclaration d'accessibilité et la mention de la page d'accueil selon `references/declaration.md`, sans laisser de champ vide : ce qui manque est demandé à l'utilisateur.
7. Écrire les livrables dans `<racine>/.docs/accessibility-audit/AAAA-MM-JJ/` (racine donnée par `git rev-parse --show-toplevel`) : `grille.md` (statut par critère et par page), `rapport.md` (non-conformités et corrections), `declaration.md`.

## Format de sortie

```markdown
### Résultat
- Échantillon : [nombre] pages, environnement : [combinaisons utilisées]
- Taux de conformité : [x] % ([validés] / [applicables] critères) ; taux moyen : [y] %
- État : [totalement / partiellement / non] conforme

### Non-conformités prioritaires
1. RGAA [critère] — [pages concernées] : [constat] → [correction]

### Livrables
- `.docs/accessibility-audit/AAAA-MM-JJ/` : grille.md, rapport.md, declaration.md
```
