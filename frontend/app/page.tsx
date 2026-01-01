import { redirect } from 'next/navigation'
import { getAuthToken } from '@/lib/auth'

export default async function Home() {
  const token = getAuthToken()
  
  if (token) {
    redirect('/dashboard')
  } else {
    redirect('/login')
  }
}

