#!/usr/bin/env bash
# Backup diario de la base de producción. Guarda un .sql.gz por día y borra los de más de 14 días.
# Se programa con cron (ver README del servidor). No incluye el archivo .env ni KEYS_SECRET:
# guardá KEYS_SECRET aparte (gestor de contraseñas); sin él, las claves de API del backup no se pueden leer.
set -euo pipefail
cd "$(dirname "$0")"
DEST="${BACKUP_DIR:-$HOME/backups/curso}"
mkdir -p "$DEST"
FILE="$DEST/curso-$(date +%Y-%m-%d_%H%M).sql.gz"
docker compose exec -T db pg_dump -U curso --no-owner curso | gzip > "$FILE.tmp"
gzip -t "$FILE.tmp"            # verifica que el archivo no esté corrupto
mv "$FILE.tmp" "$FILE"
find "$DEST" -name 'curso-*.sql.gz' -mtime +14 -delete
echo "Backup OK: $FILE ($(du -h "$FILE" | cut -f1))"
