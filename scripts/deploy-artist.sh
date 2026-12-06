#!/usr/bin/env bash
set -euo pipefail
umask 077

repo_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
env_file=${1:-"$repo_dir/infra/.env"}
backup_root=${BACKUP_ROOT:-"$repo_dir/backups"}
default_media_dir=${MEDIA_HOST_DIR:-"$repo_dir/media"}
default_artist_url=${ARTIST_URL:-https://allanpichardo.com}

require_cmd() {
  command -v "$1" >/dev/null 2>&1 || {
    echo "Missing required command: $1" >&2
    exit 1
  }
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

set_env_var() {
  local key=$1 value=$2 file=$3 tmp
  tmp=$(mktemp "${file}.tmp.XXXXXX")
  chmod 600 "$tmp"
  if grep -qE "^${key}=" "$file"; then
    awk -v k="$key" -v v="$value" '
      BEGIN { done = 0 }
      index($0, k "=") == 1 && !done { print k "=" v; done = 1; next }
      { print }
    ' "$file" > "$tmp"
  else
    cat "$file" > "$tmp"
    printf '%s=%s\n' "$key" "$value" >> "$tmp"
  fi
  mv -- "$tmp" "$file"
  chmod 600 "$file"
}

run_root() {
  if [[ ${EUID:-$(id -u)} -eq 0 ]]; then
    "$@"
  else
    sudo "$@"
  fi
}

for cmd in docker git openssl curl awk grep; do
  require_cmd "$cmd"
done
docker compose version >/dev/null 2>&1 || {
  echo 'Docker Compose plugin is required.' >&2
  exit 1
}
docker info >/dev/null 2>&1 || {
  echo 'Cannot reach Docker daemon. Ensure Docker is running and your user has permission.' >&2
  exit 1
}

cd "$repo_dir"

if [[ -n "$(git status --porcelain)" ]]; then
  echo 'Working tree is not clean. Commit or stash changes before deploying.' >&2
  exit 1
fi

if [[ "${SKIP_PULL:-0}" != 1 ]] && git symbolic-ref -q HEAD >/dev/null 2>&1 \
  && git rev-parse --abbrev-ref --symbolic-full-name '@{u}' >/dev/null 2>&1; then
  echo '==> Pulling latest commits...'
  git pull --ff-only
fi

revision=$(git rev-parse HEAD)
echo "==> Deploying artist at revision $revision"

mkdir -p -- "$(dirname -- "$env_file")"
env_file=$(cd -- "$(dirname -- "$env_file")" && pwd)/$(basename -- "$env_file")
created_env=0

if [[ ! -f "$env_file" ]]; then
  echo "==> Creating $env_file with generated secrets..."
  cp "$repo_dir/infra/.env.example" "$env_file"
  chmod 600 "$env_file"
  set_env_var POSTGRES_PASSWORD "$(openssl rand -hex 32)" "$env_file"
  set_env_var PAYLOAD_SECRET "$(openssl rand -hex 32)" "$env_file"
  set_env_var MEDIA_HOST_DIR "$default_media_dir" "$env_file"
  set_env_var ARTIST_URL "$default_artist_url" "$env_file"
  set_env_var ARTIST_IMAGE "pichardo-artist:$revision" "$env_file"
  set_env_var ARTIST_WORKER_IMAGE "pichardo-artist-tools:$revision" "$env_file"
  created_env=1
fi

media_host_dir=$(read_env_var MEDIA_HOST_DIR "$env_file")
artist_port=$(read_env_var ARTIST_PORT "$env_file")
artist_port=${artist_port:-3000}
artist_url=$(read_env_var ARTIST_URL "$env_file")
artist_url=${artist_url:-https://allanpichardo.com}

if [[ -z "$media_host_dir" || "$media_host_dir" != /* ]]; then
  echo "MEDIA_HOST_DIR in $env_file must be an absolute path." >&2
  exit 1
fi

if [[ ! -d "$media_host_dir" ]]; then
  echo "==> Creating media directory $media_host_dir (owner 1001:1001, mode 750)..."
  run_root install -d -o 1001 -g 1001 -m 750 "$media_host_dir"
else
  owner=$(stat -c '%u:%g' "$media_host_dir" 2>/dev/null || stat -f '%u:%g' "$media_host_dir")
  if [[ "$owner" != '1001:1001' ]]; then
    echo "==> Fixing ownership on $media_host_dir (currently $owner, expected 1001:1001)..."
    run_root chown 1001:1001 "$media_host_dir"
    run_root chmod 750 "$media_host_dir"
  fi
fi

compose=(docker compose --env-file "$env_file" -f "$repo_dir/infra/compose.yaml")

existing_artist=$("${compose[@]}" ps -aq artist 2>/dev/null || true)
existing_postgres=$("${compose[@]}" ps -aq postgres 2>/dev/null || true)

if [[ -n "$existing_artist" && -n "$existing_postgres" && "${SKIP_BACKUP:-0}" != 1 ]]; then
  echo "==> Backing up existing artist database and media to $backup_root..."
  if [[ ! -d "$backup_root" ]]; then
    if ! mkdir -p -- "$backup_root" 2>/dev/null; then
      run_root install -d -o "$(id -u)" -g "$(id -g)" -m 700 "$backup_root"
    fi
  fi
  bash "$repo_dir/scripts/backup.sh" "$env_file" "$backup_root"
fi

set_env_var ARTIST_IMAGE "pichardo-artist:$revision" "$env_file"
set_env_var ARTIST_WORKER_IMAGE "pichardo-artist-tools:$revision" "$env_file"

"${compose[@]}" config --quiet

if [[ -z "$existing_artist" ]]; then
  tooling_image="pichardo-artist-tools:$revision"
  echo "==> Building artist tooling image for initial setup..."
  docker build --file apps/artist/Dockerfile --target tooling --tag "$tooling_image" .

  echo '==> Starting PostgreSQL and applying initial migrations...'
  "${compose[@]}" up -d --wait postgres
  ARTIST_IMAGE="$tooling_image" "${compose[@]}" run --rm --no-deps artist pnpm payload migrate

  user_count=$("${compose[@]}" exec -T postgres sh -c \
    'PGPASSWORD="$POSTGRES_PASSWORD" psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "SELECT count(*) FROM users"' | tr -d '[:space:]')

  if [[ "${user_count:-0}" == 0 ]]; then
    echo '==> No administrator exists yet. Create the initial Payload admin account:'
    admin_email=${ADMIN_EMAIL:-}
    admin_password=${ADMIN_PASSWORD:-}
    while [[ -z "$admin_email" ]]; do
      read -r -p 'Administrator email: ' admin_email
    done
    while [[ ${#admin_password} -lt 16 ]]; do
      read -r -s -p 'Administrator password (min 16 chars): ' admin_password
      echo
      if [[ ${#admin_password} -lt 16 ]]; then
        echo 'Password must be at least 16 characters.' >&2
        admin_password=''
        continue
      fi
      read -r -s -p 'Confirm password: ' admin_password_confirm
      echo
      if [[ "$admin_password" != "$admin_password_confirm" ]]; then
        echo 'Passwords did not match. Try again.' >&2
        admin_password=''
      fi
      unset admin_password_confirm
    done
    export ADMIN_EMAIL="$admin_email" ADMIN_PASSWORD="$admin_password"
    ARTIST_IMAGE="$tooling_image" "${compose[@]}" run --rm --no-deps \
      -e ADMIN_EMAIL -e ADMIN_PASSWORD artist pnpm bootstrap
    unset ADMIN_EMAIL ADMIN_PASSWORD admin_email admin_password
  else
    echo "==> Existing administrator found ($user_count user(s)); skipping bootstrap."
  fi
fi

echo '==> Running deployment...'
bash "$repo_dir/scripts/deploy.sh" artist "$revision" "$env_file"

echo '==> Verifying health and service status...'
curl --fail --silent --show-error "http://127.0.0.1:${artist_port}/health"
echo
"${compose[@]}" ps postgres artist artist-worker

echo
echo "Artist app is live locally at http://127.0.0.1:${artist_port} (public origin: ${artist_url})."
echo "Ensure your host cloudflared tunnel maps allanpichardo.com -> http://localhost:${artist_port}."
if [[ "$created_env" == 1 ]]; then
  echo "IMPORTANT: Back up $env_file (especially PAYLOAD_SECRET and POSTGRES_PASSWORD) to a secure location."
fi
