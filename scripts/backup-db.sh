#!/usr/bin/env bash
# Backup database PostgreSQL dari container Docker Compose ke folder backups/.
# Pemakaian:  ./scripts/backup-db.sh
# Variabel opsional:
#   BACKUP_DIR      folder tujuan (default: <project>/backups)
#   KEEP_DAYS       hapus backup yang lebih tua dari N hari (default: 14)
#   COMPOSE_PROJECT_NAME  nama project Compose bila bukan default
set -euo pipefail

# Cron tidak membawa PATH lengkap; tambahkan lokasi umum docker.
export PATH="$PATH:/usr/local/bin:/opt/homebrew/bin:$HOME/.docker/bin"

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BACKUP_DIR="${BACKUP_DIR:-$ROOT/backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
STAMP="$(date +%Y%m%d-%H%M%S)"
FILE="$BACKUP_DIR/toko_upacara-$STAMP.dump"

mkdir -p "$BACKUP_DIR"
cd "$ROOT"

if ! docker compose ps --status running --services | grep -qx db; then
  echo "Container database tidak jalan. Jalankan dulu: docker compose up -d" >&2
  exit 1
fi

# Tulis ke file sementara dulu, supaya backup gagal tidak meninggalkan file rusak.
docker compose exec -T db pg_dump -U toko -d toko_upacara --format=custom > "$FILE.tmp"
mv "$FILE.tmp" "$FILE"
echo "Backup tersimpan: $FILE ($(du -h "$FILE" | cut -f1))"

find "$BACKUP_DIR" -name 'toko_upacara-*.dump' -type f -mtime +"$KEEP_DAYS" -print -delete \
  | sed 's/^/Dihapus (lebih dari '"$KEEP_DAYS"' hari): /'
