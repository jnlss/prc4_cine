# prc4_cine

API GraphQL para la gestión de un cine (películas, salas, sesiones y reservas), hecha con **Apollo Server**, **TypeScript** y **MongoDB**.

## Requisitos

- **Node.js 22 o superior** (los scripts usan `--env-file-if-exists`, que necesita una versión reciente de Node).
- **npm** (se instala junto con Node).
- **MongoDB**: puede ser una base de datos en la nube con [MongoDB Atlas](https://www.mongodb.com/atlas) o una instancia local (con Docker o instalada en tu equipo).

## Configuración del `.env`

El proyecto lee la configuración de un archivo `.env` en la raíz. Cópialo a partir del ejemplo:

```bash
cp .env.example .env
```

y rellena los valores:

| Variable           | Descripción                                   | Valor por defecto |
| ------------------ | --------------------------------------------- | ----------------- |
| `MONGODB_URI`      | Cadena de conexión a MongoDB (**obligatoria**) | —                 |
| `MONGODB_DATABASE` | Nombre de la base de datos                    | `prc4_cine`       |
| `PORT`             | Puerto en el que escucha el servidor          | `4000`            |

Ejemplo con MongoDB Atlas:

```env
MONGODB_URI=mongodb+srv://usuario:password@cluster.mongodb.net/?retryWrites=true&w=majority
MONGODB_DATABASE=prc4_cine
PORT=4000
```

Ejemplo con MongoDB local:

```env
MONGODB_URI=mongodb://localhost:27017
MONGODB_DATABASE=prc4_cine
PORT=4000
```

> El archivo `.env` está en el `.gitignore`: no lo subas nunca al repositorio, porque contiene tus credenciales.

## Cómo levantar MongoDB

Elige una de estas opciones:

### Opción A: MongoDB Atlas (en la nube)

1. Crea una cuenta y un cluster gratuito en [MongoDB Atlas](https://www.mongodb.com/atlas).
2. En **Database Access**, crea un usuario con contraseña.
3. En **Network Access**, añade tu IP (o `0.0.0.0/0` para pruebas).
4. En **Connect → Drivers**, copia la cadena de conexión y pégala en `MONGODB_URI`, sustituyendo el usuario y la contraseña.

### Opción B: MongoDB local con Docker

```bash
docker run -d --name mongo-cine -p 27017:27017 mongo
```

Para pararlo y volver a arrancarlo más tarde:

```bash
docker stop mongo-cine
```

```bash
docker start mongo-cine
```

### Opción C: MongoDB instalado en tu equipo

Instala [MongoDB Community Server](https://www.mongodb.com/try/download/community) y arranca el servicio (en Linux, `sudo systemctl start mongod`). Usa `MONGODB_URI=mongodb://localhost:27017`.

No hace falta crear la base de datos ni las colecciones a mano: se crean solas al insertar el primer documento.

## Instalar dependencias

Desde la raíz del proyecto:

```bash
npm install
```

## Arrancar el servidor

Modo desarrollo (se reinicia solo cuando cambias el código):

```bash
npm run dev
```

Modo normal:

```bash
npm start
```

Si todo va bien, verás en la consola:

```
Conectado a Mongo
Servidor funcionando en http://localhost:4000/
```

Abre esa URL en el navegador para usar **Apollo Sandbox** y lanzar queries y mutations contra la API.

### Otros scripts

```bash
npm run typecheck
```

Comprueba los tipos de TypeScript sin ejecutar el proyecto.

## Estructura del proyecto

```
src/
├── config/db.ts             # Conexión a MongoDB y colecciones
├── models/types.ts          # Tipos de los documentos
├── schema/schema.ts         # Esquema GraphQL (typeDefs)
├── resolvers/resolvers.ts   # Resolvers de queries y mutations
└── index.ts                 # Punto de entrada: arranca Apollo Server
```
