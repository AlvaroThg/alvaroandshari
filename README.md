# Calendario de Adviento

Monolito Next.js (frontend + API + panel) con PostgreSQL. Las fotos se guardan en Cloudflare R2 (API S3) en producción y en una carpeta local en desarrollo. Todo el contenido personal (fotos, cartas, contraseñas) vive en la base de datos o en el bucket, **nunca en el repositorio**.

## Desarrollo

```bash
npm install
docker compose up -d          # PostgreSQL local
cp .env.example .env.development.local   # y ajusta (o usa el que ya existe)
npm run dev                   # http://localhost:3000
```

- Al arrancar, la app aplica las migraciones y crea las dos cuentas con `ADMIN_*` y `SHARI_*`.
- `NOW_OVERRIDE=2026-12-03T10:00:00-04:00` simula la fecha en desarrollo (en producción se ignora).
- Sin `S3_ENDPOINT`, las fotos se guardan en `./.data/uploads`.

## Producción (Dokploy)

1. En Dokploy: **Create Service → Compose**, conecta este repositorio y usa `docker-compose.prod.yml` como *Compose Path*.
2. En **Environment** define las variables de `.env.example` (sección producción): `POSTGRES_PASSWORD`, `S3_*`, `ADMIN_*`, `SHARI_*`.
3. En **Domains**: host `alvaroandshari.site`, servicio `app`, puerto `3000`, HTTPS activado.
4. En tu DNS, un registro `A` de `alvaroandshari.site` hacia la IP del servidor.
5. **Deploy**.

Los datos de PostgreSQL quedan en el volumen `pgdata`.

## Cloudflare R2

1. R2 → **Manage API Tokens** → **Create API token**.
2. Permiso **Object Read & Write**, limitado al bucket `alvaroandshari`.
3. Copia el **Access Key ID** y el **Secret Access Key** (el secreto solo se muestra una vez).
4. Variables:
   - `S3_ENDPOINT=https://<ACCOUNT_ID>.r2.cloudflarestorage.com` (sin el nombre del bucket al final)
   - `S3_REGION=auto`
   - `S3_BUCKET=alvaroandshari`
   - `S3_ACCESS_KEY_ID` y `S3_SECRET_ACCESS_KEY`
5. El bucket se queda **privado** (no actives acceso público ni CORS): la app entrega cada foto solo si el día ya está desbloqueado.

## Reglas del calendario

- Zona horaria `America/La_Paz` (misma hora que Tarija). Cada día se desbloquea a las 00:00 y los días pasados siguen abiertos.
- El orden de tipos por defecto está en `src/lib/calendar.ts` y se puede cambiar desde `/admin`.
