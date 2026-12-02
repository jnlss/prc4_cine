import { Collection, MongoClient } from "mongodb";
import type { PeliculaT, ReservaT, SalaT, SesionT } from "../models/types.js";


const client = new MongoClient("mongodb+srv://xxx:yyy@zzz.psg05yw.mongodb.net/");


let peliculasCollection: Collection<PeliculaT>;
let salasCollection: Collection<SalaT>;
let sesionesCollection: Collection<SesionT>
let reservasCollection: Collection<ReservaT>

export const connectDB = async () => {
    await client.connect();

    const db = client.db("Cluster0");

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