# Despliegue de SMART Pump en `zerocopylabs.roier.systems` con Cloudflare

## Contexto arquitectónico

SMART Pump utiliza **Node.js + Express + `lowdb`** (base de datos en archivo JSON local en `data/users.json`). Debido a que `lowdb` requiere lectura y escritura persistente en sistema de archivos, la API **no puede ejecutarse únicamente en Cloudflare Workers stateless**; necesita un proceso Node.js persistente (en un VPS, servidor propio o contenedor Docker con volumen montado en `/app/data`).

A continuación se describen las dos opciones recomendadas para publicar la aplicación en `https://zerocopylabs.roier.systems` con HTTPS automático a través de Cloudflare.

---

## Variables de entorno

Crea un archivo `.env` en `deploy/.env` (no lo subas a Git) o expórtalas en tu entorno antes de levantar los servicios:

```bash
NODE_ENV=production
PORT=3001
SERVE_STATIC=true
CORS_ORIGIN=https://zerocopylabs.roier.systems

# Genera un secreto fuerte (ej. openssl rand -hex 32)
JWT_SECRET=reemplaza-con-un-secreto-seguro-de-64-caracteres

# Token del túnel obtenido en Cloudflare Zero Trust
CLOUDFLARE_TUNNEL_TOKEN=eyJhIjoi...
```

---

## Opción A (Recomendada — Más rápida y sin abrir puertos)

Un único contenedor `smart-pump` sirve tanto la API (`/api/*`) como el frontend compilado de Vite (`SERVE_STATIC=true`). El sidecar `cloudflared` establece una conexión saliente segura hacia Cloudflare Edge sin necesidad de abrir los puertos 80/443 en tu firewall ni configurar certificados TLS manualmente.

### 1. Crear el túnel en Cloudflare Zero Trust

1. Ingresa a **Cloudflare Zero Trust Dashboard** → **Networks** → **Tunnels** → **Create a tunnel**.
2. Selecciona **Cloudflared**, nómbralo `smart-pump` y copia el token (`CLOUDFLARE_TUNNEL_TOKEN`).
3. En la pestaña **Public Hostname**, agrega una ruta:
   - **Subdomain**: `zerocopylabs`
   - **Domain**: `roier.systems`
   - **Type**: `HTTP`
   - **URL**: `smart-pump:3001` *(usa `localhost:3001` si ejecutas `cloudflared` fuera de Docker)*
4. Cloudflare creará automáticamente el registro DNS **CNAME** con proxy activado (nube naranja):
   - `zerocopylabs.roier.systems` → `<tunnel-id>.cfargotunnel.com`

### 2. Levantar la app + túnel con Docker Compose

Desde la raíz del proyecto (`dev-test/`):

```bash
docker compose --env-file deploy/.env -f deploy/docker-compose.yml --profile tunnel up -d --build
```

Verifica el estado y los logs:

```bash
docker compose -f deploy/docker-compose.yml --profile tunnel ps
docker compose -f deploy/docker-compose.yml logs -f smart-pump
```

### Alternativa CLI (túnel administrado localmente)

Si prefieres ejecutar `cloudflared` directamente en el host/VPS con archivo declarativo:

```bash
# 1. Autenticar y crear el túnel
cloudflared tunnel login
cloudflared tunnel create smart-pump

# 2. Enrutar el subdominio DNS al túnel (crea el CNAME automáticamente)
cloudflared tunnel route dns smart-pump zerocopylabs.roier.systems

# 3. Copiar y editar la configuración de ejemplo (cambia service a http://localhost:3001)
cp deploy/cloudflared-config.example.yml ~/.cloudflared/config.yml

# 4. Levantar solo el contenedor de la app y luego el túnel
docker compose --env-file deploy/.env -f deploy/docker-compose.yml up -d --build
cloudflared tunnel run smart-pump
```

### 3. Verificar el despliegue

```bash
curl -i https://zerocopylabs.roier.systems/api/health
```

---

## Opción B (Cloudflare Pages + Tunnel para la API)

Ideal si deseas servir los archivos estáticos de `client/dist` desde el CDN global de **Cloudflare Pages** en `zerocopylabs.roier.systems` y exponer únicamente la API de Node.js + `lowdb` por túnel en `api.zerocopylabs.roier.systems`.

### 1. Exponer la API en `api.zerocopylabs.roier.systems`

1. En Cloudflare Zero Trust (o en `deploy/cloudflared-config.example.yml`), apunta el Public Hostname `api.zerocopylabs.roier.systems` hacia `http://smart-pump:3001`.
2. En `deploy/.env`, desactiva el servido estático y habilita CORS para el dominio de Pages:

```bash
NODE_ENV=production
SERVE_STATIC=false
CORS_ORIGIN=https://zerocopylabs.roier.systems
JWT_SECRET=reemplaza-con-un-secreto-seguro-de-64-caracteres
CLOUDFLARE_TUNNEL_TOKEN=eyJhIjoi...
```

3. Levanta la API y el túnel:

```bash
docker compose --env-file deploy/.env -f deploy/docker-compose.yml --profile tunnel up -d --build
```

### 2. Compilar y publicar el frontend en Cloudflare Pages

```bash
cd client
VITE_API_URL=https://api.zerocopylabs.roier.systems npm run build
npx wrangler pages deploy dist --project-name smart-pump
```

4. En **Cloudflare Dashboard → Workers & Pages → smart-pump → Custom domains**, vincula `zerocopylabs.roier.systems`.
   *(Opcional: si prefieres evitar CORS por completo, puedes agregar una Cloudflare Pages Function en `functions/api/[[path]].js` que haga proxy a `https://api.zerocopylabs.roier.systems`.)*

---

## Persistencia de `lowdb` y mantenimiento

- **Persistencia**: `docker-compose.yml` monta el volumen nombrado `smart_pump_data` en `/app/data`, preservando `users.json` entre reinicios y reconstrucciones de imagen.
- **Respaldo de `users.json`**:
  ```bash
  docker cp smart-pump:/app/data/users.json ./backup-users-$(date +%F).json
  ```
- **Reconstrucción sin perder datos**:
  ```bash
  docker compose --env-file deploy/.env -f deploy/docker-compose.yml --profile tunnel up -d --build
  ```
