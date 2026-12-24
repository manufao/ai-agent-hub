# Antigravity : un dossier par agent (~/.gemini/config/agents/<nom>/agent.md),
# skills dans ~/.gemini/config/skills, règles de confirmation dans
# ~/.gemini/antigravity-cli/settings.json. Le modèle est celui de la session.

SRC="$ROOT/.agents/agents"
EXT="md"
AGENTS_DST="$HOME/.gemini/config/agents"
SKILLS_DST="$HOME/.gemini/config/skills"
CHECK_DIR="$HOME/.gemini"

# Les wrappers sont rangés en <nom>/agent.md, pas à plat
install_agents() {
  local dir name target_dir
  for dir in "$SRC"/*/; do
    [ -f "$dir/agent.md" ] || continue
    name="$(basename "$dir")"
    target_dir="$AGENTS_DST/$name"
    say "agent  $target_dir/agent.md"
    if [ "$DRY_RUN" = 0 ]; then
      mkdir -p "$target_dir"
      install_agent "$dir/agent.md" "$target_dir/agent.md"
    fi
    INSTALLED_AGENTS="${INSTALLED_AGENTS:+$INSTALLED_AGENTS$'\n'}$name/agent.md"
    agents=$((agents + 1))
  done
}

remove_agent() {
  rm -- "$AGENTS_DST/$1"
  rmdir -- "$AGENTS_DST/${1%/agent.md}" 2>/dev/null || true
}

SETTINGS_DST="$HOME/.gemini/antigravity-cli/settings.json"
# Les formes qui cachent une livraison derrière une option globale ou un
# lanceur (git -C . push, pnpm exec git push) demandent aussi confirmation.
ASK_RULES='command(git push)
command(gh pr create)
command(gh pr new)
command(glab mr create)
command(glab mr new)
command(git -C)
command(git -c)
command(git --git-dir)
command(git --work-tree)
command(gh -R)
command(gh --repo)
command(glab -R)
command(glab --repo)
command(pnpm exec)
command(pnpm dlx)
command(npm exec)
command(npx)
command(env)
command(xargs)'

after_sync() {
  merge_permissions
}

# Antigravity n'a pas de permissions de commandes par agent : les règles
# permissions.ask (confirmation avant git push, gh pr create…) sont ajoutées à
# la configuration globale de la CLI et valent pour tous les agents. Les règles
# existantes sont gardées, sans doublon.
merge_permissions() {
  if [ ! -f "$SETTINGS_DST" ]; then
    echo "permissions : $SETTINGS_DST introuvable (lancez Antigravity une fois), règles de confirmation non installées" >&2
    return 0
  fi
  say "config $SETTINGS_DST (permissions.ask : git push, gh pr create, glab mr create et leurs formes détournées)"
  [ "$DRY_RUN" = 0 ] || return 0
  DST_JSON="$SETTINGS_DST" ASK_RULES="$ASK_RULES" perl -MJSON::PP -e '
    sub slurp { open my $h, "<", $_[0] or die "$_[0] : $!\n"; local $/; <$h> }
    my $dst = eval { decode_json(slurp($ENV{DST_JSON})) }
      or die "$ENV{DST_JSON} n\x27est pas du JSON valide : ajoutez-y à la main les règles permissions.ask\n";
    die "$ENV{DST_JSON} : permissions doit être un objet JSON\n"
      if ref $dst ne "HASH" || (defined $dst->{permissions} && ref $dst->{permissions} ne "HASH");
    my $ask = $dst->{permissions}{ask} //= [];
    die "$ENV{DST_JSON} : permissions.ask doit être un tableau\n" if ref $ask ne "ARRAY";
    for my $rule (split /\n/, $ENV{ASK_RULES}) {
      push @$ask, $rule unless grep { $_ eq $rule } @$ask;
    }
    open my $out, ">", $ENV{DST_JSON} or die "$ENV{DST_JSON} : $!\n";
    print $out JSON::PP->new->utf8->pretty->canonical->encode($dst);
  '
}
