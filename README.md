# prc4_cine

API GraphQL de un cine hecha con Apollo Server, TypeScript y MongoDB.

## Requisitos

- Node.js 22 o superior
- MongoDB (Atlas o local)

## Configuración del .env

Copia el archivo de ejemplo:

```bash
cp .env.example .env
```

Variables:

- `MONGODB_URI`: cadena de conexión a MongoDB (obligatoria)
- `MONGODB_DATABASE`: nombre de la base de datos (por defecto `prc4_cine`)
- `PORT`: puerto del servidor (por defecto `4000`)

## Levantar MongoDB

Con Atlas: crea un cluster, copia la cadena de conexión y ponla en `MONGODB_URI`.

En local con Docker:

```bash
docker run -d --name mongo-cine -p 27017:27017 mongo
```

Y en el `.env`: `MONGODB_URI=mongodb://localhost:27017`

## Instalar dependencias

```bash
npm install
```

## Arrancar el servidor

```bash
npm run dev
```

El servidor queda en http://localhost:4000/
