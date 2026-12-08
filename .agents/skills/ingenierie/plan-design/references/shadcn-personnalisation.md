# Personnaliser shadcn/ui

shadcn/ui fournit l'accessibilité et le comportement des composants. L'identité visuelle vient du brief, jamais des valeurs par défaut : le thème neutre fourni (gris sans teinte, `--radius: 0.625rem`) est la cause principale de l'aspect identique des sites qui l'utilisent.

## Points d'intervention

1. **Palette.** Remplacer toutes les variables de `:root` et `.dark` (`--background`, `--foreground`, `--primary`, `--accent`, `--border`, `--ring`, `--chart-*`, `--sidebar-*`) par les couleurs du brief, en OKLCH avec une teinte et une saturation choisies. Aucune variable ne garde sa valeur d'origine sans raison écrite.
2. **Rayons.** Fixer l'échelle dans `@theme inline` plutôt que de la dériver d'un seul `--radius`, quand la hiérarchie le demande (par exemple 4, 6, 8, 12, 16 px et pastille). Un brief anguleux et un brief très arrondi donnent des sites différents.
3. **Polices.** Déclarer les familles du brief dans `@theme` (`--font-sans`, `--font-display`) et les charger explicitement.
4. **Ombres, bordures, densité.** Une règle par élément, tirée du brief (ombre franche, bordure marquée ou absence des deux ; hauteur de ligne, espacements). Ne pas laisser l'ombre grise douce par défaut.
5. **Variantes des composants.** Le code est copié dans le projet : réécrire les variantes de `Button`, `Card`, `Dialog`, `Badge` pour qu'elles portent l'identité du brief (forme, graisse, état actif, focus).
6. **Mise en page.** Les composants ne décident pas de la composition. Ne pas empiler des `Card` identiques : varier les échelles, l'asymétrie, les respirations, selon la maquette du brief.
7. **Mouvement.** Pas de `tw-animate-css` partout par réflexe : suivre `mouvement.md`.

## À vérifier à chaque projet

- Les valeurs du thème de base ont toutes été remplacées ou conservées sciemment.
- Le focus visible et les contrastes tiennent encore après le changement de palette (voir `convention-accessibility`).
- Mode sombre : une vraie conception, pas une inversion automatique, ou pas de mode sombre.
- Tokens et classes : `convention-styling` (variables dans `@theme inline`, classes complètes, pas de style inline).

## Hors React

shadcn/ui est une distribution de composants React. Sur un site Svelte ou en HTML/CSS pur, garder la même démarche (variables CSS issues du brief, échelle de rayons, polices, ombres) et reconstruire les composants sans dépendance React.
