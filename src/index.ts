import { ApolloServer } from "@apollo/server";
import { startStandaloneServer } from "@apollo/server/standalone";
import { typeDefs } from "./schema/schema.js";
import { resolvers } from "./resolvers/resolvers.js";
import { connectDB } from "./config/db.js";




const server = new ApolloServer({
    typeDefs,
    resolvers
});

const startServer = async () => {

    await connectDB();

    const { url } = await startStandaloneServer(server,{
        listen: {port: Number(process.env.PORT ?? 4000)}
    });

    console.log(`Servidor funcionando en ${url}`);

};


startServer();