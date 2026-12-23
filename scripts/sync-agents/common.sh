# Fonctions communes à tous les outils, chargées par scripts/sync-agents.sh.
#
# Chaque fichier d'outil (scripts/sync-agents/<outil>.sh) est chargé après
# celui-ci. Il définit les variables SRC, EXT, AGENTS_DST, SKILLS_DST et
# CHECK_DIR, et peut redéfinir install_agents et after_sync.
#
# Les agents copiés sont retenus dans un manifeste de STATE_DIR (les skills se
# reconnaissent à la cible de leur lien) : --prune ne supprime que ce que la
# sync a installé et que ce dépôt ne contient plus.

INSTALLED_AGENTS=""
PRUNED_AGENTS=""
STATE_DIR="${XDG_STATE_HOME:-$HOME/.local/state}/ai-agent-hub"

say() {
  if [ "$DRY_RUN" = 1 ]; then
    echo "[dry-run] $*"
  else
    echo "$*"
  fi
}

# Remplace les chemins relatifs .agents/ par des chemins absolus vers ce dépôt.
# "$CLAUDE_PROJECT_DIR/.agents/" (commande d'un hook, entre guillemets) devient
# aussi un chemin absolu : un clone dont le chemin contient " $ ` ou \ est
# refusé, car il casserait ces guillemets.
rewrite_paths() {
  ROOT="$ROOT" perl -pe '
    if (s#\$CLAUDE_PROJECT_DIR/\.agents/#$ENV{ROOT}/.agents/#g) {
      die "Chemin du dépôt inutilisable dans une commande de hook : $ENV{ROOT}\n" if $ENV{ROOT} =~ /["\$`\\]/;
    }
    s#(?:\.\./\.\./|(?<=[`\s]))\.agents/#$ENV{ROOT}/.agents/#g;
  ' "$@"
}

# Remplace le corps du wrapper par la persona qu'il référence, sans son
# front-matter. Pour codex (EXT=toml), la persona devient la valeur de
# developer_instructions.
inline_persona() {
  ROOT="$ROOT" EXT="$EXT" perl -e '
    my $file = $ARGV[0];
    open my $wh, "<", $file or die "$file : $!\n";
    my $wrapper = do { local $/; <$wh> };
    $wrapper =~ m{\.agents/([A-Za-z0-9_-]+)\.md} or die "Aucune persona référencée dans $file\n";
    my $path = "$ENV{ROOT}/.agents/$1.md";
    open my $ph, "<", $path or die "Persona introuvable : $path\n";
    my $persona = do { local $/; <$ph> };
    $persona =~ s/\A---\n.*?\n---\n//s;
    $persona =~ s/\A\s+//;
    $persona =~ s/\s+\z/\n/;
    if ($ENV{EXT} eq "toml") {
      die "La persona $path contient des triples apostrophes\n" if $persona =~ /\x27\x27\x27/;
      $wrapper =~ s/^developer_instructions\s*=\s*""".*?"""/developer_instructions = \x27\x27\x27\n${persona}\x27\x27\x27/ms
        or die "developer_instructions introuvable dans $file\n";
      print $wrapper;
    } else {
      $wrapper =~ m{\A(---\n.*?\n---\n)(.*)\z}s or die "Front-matter introuvable dans $file\n";
      my ($front, $body) = ($1, $2);
      my @extra = grep {
        !/\A# / && !/persona (définie dans|ci-dessus)/ && !/\A@\S*\.agents\/[A-Za-z0-9_-]+\.md\z/
      } grep { /\S/ } map { s/\A\s+|\s+\z//gr } split /\n\s*\n/, $body;
      print "$front\n$persona";
      print "\n", join("\n\n", @extra), "\n" if @extra;
    }
  ' "$1"
}

# Écrit dans $2 le wrapper $1 suivi de sa persona
install_agent() {
  local content
  content="$(inline_persona "$1")"
  printf '%s\n' "$content" | rewrite_paths >"$2"
}

# Agents : un fichier <nom>.<EXT> par agent, copié à plat dans AGENTS_DST.
# Redéfinie par les outils qui rangent leurs agents autrement.
install_agents() {
  local file name
  for file in "$SRC"/*."$EXT"; do
    [ -f "$file" ] || continue
    name="$(basename "$file")"
    say "agent  $AGENTS_DST/$name"
    [ "$DRY_RUN" = 1 ] || install_agent "$file" "$AGENTS_DST/$name"
    INSTALLED_AGENTS="${INSTALLED_AGENTS:+$INSTALLED_AGENTS$'\n'}$name"
    agents=$((agents + 1))
  done
}

# Skills : un lien symbolique par skill, vers ce dépôt. Un dossier existant
# qui n'est pas un lien n'est jamais remplacé.
install_skills() {
  local dir name target
  for dir in "$ROOT"/.agents/skills/*/*/; do
    dir="${dir%/}"
    [ -f "$dir/SKILL.md" ] || continue
    name="$(basename "$dir")"
    target="$SKILLS_DST/$name"
    if [ -e "$target" ] && [ ! -L "$target" ]; then
      echo "skill  $target existe déjà et n'est pas un lien : ignoré" >&2
      skipped=$((skipped + 1))
      continue
    fi
    say "skill  $target -> $dir"
    [ "$DRY_RUN" = 1 ] || ln -sfn "$dir" "$target"
    skills=$((skills + 1))
  done
}

in_list() {
  grep -Fxq -- "$1" <<<"$2"
}

manifest_path() {
  echo "$STATE_DIR/$TOOL.manifest"
}

# Toutes les valeurs de la clé $1 dans le manifeste, rien s'il n'existe pas
manifest_get() {
  [ -f "$(manifest_path)" ] || return 0
  sed -n "s/^$1=//p" "$(manifest_path)"
}

valid_agent_entry() {
  grep -Eq '^[0-9]+ [A-Za-z0-9_-]+(\.(md|toml|mdc)|/agent\.md)$' <<<"$1"
}

# Une racine de manifeste n'est acceptée que si elle est absolue et précise
valid_root() {
  case "$1" in
    / | "$HOME" | *\** | *\?* | *\[*) return 1 ;;
    /*) return 0 ;;
  esac
  return 1
}

target_under_root() {
  local target
  target="$(readlink "$1")"
  case "$target" in
    "$2/.agents/skills/"*) return 0 ;;
  esac
  return 1
}

links_under_root() {
  local link
  for link in "$SKILLS_DST"/* "$SKILLS_DST"/.[!.]*; do
    [ -L "$link" ] || continue
    target_under_root "$link" "$1" && return 0
  done
  return 1
}

file_sum() {
  cksum <"$1" | cut -d' ' -f1
}

points_to_hub() {
  local root
  target_under_root "$1" "$ROOT" && return 0
  target_under_root "$1" "$ROOT_PHYS" && return 0
  while IFS= read -r root; do
    [ -n "$root" ] || continue
    valid_root "$root" || continue
    target_under_root "$1" "$root" && return 0
  done <<<"$(manifest_get root)"
  return 1
}

count_lines() {
  local n=0 l
  while IFS= read -r l; do
    [ -n "$l" ] && n=$((n + 1))
  done <<<"$1"
  echo "$n"
}

# Noms des skills du dépôt, un par ligne
repo_skills() {
  local dir
  REPO_SKILLS=""
  for dir in "$ROOT"/.agents/skills/*/*/; do
    dir="${dir%/}"
    [ -f "$dir/SKILL.md" ] || continue
    REPO_SKILLS="${REPO_SKILLS:+$REPO_SKILLS$'\n'}$(basename "$dir")"
  done
}

# Liens de SKILLS_DST qui pointent vers ce dépôt pour un skill qui n'existe plus
stale_skills() {
  local link
  for link in "$SKILLS_DST"/* "$SKILLS_DST"/.[!.]*; do
    [ -L "$link" ] || continue
    points_to_hub "$link" || continue
    in_list "$(basename "$link")" "$REPO_SKILLS" || echo "$link"
  done
}

# L'agent est tel que la sync l'a écrit : son empreinte est celle du manifeste
agent_unmodified() {
  in_list "$(file_sum "$AGENTS_DST/$1") $1" "$(manifest_get agent)"
}

# Agents du manifeste qui ne sont plus dans le dépôt. Un agent modifié depuis
# l'installation est signalé et n'est pas listé.
stale_agents() {
  local line entry
  while IFS= read -r line; do
    [ -n "$line" ] || continue
    if ! valid_agent_entry "$line"; then
      echo "manifeste : entrée d'agent invalide ignorée" >&2
      continue
    fi
    entry="${line#* }"
    ! in_list "$entry" "$INSTALLED_AGENTS" || continue
    [ -f "$AGENTS_DST/$entry" ] && [ ! -L "$AGENTS_DST/$entry" ] || continue
    if agent_unmodified "$entry"; then
      echo "$entry"
    else
      echo "agent $AGENTS_DST/$entry modifié depuis l'installation : conservé" >&2
    fi
  done <<<"$(manifest_get agent)"
}

remove_agent() {
  rm -- "$AGENTS_DST/$1"
}

# Supprime les skills et les agents que la sync a installés et que ce dépôt ne
# contient plus. Refuse de s'exécuter si le dépôt paraît vide.
prune() {
  local link entry
  if [ -z "$REPO_SKILLS" ] || [ -z "$INSTALLED_AGENTS" ]; then
    echo "dépôt vide ou incomplet : --prune refusé" >&2
    exit 1
  fi
  if [ ! -f "$(manifest_path)" ]; then
    echo "aucun manifeste : les agents installés avant cette version ne sont pas suivis, vérifiez $AGENTS_DST à la main" >&2
  fi
  while IFS= read -r link; do
    [ -n "$link" ] || continue
    [ -L "$link" ] && points_to_hub "$link" || continue
    say "supprimé skill $link"
    [ "$DRY_RUN" = 1 ] || rm -- "$link"
    pruned=$((pruned + 1))
  done <<<"$(stale_skills)"
  while IFS= read -r entry; do
    [ -n "$entry" ] || continue
    [ -f "$AGENTS_DST/$entry" ] && [ ! -L "$AGENTS_DST/$entry" ] && agent_unmodified "$entry" || continue
    say "supprimé agent $AGENTS_DST/$entry"
    [ "$DRY_RUN" = 1 ] || remove_agent "$entry"
    PRUNED_AGENTS="${PRUNED_AGENTS:+$PRUNED_AGENTS$'\n'}$entry"
    pruned=$((pruned + 1))
  done <<<"$(stale_agents)"
}

# Retient dans STATE_DIR ce que la sync a installé : les racines de ce dépôt
# sous lesquelles des liens de skills existent, et les agents copiés avec leur
# empreinte. Cumule les agents encore présents, pour qu'un --prune ultérieur
# les retrouve.
write_manifest() {
  local tmp old_root entry line
  mkdir -p "$STATE_DIR"
  tmp="$(mktemp "$STATE_DIR/.manifest.XXXXXX")"
  {
    echo "root=$ROOT"
    while IFS= read -r old_root; do
      [ -n "$old_root" ] || continue
      [ "$old_root" != "$ROOT" ] || continue
      valid_root "$old_root" || continue
      links_under_root "$old_root" || continue
      echo "root=$old_root"
    done <<<"$(manifest_get root | sort -u)"
    echo "agents_dst=$AGENTS_DST"
    echo "skills_dst=$SKILLS_DST"
    [ -z "$PROJECT" ] || echo "project=$PROJECT"
    while IFS= read -r entry; do
      [ -n "$entry" ] || continue
      echo "agent=$(file_sum "$AGENTS_DST/$entry") $entry"
    done <<<"$INSTALLED_AGENTS"
    while IFS= read -r line; do
      valid_agent_entry "$line" || continue
      entry="${line#* }"
      ! in_list "$entry" "$INSTALLED_AGENTS" || continue
      ! in_list "$entry" "$PRUNED_AGENTS" || continue
      [ -f "$AGENTS_DST/$entry" ] || continue
      echo "agent=$line"
    done <<<"$(manifest_get agent)"
  } >"$tmp"
  mv -- "$tmp" "$(manifest_path)"
}

# Étape propre à l'outil, après les agents et les skills. Rien par défaut.
after_sync() {
  :
}
