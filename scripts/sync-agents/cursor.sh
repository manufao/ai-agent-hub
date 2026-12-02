# Cursor : pas d'emplacement global, un projet à la fois. Règles dans
# <projet>/.cursor/rules, skills dans <projet>/.agents/skills.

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

HOOKS_SRC="$ROOT/.cursor/hooks.json"
HOOKS_DST="$PROJECT/.cursor/hooks.json"

after_sync() {
  merge_hooks
  echo "Ces fichiers sont dans $PROJECT : pensez à les exclure de git (.git/info/exclude)." >&2
}

# Cursor n'a pas de permissions de commandes par agent : les hooks de ce dépôt
# (confirmation avant git push, gh pr create…) valent pour tous les agents du
# projet. On les ajoute à <projet>/.cursor/hooks.json sans toucher aux hooks
# existants, avec le chemin absolu de leurs scripts dans ce dépôt. Un hook déjà
# présent (même commande) n'est pas ajouté deux fois.
merge_hooks() {
  say "hooks  $HOOKS_DST (hooks de $HOOKS_SRC)"
  [ "$DRY_RUN" = 0 ] || return 0
  mkdir -p "$(dirname "$HOOKS_DST")"
  ROOT="$ROOT" SRC_JSON="$HOOKS_SRC" DST_JSON="$HOOKS_DST" perl -MJSON::PP -e '
    sub slurp { open my $h, "<", $_[0] or die "$_[0] : $!\n"; local $/; <$h> }
    my $src = eval { decode_json(slurp($ENV{SRC_JSON})) } or die "JSON invalide : $ENV{SRC_JSON}\n";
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
        $copy{command} =~ s#^\.agents/#$ENV{ROOT}/.agents/#;
        push @$list, \%copy unless grep { ($_->{command} // "") eq $copy{command} } @$list;
      }
    }
    open my $out, ">", $ENV{DST_JSON} or die "$ENV{DST_JSON} : $!\n";
    print $out JSON::PP->new->utf8->pretty->canonical->encode($dst);
  '
}
