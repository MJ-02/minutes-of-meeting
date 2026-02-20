'use client'

import { useSession } from 'next-auth/react'
import { useRouter, usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { 
  Mic, Home, History, Settings, LogOut, X, Menu, Bell 
} from 'lucide-react'
import { signOut } from 'next-auth/react'
import Link from 'next/link'

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { data: session, status } = useSession()
  const router = useRouter()
  const pathname = usePathname()
  const [sidebarOpen, setSidebarOpen] = useState(true)

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/auth/signin')
    }
  }, [status, router])

  useEffect(() => {
    if (session?.error === 'AccessTokenExpired') {
      signOut({ callbackUrl: '/auth/signin' })
    }
  }, [session])

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-[#F5F1EB] flex items-center justify-center">
        <div className="text-center">
          <Mic className="w-12 h-12 text-[#8B7355] animate-pulse mx-auto mb-4" />
          <p className="text-[#6B6B6B]">Loading...</p>
        </div>
      </div>
    )
  }

  if (!session) {
    return null
  }

  const handleLogout = async () => {
    await signOut({ callbackUrl: '/auth/signin' })
  }

  const NavItem = ({ 
    href, 
    icon, 
    label 
  }: {
    href: string
    icon: React.ReactNode
    label: string
  }) => {
    const isActive = pathname === href || pathname?.startsWith(href + '/')
    
    return (
      <Link
        href={href}
        className={`w-full flex items-center gap-3 px-3 py-2.5 transition-all ${
          isActive 
            ? 'bg-[#8B7355] text-white shadow-[0_4px_16px_rgba(139,115,85,0.3)]' 
            : 'text-[#6B6B6B] hover:bg-[#F5F1EB] hover:text-[#3D3D3D]'
        } ${!sidebarOpen ? 'justify-center' : ''}`}
      >
        {icon}
        {sidebarOpen && <span className="text-sm font-medium">{label}</span>}
      </Link>
    )
  }

  return (
    <div className="min-h-screen bg-[#F5F1EB]">
      {/* Sidebar */}
      <aside 
        className={`fixed left-0 top-0 h-full bg-white shadow-[0_4px_16px_rgba(139,115,85,0.12)] z-40 transition-all duration-300 ${
          sidebarOpen ? 'w-64' : 'w-20'
        }`}
      >
        {/* Logo */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-[#EDE8E0]">
          {sidebarOpen && (
            <div className="flex items-center gap-2">
              <Mic className="w-6 h-6 text-[#8B7355]" />
              <span className="font-semibold text-[#3D3D3D]">MeetingNotes</span>
            </div>
          )}
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 hover:bg-[#F5F1EB] transition-colors"
          >
            {sidebarOpen ? <X className="w-5 h-5 text-[#6B6B6B]" /> : <Menu className="w-5 h-5 text-[#6B6B6B]" />}
          </button>
        </div>

        {/* Navigation */}
        <nav className="p-4 space-y-2">
          <NavItem 
            href="/dashboard" 
            icon={<Home className="w-5 h-5" />} 
            label="Dashboard" 
          />
          <NavItem 
            href="/meetings" 
            icon={<History className="w-5 h-5" />} 
            label="Meetings" 
          />
          {session.user.role === 'admin' && (
            <NavItem 
              href="/admin" 
              icon={<Settings className="w-5 h-5" />} 
              label="Admin Panel" 
            />
          )}
        </nav>

        {/* User section */}
        {sidebarOpen && (
          <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-[#EDE8E0]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-[#8B7355] flex items-center justify-center text-white font-medium">
                {session.user.name?.charAt(0) || 'U'}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-[#3D3D3D] truncate">{session.user.name}</p>
                <p className="text-xs text-[#6B6B6B] truncate">{session.user.email}</p>
              </div>
              <button 
                onClick={handleLogout}
                className="p-2 hover:bg-[#F5F1EB] transition-colors"
                title="Logout"
              >
                <LogOut className="w-4 h-4 text-[#6B6B6B]" />
              </button>
            </div>
          </div>
        )}
      </aside>

      {/* Main content */}
      <div className={`transition-all duration-300 ${sidebarOpen ? 'ml-64' : 'ml-20'}`}>
        {/* Header */}
        <header className="h-16 bg-white shadow-[0_2px_8px_rgba(139,115,85,0.08)] flex items-center justify-between px-6 sticky top-0 z-30">
          <div></div>
          <div className="flex items-center gap-4">
            <button className="p-2 hover:bg-[#F5F1EB] transition-colors relative">
              <Bell className="w-5 h-5 text-[#6B6B6B]" />
            </button>
            <div className="w-10 h-10 bg-[#8B7355] flex items-center justify-center text-white font-medium cursor-pointer hover:shadow-[0_4px_16px_rgba(139,115,85,0.3)] transition-all">
              {session.user.name?.charAt(0) || 'U'}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="p-6">
          {children}
        </main>
      </div>
    </div>
  )
}
