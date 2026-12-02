import { Collection, MongoServerError, ObjectId } from "mongodb"
import type { Filter } from "mongodb"
import { getPeliculasCollection, getSalasCollection, getSesionesCollection, getReservasCollection } from "../config/db.js"
import type { ButacaT, PeliculaT, ReservaT, SalaT, SesionT } from "../models/types.js"
import { GraphQLError } from "graphql"


// const checkPeliculasExisten = async (peliculas: ObjectId[]) => {
//     const collection = getPeliculasCollection();
//     const peliculasQueExisten = await collection.find({id: {$in: peliculas}}).toArray()

//     if(peliculasQueExisten.length !== peliculas.length){
//         throw new Error("Algunas peliculas no existen")
//     }
// }

// const checkSalasExisten = async (salas: ObjectId[]) => {
//     const collection = getSalasCollection()
//     const salasQueExisten = await collection.find({id: {$in: salas}}).toArray()

//     if(salasQueExisten.length !== salas.length){
//         throw new Error("Algunas salas no existen")
//     }
// }

const checkGeneroExiste = async (genero: string) => {
    const collection = getPeliculasCollection()
    const peliculaConGenero = await collection.findOne({genero})

    if(!peliculaConGenero){
        throw new Error(`No existe ninguna pelicula del genero ${genero}`)
    }
}

const parseFecha = (fecha: string, nombre: string) => {
    const date = new Date(fecha)

    if(isNaN(date.getTime())){
        throw badUserInput(`La fecha ${nombre} no es valida: ${fecha}`)
    }

    return date
}

// Comprueba que el cliente es un email y lo devuelve en minusculas
const normalizarCliente = (cliente: string) => {
    const email = cliente.trim().toLowerCase()
    const formatoEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

    if(!formatoEmail.test(email)){
        throw new GraphQLError(`El cliente debe ser un email valido: ${cliente}`, {
            extensions: { code: "BAD_USER_INPUT" }
        })
    }

    return email
}

const badUserInput = (mensaje: string) => {
    return new GraphQLError(mensaje, { extensions: { code: "BAD_USER_INPUT" } })
}

// Texto obligatorio: no puede estar vacio ni ser solo espacios
const checkTexto = (valor: string, campo: string) => {
    const texto = valor.trim()

    if(texto.length === 0){
        throw badUserInput(`El campo ${campo} es obligatorio`)
    }

    return texto
}

// Entero mayor que 0
const checkEnteroPositivo = (valor: number, campo: string) => {
    if(!Number.isInteger(valor) || valor <= 0){
        throw badUserInput(`El campo ${campo} debe ser un entero mayor que 0`)
    }

    return valor
}

const EDADES_VALIDAS = [0, 7, 12, 16, 18]

const checkEdadMinima = (edad: number) => {
    if(!EDADES_VALIDAS.includes(edad)){
        throw badUserInput(`edadMinima debe ser uno de estos valores: ${EDADES_VALIDAS.join(", ")}`)
    }

    return edad
}

// Error 11000 = Mongo ha rechazado el documento por el indice unico
const esClaveDuplicada = (error: unknown) => {
    return error instanceof MongoServerError && error.code === 11000
}

const notFound = (mensaje: string) => {
    return new GraphQLError(mensaje, { extensions: { code: "NOT_FOUND" } })
}

// extra permite añadir datos al error (por ejemplo, las butacas ocupadas)
const conflict = (mensaje: string, extra: Record<string, unknown> = {}) => {
    return new GraphQLError(mensaje, { extensions: { code: "CONFLICT", ...extra } })
}

// Convierte un id de GraphQL en ObjectId, o da BAD_USER_INPUT si no tiene formato valido
const parseId = (id: string, campo: string) => {
    if(!ObjectId.isValid(id)){
        throw badUserInput(`El campo ${campo} no es un id valido: ${id}`)
    }

    return new ObjectId(id)
}

const MINUTOS_LIMPIEZA = 15

// fin = inicio + duracion de la pelicula + 15 minutos de limpieza
const calcularFin = (inicio: Date, duracionMin: number) => {
    return new Date(inicio.getTime() + (duracionMin + MINUTOS_LIMPIEZA) * 60 * 1000)
}

