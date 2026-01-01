import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatPhoneNumber(phone: string): string {
  // Mask phone number: +14155552671 -> +1******2671
  if (phone.length <= 4) return phone
  const last4 = phone.slice(-4)
  const prefix = phone.slice(0, phone.length - 4)
  return prefix.replace(/\d/g, '*') + last4
}

export function getTimeRemaining(date: Date): string {
  const now = new Date()
  const diff = date.getTime() - now.getTime()
  
  if (diff <= 0) return 'Due now'
  
  const days = Math.floor(diff / (1000 * 60 * 60 * 24))
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
  
  if (days > 0) return `${days}d ${hours}h`
  if (hours > 0) return `${hours}h ${minutes}m`
  return `${minutes}m`
}

