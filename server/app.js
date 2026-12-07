import express from 'express'
import cors from 'cors'
import mongoose from 'mongoose'
import { randomUUID } from 'node:crypto'
import { del, put } from '@vercel/blob'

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

const profileImageFields = [
  'avatarImage',
  'frontCardImage',
  'backCardImage',
  'electronicCardImage',
  'citizenQrImage',
]

function isProfileBlobUrl(value) {
  if (typeof value !== 'string') return false

  try {
    const url = new URL(value)
    return url.protocol === 'https:'
      && url.hostname.endsWith('.public.blob.vercel-storage.com')
      && url.pathname.startsWith('/profile-images/')
  } catch {
    return false
  }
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
  const image = req.body?.image

  if (typeof image !== 'string') {
    return res.status(400).json({ error: 'Ảnh tải lên không hợp lệ' })
  }

  const imageMatch = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/]+={0,2})$/.exec(image)
  if (!imageMatch) {
    return res.status(400).json({ error: 'Ảnh tải lên không hợp lệ' })
  }

  const [, contentType, base64Image] = imageMatch
  const imageBuffer = Buffer.from(base64Image, 'base64')
  if (imageBuffer.byteLength > 3 * 1024 * 1024) {
    return res.status(413).json({ error: 'Ảnh không được vượt quá 3 MB' })
  }

  try {
    const extension = contentType.split('/')[1].replace(/[^a-zA-Z0-9]/g, '') || 'image'
    const blob = await put(`profile-images/${randomUUID()}.${extension}`, imageBuffer, {
      access: 'public',
      addRandomSuffix: true,
      contentType,
    })
    res.json({ url: blob.url })
  } catch (error) {
    console.error('Vercel Blob upload failed:', error)
    res.status(502).json({ error: 'Không thể lưu ảnh vào Vercel Blob. Kiểm tra Blob Store đã kết nối với project.' })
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
    const previousProfile = await Profile.findOne().sort({ createdAt: -1 })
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

    const currentImageUrls = new Set(
      profileImageFields
        .map((field) => profile[field])
        .filter((url) => typeof url === 'string'),
    )
    const replacedBlobUrls = [
      ...new Set(
        profileImageFields
          .map((field) => previousProfile?.[field])
          .filter(isProfileBlobUrl),
      ),
    ].filter((url) => !currentImageUrls.has(url))

    await Promise.all(
      replacedBlobUrls.map(async (url) => {
        try {
          await del(url)
        } catch (error) {
          console.error(`Failed to delete replaced Vercel Blob image ${url}:`, error)
        }
      }),
    )

    res.json(profile)
  } catch (error) {
    console.error('Save profile error:', error)
    res.status(500).json({ error: 'Không thể lưu thông tin hồ sơ' })
  }
})

export { app, connectDatabase }
