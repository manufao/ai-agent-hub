# Contrôle visuel de conformité

À faire une fois l'interface implémentée, contre `<racine>/.docs/design/brief.md`. Le contrôle constate : il ne corrige pas le code.

## Préparer les captures

1. Repérer l'URL de l'application lancée. Si aucun serveur ne tourne, le lancer avec la commande du projet (`package.json`), ou demander à l'utilisateur de le faire.
2. Lister les écrans, états et largeurs de la section « Écrans à contrôler » du brief (par défaut : chaque page, à 375 et 1440 px de large ; états vide, chargement, erreur et focus clavier quand ils existent).
3. Capturer dans un dossier temporaire hors du dépôt, une image par écran et par largeur. Avec Playwright : `npx playwright screenshot --viewport-size=375,812 <url> <fichier.png>`. Un navigateur intégré à l'outil de l'agent convient aussi.
4. Ouvrir chaque image pour la regarder. Sans moyen de capture, le dire : aucune conformité visuelle n'est alors affirmée.

## Comparer au brief

Pour chaque décision du brief, un constat avec sa preuve (capture, fichier et ligne) :

- Couleurs : valeurs et rôles du thème, contrastes lisibles
- Typographie : familles réellement chargées, échelle, longueur de ligne sous 80 caractères
- Mise en page : conforme à la maquette, alignement, rayons, bordures, ombres, densité
- Élément signature : présent, et seul à ressortir
- Mouvement : un seul moment orchestré, `prefers-reduced-motion` respecté
- Tics de `anti-slop.md` apparus pendant l'implémentation
- États vide, chargement et erreur, textes d'interface, focus clavier visible

## Format de sortie

```markdown
### Verdict
CONFORME ou NON CONFORME, et les écrans non capturés

### Écarts avec le brief
1. `écran / chemin/fichier:ligne` : [décision du brief] — [constat, capture] → [correction à demander]

### Tics génériques repérés
- [tic de `anti-slop.md`] — [où] → [remplacement]
```
