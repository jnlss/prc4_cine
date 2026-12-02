import { Collection, MongoClient } from "mongodb";
import type { PeliculaT, ReservaT, SalaT, SesionT } from "../models/types.js";


const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) {
    throw new Error("Falta la variable MONGODB_URI en el archivo .env");
}

const client = new MongoClient(MONGODB_URI);


let peliculasCollection: Collection<PeliculaT>;
let salasCollection: Collection<SalaT>;
let sesionesCollection: Collection<SesionT>
let reservasCollection: Collection<ReservaT>

export const connectDB = async () => {
    await client.connect();

    const db = client.db(process.env.MONGODB_DATABASE ?? "prc4_cine");

    peliculasCollection = db.collection<PeliculaT>("peliculas");

    salasCollection = db.collection<SalaT>("salas");

    sesionesCollection = db.collection<SesionT>("sesiones")

    reservasCollection = db.collection<ReservaT>("reservas")

    // Indice unico: Mongo no deja guardar dos peliculas con el mismo titulo
    await peliculasCollection.createIndexes([
        { key: { titulo: 1 }, unique: true }
    ])

    console.log("Conectado a Mongo")
};

export const getPeliculasCollection = () => {
    return peliculasCollection
}

export const getSalasCollection = () => {
    return salasCollection
}

export const getSesionesCollection = () => {
    return sesionesCollection
}

export const getReservasCollection = () => {
    return reservasCollection
}