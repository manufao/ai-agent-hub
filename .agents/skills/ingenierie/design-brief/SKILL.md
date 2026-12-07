---
name: design-brief
description: "À utiliser avant de coder ou de refondre l'interface d'un site ou d'une application : définir l'identité visuelle dans un brief de design (palette, typographie, mise en page, élément signature, mouvement), puis relire le rendu pour éviter l'aspect générique « AI slop ». À appliquer aussi quand plusieurs sites se ressemblent."
---

# Brief de design

Sans direction choisie en amont, le code part sur les réglages par défaut du modèle et de la bibliothèque de composants : tous les sites finissent par se ressembler. Ce skill impose une direction visuelle écrite, propre au sujet, avant la première ligne de code, puis une relecture du rendu contre ce brief.

## Quand l'utiliser

- Création d'un site ou d'une application, avant l'implémentation
- Refonte d'un écran ou d'un thème
- Relecture d'un rendu qui paraît générique ou identique à un autre projet

## Instructions

1. Lire le brief existant `<racine>/.docs/design/brief.md` (racine : `git rev-parse --show-toplevel`). S'il existe, le suivre et passer à l'étape 6.
2. Cadrer le sujet. Demander à l'utilisateur, sans rien inventer : le sujet concret, le public, la tâche principale de la page, 3 à 5 sites de référence qu'il aime (et ce qu'il aime dedans), ce qu'il refuse, le contenu réel disponible. Le vocabulaire, les matières et les usages du sujet fournissent les choix visuels.
3. Choisir une direction pour ce sujet précis, dans `references/brief-modele.md` : palette de 4 à 6 couleurs nommées, rôles typographiques, mise en page (maquettes ASCII, alignement), un seul élément signature, budget de mouvement, interdits du projet.
4. Relire le plan contre `references/anti-slop.md`. Toute partie qui est celle qu'on produirait pour n'importe quel site du même genre se révise, en indiquant ce qui change et pourquoi. Le brief de l'utilisateur prime toujours, même s'il demande un des clichés.
5. Faire valider le brief par l'utilisateur, puis l'enregistrer dans `<racine>/.docs/design/brief.md`.
6. Traduire le brief en tokens (voir `convention-styling`). Avec shadcn/ui : `references/shadcn-personnalisation.md`. Pour tout mouvement : `references/mouvement.md`.
7. Construire, puis contrôler le rendu selon `references/controle-visuel.md` : captures de chaque écran du brief, comparées à ses décisions. Le type-check ne voit pas un site générique.
8. Retirer un élément décoratif avant de livrer. Une seule chose est mémorable, le reste reste sobre.

## Plancher de qualité

- Responsive jusqu'au mobile, focus clavier visible, `prefers-reduced-motion` respecté, contrastes suffisants (voir `convention-accessibility`).
- États vide, chargement et erreur conçus pour chaque écran, avec un texte qui dit quoi faire.
- Textes d'interface : verbes d'action précis (« Enregistrer », pas « Valider »), même mot dans tout le parcours, phrase simple sans jargon technique, erreurs qui expliquent la cause et la correction sans s'excuser.

## Format de sortie

Le brief enregistré, puis après le rendu :

```markdown
### Écarts avec le brief
1. `chemin/fichier:ligne` ou écran : [décision du brief] — [constat] → [correction]

### Tics génériques repérés
- [tic de `references/anti-slop.md`] — [où] → [remplacement]
```