// Busca si alguna sesion programada de la sala se solapa con [inicio, fin)
const buscarSesionSolapada = async (salaId: ObjectId, inicio: Date, fin: Date) => {
    // Solo pueden chocar las que empiezan antes de que acabe la nueva
    const candidatas = await getSesionesCollection()
        .find({salaId, estado: "programada", inicio: {$lt: fin}})
        .toArray()

    if(candidatas.length === 0) return null

    // Necesitamos la duracion de sus peliculas para calcular su fin
    const peliculaIds = candidatas.map(s => s.peliculaId)
    const peliculas = await getPeliculasCollection().find({_id: {$in: peliculaIds}}).toArray()
    const duraciones = new Map(peliculas.map(p => [p._id.toString(), p.duracionMin]))

    return candidatas.find(s => {
        const duracion = duraciones.get(s.peliculaId.toString()) ?? 0
        const finExistente = calcularFin(s.inicio, duracion)
        // Dos intervalos se solapan si cada uno empieza antes de que acabe el otro
        return s.inicio < fin && finExistente > inicio
    }) ?? null
}

const MIN_BUTACAS_RESERVA = 1
const MAX_BUTACAS_RESERVA = 6
const MAX_BUTACAS_CLIENTE_SESION = 10

// Clave de texto para comparar butacas: {fila: 3, numero: 5} -> "3-5"
const claveButaca = (butaca: ButacaT) => `${butaca.fila}-${butaca.numero}`

const textoButacas = (butacas: ButacaT[]) => {
    return butacas.map(b => `fila ${b.fila} numero ${b.numero}`).join(", ")
}

// Entre 1 y 6 butacas y sin repetidas en la misma peticion
const checkButacasPeticion = (butacas: ButacaT[]) => {
    if(butacas.length < MIN_BUTACAS_RESERVA || butacas.length > MAX_BUTACAS_RESERVA){
        throw badUserInput(`Hay que reservar entre ${MIN_BUTACAS_RESERVA} y ${MAX_BUTACAS_RESERVA} butacas`)
    }

    const claves = new Set(butacas.map(claveButaca))
    if(claves.size !== butacas.length){
        throw badUserInput("Hay butacas repetidas en la peticion")
    }
}

// Cada butaca tiene que existir en la sala (fila y numero dentro de rango)
const checkButacasEnSala = (butacas: ButacaT[], sala: SalaT) => {
    const fueraDeRango = butacas.filter(b =>
        !Number.isInteger(b.fila) || !Number.isInteger(b.numero) ||
        b.fila < 1 || b.fila > sala.filas ||
        b.numero < 1 || b.numero > sala.butacasPorFila
    )

    if(fueraDeRango.length > 0){
        throw badUserInput(`Estas butacas no existen en la sala: ${textoButacas(fueraDeRango)}`)
    }
}

// importe = precio x butacas; con 4 o mas, 10% de descuento redondeado hacia abajo.
// precio es Int (centimos), asi que redondear al centimo es Math.floor
const calcularImporte = (precio: number, numButacas: number) => {
    const total = precio * numButacas

    if(numButacas >= 4){
        // total * 9 / 10 en vez de total * 0.9 para evitar errores de decimales
        return Math.floor(total * 9 / 10)
    }

    return total
}

