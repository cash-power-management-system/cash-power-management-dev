import 'dotenv/config'
import { defineConfig, env} from 'prisma/config'

const databaseUrl = process.env.NODE_ENV ==='test' && process.env.DATABASE_URL ? process.env.DATABASE_URL_TEST : env('DATABASE_URL')

export default defineConfig({
    schema: 'prisma/schema.prisma',
    migrations: {
        path: 'prisma/migrations',
        seed: 'node prisma/seed.js'
    },
    datasource: {
        url: databaseUrl
    }
})