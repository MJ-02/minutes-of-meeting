import NextAuth, { DefaultSession } from "next-auth"

declare module "next-auth" {
  interface Session {
    accessToken: string
    error?: string
    user: {
      id: string
      role: string
    } & DefaultSession["user"]
  }

  interface User {
    role: string
    accessToken: string
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    accessToken: string
    role: string
    id: string
    accessTokenExpires?: number
    error?: string
  }
}
