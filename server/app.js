import express from 'express'
import cors from 'cors'
import mongoose from 'mongoose'

const app = express()
let databaseConnection

app.use(cors())
app.use(express.json({ limit: '4.3mb' }))

const profileSchema = new mongoose.Schema(
  {
    name: String,
    loginNumber: String,
    avatarImage: String,
    avatarFileName: String,
    frontCardImage: String,
    frontCardFileName: String,
    backCardImage: String,
    backCardFileName: String,
    electronicCardImage: String,
    electronicCardFileName: String,
    citizenQrImage: String,
    citizenQrFileName: String,
  },
  { timestamps: true },
)

const Profile = mongoose.models.Profile || mongoose.model('Profile', profileSchema)

const defaultProfile = {
  name: 'NGUYỄN KIỀU LINH',
  loginNumber: '03*********44',
  avatarImage: '',
  avatarFileName: '',
  frontCardImage: '',
  frontCardFileName: '',
  backCardImage: '',
  backCardFileName: '',
  electronicCardImage: '',
  electronicCardFileName: '',
  citizenQrImage: '',
  citizenQrFileName: '',
}

async function connectDatabase() {
  const mongoUri = process.env.MONGODB_URI
  if (!mongoUri) {
    throw new Error('MONGODB_URI is not configured')
  }

  if (mongoose.connection.readyState === 1) return
  if (mongoose.connection.readyState !== 2) databaseConnection = undefined

  if (!databaseConnection) {
    databaseConnection = mongoose.connect(mongoUri).catch((error) => {
      databaseConnection = undefined
      throw error
    })
  }

  await databaseConnection
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' })
})

app.post('/api/images', async (req, res) => {
  const apiKey = process.env.IMGBB_API_KEY
  const image = req.body?.image

  if (!apiKey) {
    return res.status(503).json({ error: 'Chưa cấu hình IMGBB_API_KEY trong biến môi trường' })
  }

  if (typeof image !== 'string') {
    return res.status(400).json({ error: 'Ảnh tải lên không hợp lệ' })
  }

  const imageMatch = /^data:image\/[a-zA-Z0-9.+-]+;base64,([A-Za-z0-9+/]+={0,2})$/.exec(image)
  const base64Image = imageMatch?.[1]
  if (!base64Image) {
    return res.status(400).json({ error: 'Ảnh tải lên không hợp lệ' })
  }

  if (base64Image.length > 4 * 1024 * 1024) {
    return res.status(413).json({ error: 'Ảnh không được vượt quá 3 MB' })
  }

  try {
    const formData = new FormData()
    formData.append('image', base64Image)
    const uploadResponse = await fetch(`https://api.imgbb.com/1/upload?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      body: formData,
    })
    const result = await uploadResponse.json()

    if (!uploadResponse.ok || !result.success || typeof result.data?.url !== 'string') {
      console.error('ImgBB upload rejected the image:', result.error?.message || uploadResponse.status)
      return res.status(502).json({ error: 'ImgBB không thể lưu ảnh. Hãy kiểm tra API key và thử lại.' })
    }

    res.json({ url: result.data.url })
  } catch (error) {
    console.error('ImgBB upload failed:', error)
    res.status(502).json({ error: 'Không thể kết nối ImgBB để lưu ảnh' })
  }
})

app.get('/api/profile', async (_req, res) => {
  try {
    await connectDatabase()
    const profile = await Profile.findOne().sort({ createdAt: -1 })

    if (!profile) {
      const newProfile = await Profile.create(defaultProfile)
      return res.json(newProfile)
    }

    res.json(profile)
  } catch (error) {
    console.error('Get profile error:', error)
    res.status(500).json({ error: 'Không thể đọc thông tin hồ sơ' })
  }
})

app.put('/api/profile', async (req, res) => {
  try {
    await connectDatabase()
    const profileData = Object.fromEntries(
      Object.keys(defaultProfile).map((field) => [
        field,
        req.body?.[field] ?? defaultProfile[field],
      ]),
    )
    const profile = await Profile.findOneAndUpdate(
      {},
      profileData,
      { new: true, upsert: true, setDefaultsOnInsert: true, sort: { createdAt: -1 } },
    )

    res.json(profile)
  } catch (error) {
    console.error('Save profile error:', error)
    res.status(500).json({ error: 'Không thể lưu thông tin hồ sơ' })
  }
})

export { app, connectDatabase }
