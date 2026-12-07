import dotenv from 'dotenv'
import { app, connectDatabase } from './app.js'

dotenv.config()

const port = Number(process.env.PORT || 3000)

async function startServer() {
  await connectDatabase()

  app.listen(port, () => {
    console.log(`Backend running on http://localhost:${port}`)
  })
}

startServer().catch((error) => {
  console.error('Failed to start server:', error)
  process.exit(1)
})
