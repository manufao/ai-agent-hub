# Cursor : pas d'emplacement global pour les règles, un projet à la fois.
# Règles dans <projet>/.cursor/rules, skills dans <projet>/.agents/skills,
# hooks dans ~/.cursor/hooks.json.

if [ -z "$PROJECT" ]; then
  echo "cursor n'a pas d'emplacement global : indiquer le dossier du projet cible." >&2
  usage >&2
  exit 1
fi
if [ ! -d "$PROJECT" ]; then
  echo "Dossier introuvable : $PROJECT" >&2
  exit 1
fi
PROJECT="$(cd "$PROJECT" && pwd)"

SRC="$ROOT/.cursor/rules"
EXT="mdc"
AGENTS_DST="$PROJECT/.cursor/rules"
SKILLS_DST="$PROJECT/.agents/skills"
CHECK_DIR="$PROJECT"

manifest_path() {
  echo "$STATE_DIR/cursor-$(printf '%s' "$PROJECT" | cksum | cut -d' ' -f1).manifest"
}

HOOKS_SRC="$ROOT/.cursor/hooks.json"
HOOKS_DST="$HOME/.cursor/hooks.json"

after_sync() {
  merge_hooks
  echo "Les règles et skills sont dans $PROJECT : pensez à les exclure de git (.git/info/exclude)." >&2
}

# Cursor n'a pas de permissions de commandes par agent : les hooks de ce dépôt
# (confirmation avant git push, gh pr create…) valent pour tous les agents. On
# les ajoute aux hooks utilisateur (~/.cursor/hooks.json), qui valent dans tous
# les projets sans toucher à leurs fichiers versionnés, avec le chemin absolu
# (entre guillemets) de leurs scripts dans ce dépôt. Les autres hooks sont
# gardés ; un hook de ce dépôt déjà installé (même script, même depuis un autre
# clone) est remplacé par sa version à jour.
merge_hooks() {
  say "hooks  $HOOKS_DST (hooks de $HOOKS_SRC)"
  [ "$DRY_RUN" = 0 ] || return 0
  case "$ROOT" in
    *[\"\$\`\\]*)
      echo "hooks : chemin du dépôt inutilisable dans une commande ($ROOT), hooks non installés" >&2
      return 1
      ;;
  esac
  mkdir -p "$(dirname "$HOOKS_DST")"
  ROOT="$ROOT" SRC_JSON="$HOOKS_SRC" DST_JSON="$HOOKS_DST" perl -MJSON::PP -MEncode=decode -e '
    sub slurp { open my $h, "<", $_[0] or die "$_[0] : $!\n"; local $/; <$h> }
    my $root = decode("UTF-8", $ENV{ROOT});
    my $src = eval { decode_json(slurp($ENV{SRC_JSON})) } or die "JSON invalide : $ENV{SRC_JSON}\n";
    # Structure attendue de la source, vérifiée avant toute écriture
    die "$ENV{SRC_JSON} : hooks doit être un objet JSON\n"
      if ref $src ne "HASH" || ref $src->{hooks} ne "HASH";
    for my $event (keys %{ $src->{hooks} }) {
      die "$ENV{SRC_JSON} : hooks.$event doit être un tableau\n" if ref $src->{hooks}{$event} ne "ARRAY";
      for my $hook (@{ $src->{hooks}{$event} }) {
        die "$ENV{SRC_JSON} : chaque entrée de hooks.$event doit être un objet avec une command texte\n"
          if ref $hook ne "HASH" || !defined $hook->{command} || ref $hook->{command};
      }
    }
    my $dst = { version => 1, hooks => {} };
    if (-e $ENV{DST_JSON}) {
      $dst = eval { decode_json(slurp($ENV{DST_JSON})) }
        or die "$ENV{DST_JSON} n\x27est pas du JSON valide : ajoutez-y à la main les hooks de $ENV{SRC_JSON}\n";
    }
    die "$ENV{DST_JSON} : hooks doit être un objet JSON\n"
      if ref $dst ne "HASH" || (defined $dst->{hooks} && ref $dst->{hooks} ne "HASH");
    $dst->{version} //= 1;
    for my $event (keys %{ $src->{hooks} }) {
      my $list = $dst->{hooks}{$event} //= [];
      die "$ENV{DST_JSON} : hooks.$event doit être un tableau\n" if ref $list ne "ARRAY";
      for my $hook (@{ $src->{hooks}{$event} }) {
        my %copy = %$hook;
        my ($script) = $copy{command} =~ m#^\.agents/(\S+)$#;
        if (defined $script) {
          $copy{command} = "\"$root/.agents/$script\"";
          # Version précédente de ce hook (ancien clone, ancien matcher) : remplacée
          @$list = grep { !(ref $_ eq "HASH" && ($_->{command} // "") =~ m#/\.agents/\Q$script\E"?$#) } @$list;
        }
        @$list = grep { !(ref $_ eq "HASH" && ($_->{command} // "") eq $copy{command}) } @$list;
        push @$list, \%copy;
      }
    }
    open my $out, ">", $ENV{DST_JSON} or die "$ENV{DST_JSON} : $!\n";
    print $out JSON::PP->new->utf8->pretty->canonical->encode($dst);
  '
}