export const resolvers = {
    Query:{
        peliculas: async (_: unknown, args: {genero?: string}) => {
            const { genero } = args
            const collection = getPeliculasCollection()

            if(!genero){
                return collection.find().toArray()
            }

            await checkGeneroExiste(genero)
            return collection.find({genero}).toArray()
        },
        pelicula: (_: unknown, args: {id: string}) => {
            const id = parseId(args.id, "id")
            const collection = getPeliculasCollection()
            return collection.findOne({_id: id})
        },
        sesiones: async (_: unknown, args: {peliculaId?: string, desde?: string, hasta?: string, pagina?: number, limite?: number}) => {
            const { peliculaId, desde, hasta } = args
            const pagina = args.pagina ?? 1
            const limite = args.limite ?? 10

            if(pagina < 1 || limite < 1){
                throw new Error("pagina y limite deben ser mayores que 0")
            }

            // Construimos el filtro solo con los argumentos que nos han pasado
            const filtro: Filter<SesionT> = {}

            if(peliculaId){
                filtro.peliculaId = parseId(peliculaId, "peliculaId")
            }

            if(desde || hasta){
                const rango: {$gte?: Date, $lte?: Date} = {}
                if(desde) rango.$gte = parseFecha(desde, "desde")
                if(hasta) rango.$lte = parseFecha(hasta, "hasta")
                filtro.inicio = rango
            }

            const collection = getSesionesCollection()

            const totalElementos = await collection.countDocuments(filtro)
            const datos = await collection.find(filtro)
                .sort({inicio: 1})
                .skip((pagina - 1) * limite)
                .limit(limite)
                .toArray()

            return {
                datos,
                pagina,
                limite,
                totalElementos,
                totalPaginas: Math.ceil(totalElementos / limite)
            }
        },
        sesion: (_: unknown, args: {id: string}) => {
            const id = parseId(args.id, "id")
            const collection = getSesionesCollection()
            return collection.findOne({_id: id})
        },
        reservasCliente: (_: unknown, args: {cliente: string}) => {
            const cliente = normalizarCliente(args.cliente)
            const collection = getReservasCollection()
            return collection.find({cliente}).sort({creadaEn: -1}).toArray()
        }
    },
    Mutation:{
        crearPelicula: async (_: unknown, args: {input: {titulo: string, duracionMin: number, edadMinima: number, genero: string}}) => {
            const { input } = args

            const nuevaPelicula: PeliculaT = {
                titulo: checkTexto(input.titulo, "titulo"),
                duracionMin: checkEnteroPositivo(input.duracionMin, "duracionMin"),
                edadMinima: checkEdadMinima(input.edadMinima),
                genero: checkTexto(input.genero, "genero")
            }

            const collection = getPeliculasCollection()

            try {
                const { insertedId } = await collection.insertOne(nuevaPelicula)
                return { _id: insertedId, ...nuevaPelicula }
            } catch (error) {
                // El indice unico de titulo es el que detecta la pelicula repetida
                if(esClaveDuplicada(error)){
                    throw new GraphQLError(`Ya existe una pelicula con el titulo ${nuevaPelicula.titulo}`, {
                        extensions: { code: "CONFLICT" }
                    })
                }
                throw error
            }
        },
        crearSala: async (_: unknown, args: {input: {nombre: string, filas: number, butacasPorFila: number}}) => {
            const { input } = args

            // aforo no se guarda: se calcula en el resolver Sala.aforo
            const nuevaSala: SalaT = {
                nombre: checkTexto(input.nombre, "nombre"),
                filas: checkEnteroPositivo(input.filas, "filas"),
                butacasPorFila: checkEnteroPositivo(input.butacasPorFila, "butacasPorFila")
            }

            const collection = getSalasCollection()
            const { insertedId } = await collection.insertOne(nuevaSala)

            return { _id: insertedId, ...nuevaSala }
        },
        crearSesion: async (_: unknown, args: {input: {pelicula: string, sala: string, inicio: string, precio: number}}) => {
            const { input } = args

            // 1. Validaciones de los datos de entrada
            const peliculaId = parseId(input.pelicula, "pelicula")
            const salaId = parseId(input.sala, "sala")
            const precio = checkEnteroPositivo(input.precio, "precio")

            const inicio = parseFecha(input.inicio, "inicio")
            if(inicio.getTime() <= Date.now()){
                throw badUserInput("No se puede crear una sesion en el pasado")
            }

            // 2. La pelicula y la sala tienen que existir
            const pelicula = await getPeliculasCollection().findOne({_id: peliculaId})
            if(!pelicula){
                throw notFound(`No existe la pelicula ${input.pelicula}`)
            }

            const sala = await getSalasCollection().findOne({_id: salaId})
            if(!sala){
                throw notFound(`No existe la sala ${input.sala}`)
            }

            // 3. La sala no puede tener otra sesion que se solape
            const fin = calcularFin(inicio, pelicula.duracionMin)
            const solapada = await buscarSesionSolapada(salaId, inicio, fin)

            if(solapada){
                throw conflict(`La sala ya tiene la sesion ${solapada._id.toString()} que empieza ${solapada.inicio.toISOString()} y se solapa con esta`)
            }

            // 4. Se guarda la sesion (fin no se guarda, se calcula)
            const nuevaSesion: SesionT = {
                peliculaId,
                salaId,
                inicio,
                precio,
                estado: "programada"
            }

            const { insertedId } = await getSesionesCollection().insertOne(nuevaSesion)

            return { _id: insertedId, ...nuevaSesion }
        },
        cancelarSesion: async (_: unknown, args: {id: string}) => {
            const id = parseId(args.id, "id")
            const collection = getSesionesCollection()

            const sesion = await collection.findOne({_id: id})
            if(!sesion){
                throw notFound(`No existe la sesion ${args.id}`)
            }
            if(sesion.estado === "cancelada"){
                throw conflict("La sesion ya estaba cancelada")
            }

            const sesionCancelada = await collection.findOneAndUpdate(
                {_id: id},
                {$set: {estado: "cancelada"}},
                {returnDocument: "after"}
            )

            return sesionCancelada
        },
        reservar: async (_: unknown, args: {sesionId: string, cliente: string, butacas: ButacaT[]}) => {
            // 1. Validaciones de la peticion (sin ir a la base de datos)
            const cliente = normalizarCliente(args.cliente)
            const butacas = args.butacas.map(b => ({fila: b.fila, numero: b.numero}))
            checkButacasPeticion(butacas)
            const sesionId = parseId(args.sesionId, "sesionId")

            // 2. La sesion tiene que existir, no estar cancelada y no haber empezado
            const sesion = await getSesionesCollection().findOne({_id: sesionId})
            if(!sesion){
                throw notFound(`No existe la sesion ${args.sesionId}`)
            }
            if(sesion.estado === "cancelada"){
                throw conflict("No se puede reservar en una sesion cancelada")
            }
            if(sesion.inicio.getTime() <= Date.now()){
                throw conflict("No se puede reservar en una sesion que ya ha empezado")
            }

            // 3. Cada butaca tiene que existir en la sala
            const sala = await getSalasCollection().findOne({_id: sesion.salaId})
            if(!sala){
                throw notFound("La sala de la sesion no existe")
            }
            checkButacasEnSala(butacas, sala)

            // 4. Ninguna butaca puede estar ocupada por una reserva confirmada
            const reservasCollection = getReservasCollection()
            const reservasConfirmadas = await reservasCollection
                .find({sesionId, estado: "confirmada"})
                .toArray()

            const ocupadas = new Set(reservasConfirmadas.flatMap(r => r.butacas.map(claveButaca)))
            const yaOcupadas = butacas.filter(b => ocupadas.has(claveButaca(b)))

            if(yaOcupadas.length > 0){
                throw conflict(`Estas butacas ya estan ocupadas: ${textoButacas(yaOcupadas)}`, {
                    butacasOcupadas: yaOcupadas
                })
            }

            // 5. Un cliente no puede tener mas de 10 butacas en la misma sesion
            const butacasDelCliente = reservasConfirmadas
                .filter(r => r.cliente === cliente)
                .reduce((total, r) => total + r.butacas.length, 0)

            if(butacasDelCliente + butacas.length > MAX_BUTACAS_CLIENTE_SESION){
                throw conflict(`El cliente ya tiene ${butacasDelCliente} butacas en esta sesion y no puede pasar de ${MAX_BUTACAS_CLIENTE_SESION}`)
            }

            // 6. Todo correcto: una sola reserva con todas las butacas (todo o nada)
            const nuevaReserva: ReservaT = {
                sesionId,
                cliente,
                butacas,
                importe: calcularImporte(sesion.precio, butacas.length),
                estado: "confirmada",
                creadaEn: new Date()
            }

            const { insertedId } = await reservasCollection.insertOne(nuevaReserva)

            return { _id: insertedId, ...nuevaReserva }
        },
        cancelarReserva: async (_: unknown, args: {id: string}) => {
            const id = parseId(args.id, "id")
            const collection = getReservasCollection()

            const reserva = await collection.findOne({_id: id})
            if(!reserva){
                throw notFound(`No existe la reserva ${args.id}`)
            }
            if(reserva.estado === "cancelada"){
                throw conflict("La reserva ya estaba cancelada")
            }

            // Al pasar a "cancelada" sus butacas quedan libres para otras reservas
            const reservaCancelada = await collection.findOneAndUpdate(
                {_id: id},
                {$set: {estado: "cancelada"}},
                {returnDocument: "after"}
            )

            return reservaCancelada
        }
    },
    Sala: {
        aforo: (parent: SalaT) => parent.filas * parent.butacasPorFila
    },
    Sesion: {
        // inicio se guarda como Date: lo devolvemos como texto ISO
        inicio: (parent: SesionT) => parent.inicio.toISOString(),
        // fin no se guarda: se calcula con la duracion de la pelicula
        fin: async (parent: SesionT) => {
            const pelicula = await getPeliculasCollection().findOne({_id: parent.peliculaId})
            if(!pelicula){
                throw notFound("La pelicula de la sesion no existe")
            }
            return calcularFin(parent.inicio, pelicula.duracionMin).toISOString()
        }
    }
}