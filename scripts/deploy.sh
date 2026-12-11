#!/usr/bin/env bash
set -euo pipefail

repo_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
target=${1:?Usage: deploy.sh artist|professional FULL_GIT_REVISION [ENV_FILE]}
revision=${2:?Supply the full Git revision to build}
env_file=${3:-"$repo_dir/infra/.env"}

case "$target" in artist|professional) ;; *) echo 'Choose artist or professional.' >&2; exit 1 ;; esac
[[ "$revision" =~ ^[0-9a-f]{40}$ ]] || { echo 'Use a full Git revision, not latest.' >&2; exit 1; }
[[ -f "$env_file" ]] || { echo 'Environment file does not exist.' >&2; exit 1; }
env_file=$(cd -- "$(dirname -- "$env_file")" && pwd)/$(basename -- "$env_file")
cd "$repo_dir"
[[ "$(git rev-parse HEAD)" == "$revision" ]] || { echo 'Check out the requested revision first.' >&2; exit 1; }
[[ -z "$(git status --porcelain)" ]] || { echo 'Build deployments from a clean working tree.' >&2; exit 1; }
compose=(docker compose --env-file "$env_file" -f "$repo_dir/infra/compose.yaml")
image="pichardo-$target:$revision"
configured_images=$("${compose[@]}" config --images "$target")
printf '%s\n' "$configured_images" | grep -Fxq "$image" || {
  echo "Record $image in the selected image variable in $env_file first." >&2
  exit 1
}

read_env_var() {
  local key=$1 file=$2 line val
  line=$(grep -E "^${key}=" "$file" | tail -n 1 || true)
  val=${line#*=}
  val=${val%$'\r'}
  val=${val#\"}
  val=${val%\"}
  val=${val#\'}
  val=${val%\'}
  printf '%s' "$val"
}

build_args=()
if [[ "$target" == artist ]]; then
  sentry_dsn=$(read_env_var NEXT_PUBLIC_SENTRY_DSN "$env_file")
  if [[ -z "$sentry_dsn" ]]; then
    sentry_dsn=$(read_env_var SENTRY_DSN "$env_file")
  fi
  sentry_env=$(read_env_var SENTRY_ENVIRONMENT "$env_file")
  sentry_env=${sentry_env:-production}
  if [[ -n "$sentry_dsn" ]]; then
    build_args+=(
      --build-arg "NEXT_PUBLIC_SENTRY_DSN=$sentry_dsn"
      --build-arg "NEXT_PUBLIC_SENTRY_ENVIRONMENT=$sentry_env"
      --build-arg "NEXT_PUBLIC_SENTRY_RELEASE=$revision"
    )
  fi
  sentry_auth_token=${SENTRY_AUTH_TOKEN:-$(read_env_var SENTRY_AUTH_TOKEN "$env_file")}
  if [[ -n "$sentry_auth_token" ]]; then
    export SENTRY_AUTH_TOKEN="$sentry_auth_token"
    build_args+=(--secret id=sentry_auth_token,env=SENTRY_AUTH_TOKEN)
  fi
fi

docker build "${build_args[@]}" --file "apps/$target/Dockerfile" --target runner --tag "$image" .
unset SENTRY_AUTH_TOKEN sentry_auth_token
if [[ "$target" == artist ]]; then
  tooling_image="pichardo-artist-tools:$revision"
  "${compose[@]}" config --images artist-worker | grep -Fxq "$tooling_image" || {
    echo "Record $tooling_image in ARTIST_WORKER_IMAGE in $env_file first." >&2
    exit 1
  }
  docker build --file apps/artist/Dockerfile --target tooling --tag "$tooling_image" .
  "${compose[@]}" up -d --wait postgres
  "${compose[@]}" stop artist-worker artist
  ARTIST_IMAGE="$tooling_image" "${compose[@]}" run --rm --no-deps artist pnpm payload migrate
  "${compose[@]}" up -d --no-deps --wait artist artist-worker
else
  "${compose[@]}" up -d --no-deps --wait "$target"
fi
echo "Healthy deployment of $image."
