import { constants, copyFileSync } from 'node:fs'

try {
  copyFileSync('.env.example', '.env.local', constants.COPYFILE_EXCL)
  console.log('Created .env.local from .env.example.')
} catch (error) {
  if (error.code !== 'EEXIST') throw error
  console.log('.env.local already exists and was left unchanged.')
}
console.log('Edit .env.local with your MongoDB Atlas connection string, then run npm run dev.')
