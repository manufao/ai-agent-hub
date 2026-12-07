# Modèle de brief de design

À copier dans `<racine>/.docs/design/brief.md`. Chaque section se remplit avec des choix propres au sujet, jamais avec des valeurs par défaut. Le fichier se versionne avec le projet : il sert de référence à tout changement d'interface.

```markdown
# Brief de design : <projet>

## Sujet
- Ce que c'est, pour qui, la tâche principale de la page
- Contenu réel disponible (textes, images, données)
- Références aimées (3 à 5) et ce qu'on en retient ; ce qu'on refuse

## Couleur
4 à 6 valeurs nommées avec leur rôle, en hexadécimal ou OKLCH :
- `<nom>` `#xxxxxx` : fond, texte, accent, signal…
- Une justification par couleur, tirée du sujet (matière, usage, ambiance)

## Typographie
- Famille(s) et rôle de chacune (une ou deux ; si deux, nettement distinctes)
- Échelle de tailles, graisses, interlignes ; longueur de ligne sous 80 caractères
- Le traitement du titre fait partie du design

## Mise en page
- Concept en une phrase
- Maquette ASCII de l'écran principal et du mobile
- Alignement du contenu (gauche, centré, justifié) et pourquoi
- Rayons, bordures, ombres, densité : une règle pour chacun, justifiée par la hiérarchie

## Élément signature
- La seule chose mémorable de la page, et pourquoi elle vient du sujet

## Mouvement
- Le moment orchestré unique (ou aucun) ; le reste répond à une action
- Outil retenu : CSS, Motion ou GSAP (voir `mouvement.md`)

## Écrans à contrôler
- Liste des écrans, des états (vide, chargement, erreur, focus clavier) et des largeurs (375 et 1440 px) à capturer après l'implémentation

## Interdits du projet
- Les tics de `anti-slop.md` écartés, plus ceux propres à ce projet

## Textes d'interface
- Ton, vocabulaire des actions, forme des erreurs et des états vides
```
