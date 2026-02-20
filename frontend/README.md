# Meetings Recorder Frontend

Modern Next.js web application for the Meetings Recorder system. Handles audio recording, meeting management, and displays transcription and summary results.

## Tech Stack

- **Next.js 16** with App Router
- **TypeScript 5** for type safety
- **Tailwind CSS 4** for styling
- **React Hook Form** and **Zod** for form handling
- **TanStack Query** for data fetching
- **Zustand** for state management
- **shadcn/ui** components with Radix UI
- **Framer Motion** for animations
- **NextAuth.js** for authentication

## Quick Start

```bash
# Install dependencies
bun install

# Start development server
bun run dev

# Build for production
bun run build

# Start production server
bun start
```

Open [http://localhost:3000](http://localhost:3000) to see the application.

## Project Structure

```
src/
├── app/              # Next.js App Router pages
├── components/       # React components
│   └── ui/          # shadcn/ui components
├── hooks/           # Custom React hooks
├── lib/             # Utilities and helpers
└── types/           # TypeScript type definitions
```

## Features

- **Audio Recording**: Browser-based audio capture with upload support
- **Meeting Management**: Create, view, and manage meetings
- **Real-time Transcription**: View transcription status and results
- **Meeting Summaries**: Display AI-generated meeting minutes
- **Admin Dashboard**: User management and system settings
- **Responsive Design**: Works on desktop and mobile devices
