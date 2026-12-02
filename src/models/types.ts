import type { ObjectId } from "mongodb"

export type EstadoSesion = "programada" | "cancelada"
export type EstadoReserva = "confirmada" | "cancelada"

export type PeliculaT = {
    id?: ObjectId,
    titulo: string,
    duracionMin: number,
    edadMinima: number,
    genero: string
}

export type SalaT = {
    id?: ObjectId,
    nombre: string,
    filas: number,
    butacasPorFila: number
}

export type SesionT = {
    id?: ObjectId,
    peliculaId: ObjectId,
    salaId: ObjectId,
    inicio: Date,
    precio: number,
    estado: EstadoSesion
}

export type ButacaT = {
    fila: number,
    numero: number
}

export type ReservaT = {
    id?: ObjectId,
    sesionId: ObjectId,
    cliente: string,
    butacas: ButacaT[],
    importe: number,
    estado: EstadoReserva,
    creadaEn: Date
}
