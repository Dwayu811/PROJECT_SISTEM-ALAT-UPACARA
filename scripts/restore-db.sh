#!/usr/bin/env bash
# Pulihkan database dari file backup buatan backup-db.sh.
# Pemakaian:  ./scripts/restore-db.sh backups/toko_upacara-YYYYMMDD-HHMMSS.dump
# PERHATIAN: semua data di database saat ini akan DIGANTI dengan isi backup.
set -euo pipefail
export PATH="$PATH:/usr/local/bin:/opt/homebrew/bin:$HOME/.docker/bin"

FILE="${1:-}"
if [ -z "$FILE" ] || [ ! -f "$FILE" ]; then
  echo "Pemakaian: $0 <file backup .dump>" >&2
  exit 1
fi
FILE="$(cd "$(dirname "$FILE")" && pwd)/$(basename "$FILE")"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

echo "Database toko_upacara akan diganti dengan isi: $FILE"
read -r -p "Ketik PULIHKAN untuk melanjutkan: " answer
[ "$answer" = "PULIHKAN" ] || { echo "Dibatalkan."; exit 1; }

# Backup keadaan sekarang dulu, untuk berjaga-jaga.
"$ROOT/scripts/backup-db.sh"

docker compose stop api
docker compose exec -T db pg_restore -U toko -d toko_upacara --clean --if-exists --no-owner < "$FILE"
docker compose start api
echo "Database berhasil dipulihkan dari $FILE"
