import { NextResponse } from 'next/server'

export async function GET() {
  return NextResponse.json({
    message: 'Meetings Recorder Frontend API',
    version: '0.1.0',
    backend: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api'
  })
}
