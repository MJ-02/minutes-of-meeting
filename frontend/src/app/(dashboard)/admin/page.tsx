'use client'

import { useSession } from 'next-auth/react'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { 
  Users, BarChart3, HardDrive, Settings, UserPlus, Edit3, Trash2,
  Shield, Activity, FileText, TrendingUp
} from 'lucide-react'
import { adminApi, usersApi } from '@/lib/api'

interface User {
  id: string
  name: string
  email: string
  role: 'admin' | 'user'
  is_active: boolean
  created_at: string
}

interface Stats {
  total_meetings: number
  total_users: number
  total_hours: number
  active_users: number
  transcription_success_rate: number
  storage_used_gb: number
}

export default function AdminPage() {
  const { data: session } = useSession()
  const router = useRouter()
  const [activeTab, setActiveTab] = useState('users')
  const [users, setUsers] = useState<User[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [newUser, setNewUser] = useState({ name: '', email: '', password: '' })
  const [isCreating, setIsCreating] = useState(false)

  useEffect(() => {
    if (session?.user?.role !== 'admin') {
      router.push('/dashboard')
      return
    }
    
    if (session?.accessToken) {
      loadData()
    }
  }, [session, router])

  const loadData = async () => {
    try {
      setIsLoading(true)
      if (activeTab === 'users') {
        const usersData = await adminApi.getAllUsers(session!.accessToken)
        setUsers(usersData)
      } else if (activeTab === 'stats') {
        const statsData = await adminApi.getStats(session!.accessToken)
        setStats(statsData)
      }
    } catch (error) {
      console.error('Failed to load admin data:', error)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    if (session?.accessToken) {
      loadData()
    }
  }, [activeTab])

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsCreating(true)
    
    try {
      await adminApi.createUser(
        newUser.email,
        newUser.password,
        newUser.name,
        session!.accessToken
      )
      setShowCreateModal(false)
      setNewUser({ name: '', email: '', password: '' })
      await loadData()
      alert('User created successfully!')
    } catch (error: any) {
      alert(error.message || 'Failed to create user')
    } finally {
      setIsCreating(false)
    }
  }

  const handleDeleteUser = async (userId: string) => {
    if (!confirm('Are you sure you want to delete this user?')) return
    
    try {
      await adminApi.deleteUser(userId, session!.accessToken)
      await loadData()
      alert('User deleted successfully!')
    } catch (error: any) {
      alert(error.message || 'Failed to delete user')
    }
  }

  if (session?.user?.role !== 'admin') {
    return null
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[#3D3D3D]">Admin Panel</h1>
        <p className="text-[#6B6B6B] mt-1">Manage users and system settings</p>
      </div>

      {/* Admin Tabs */}
      <div className="bg-white shadow-[0_4px_16px_rgba(139,115,85,0.12)]">
        <div className="flex">
          {[
            { id: 'users', label: 'User Management', icon: <Users className="w-4 h-4" /> },
            { id: 'stats', label: 'Statistics', icon: <BarChart3 className="w-4 h-4" /> },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-6 py-4 text-sm font-medium transition-colors ${
                activeTab === tab.id
                  ? 'bg-[#8B7355] text-white'
                  : 'text-[#6B6B6B] hover:bg-[#F5F1EB]'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'users' && (
        <div className="bg-white shadow-[0_4px_16px_rgba(139,115,85,0.12)] p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-[#3D3D3D]">User Management</h3>
            <button 
              onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-[#8B7355] text-white shadow-[0_4px_16px_rgba(139,115,85,0.3)] hover:shadow-[0_6px_20px_rgba(139,115,85,0.4)] transition-all"
            >
              <UserPlus className="w-4 h-4" />
              Add User
            </button>
          </div>

          {isLoading ? (
            <div className="text-center py-8 text-[#6B6B6B]">Loading users...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-[#EDE8E0]">
                    <th className="text-left py-3 px-4 text-sm font-medium text-[#6B6B6B]">User</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-[#6B6B6B]">Email</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-[#6B6B6B]">Role</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-[#6B6B6B]">Status</th>
                    <th className="text-right py-3 px-4 text-sm font-medium text-[#6B6B6B]">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map(user => (
                    <tr key={user.id} className="border-b border-[#EDE8E0] hover:bg-[#F5F1EB] transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-[#8B7355] flex items-center justify-center text-white text-sm">
                            {user.name.charAt(0)}
                          </div>
                          <span className="text-[#3D3D3D]">{user.name}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[#6B6B6B]">{user.email}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 text-xs font-medium ${
                          user.role === 'admin' 
                            ? 'bg-[#8B7355]/10 text-[#8B7355]' 
                            : 'bg-[#EDE8E0] text-[#6B6B6B]'
                        }`}>
                          {user.role.charAt(0).toUpperCase() + user.role.slice(1)}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 text-xs font-medium ${
                          user.is_active
                            ? 'bg-[#7A9A7A]/10 text-[#7A9A7A]'
                            : 'bg-[#B85450]/10 text-[#B85450]'
                        }`}>
                          {user.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button 
                            onClick={() => handleDeleteUser(user.id)}
                            className="p-2 hover:bg-[#B85450]/10 transition-colors"
                            disabled={user.id === session?.user?.id}
                          >
                            <Trash2 className="w-4 h-4 text-[#B85450]" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'stats' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {isLoading ? (
            <div className="col-span-2 text-center py-12 text-[#6B6B6B]">Loading statistics...</div>
          ) : stats ? (
            <>
              <div className="bg-white shadow-[0_4px_16px_rgba(139,115,85,0.12)] p-6">
                <h3 className="text-lg font-semibold text-[#3D3D3D] mb-4">Usage Overview</h3>
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 bg-[#F5F1EB]">
                    <span className="text-[#6B6B6B]">Total Meetings</span>
                    <span className="text-xl font-semibold text-[#3D3D3D]">{stats.total_meetings}</span>
                  </div>
                  <div className="flex items-center justify-between p-4 bg-[#F5F1EB]">
                    <span className="text-[#6B6B6B]">Total Hours Recorded</span>
                    <span className="text-xl font-semibold text-[#3D3D3D]">{stats.total_hours.toFixed(1)}h</span>
                  </div>
                  <div className="flex items-center justify-between p-4 bg-[#F5F1EB]">
                    <span className="text-[#6B6B6B]">Active Users</span>
                    <span className="text-xl font-semibold text-[#3D3D3D]">{stats.active_users}</span>
                  </div>
                  <div className="flex items-center justify-between p-4 bg-[#F5F1EB]">
                    <span className="text-[#6B6B6B]">Transcription Success Rate</span>
                    <span className="text-xl font-semibold text-[#7A9A7A]">{stats.transcription_success_rate.toFixed(1)}%</span>
                  </div>
                </div>
              </div>

              <div className="bg-white shadow-[0_4px_16px_rgba(139,115,85,0.12)] p-6">
                <h3 className="text-lg font-semibold text-[#3D3D3D] mb-4">Storage</h3>
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[#6B6B6B]">Storage Used</span>
                      <span className="text-[#3D3D3D] font-medium">{stats.storage_used_gb.toFixed(2)} GB</span>
                    </div>
                    <div className="h-4 bg-[#EDE8E0]">
                      <div 
                        className="h-full bg-[#8B7355]" 
                        style={{ width: `${Math.min((stats.storage_used_gb / 100) * 100, 100)}%` }}
                      ></div>
                    </div>
                  </div>

                  <div className="p-4 bg-[#F5F1EB]">
                    <div className="flex items-center gap-3 mb-2">
                      <HardDrive className="w-5 h-5 text-[#8B7355]" />
                      <span className="text-[#3D3D3D] font-medium">Total Storage</span>
                    </div>
                    <p className="text-2xl font-semibold text-[#3D3D3D]">{stats.storage_used_gb.toFixed(2)} GB</p>
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </div>
      )}

      {/* Create User Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white max-w-md w-full p-6 shadow-[0_8px_32px_rgba(139,115,85,0.16)]">
            <h3 className="text-xl font-semibold text-[#3D3D3D] mb-4">Create New User</h3>
            
            <form onSubmit={handleCreateUser} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#3D3D3D] mb-2">Name</label>
                <input
                  type="text"
                  value={newUser.name}
                  onChange={(e) => setNewUser(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full px-4 py-2.5 bg-[#F5F1EB] text-[#3D3D3D] placeholder-[#6B6B6B] focus:outline-none focus:ring-2 focus:ring-[#8B7355]"
                  placeholder="Enter user name"
                  required
                  disabled={isCreating}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#3D3D3D] mb-2">Email</label>
                <input
                  type="email"
                  value={newUser.email}
                  onChange={(e) => setNewUser(prev => ({ ...prev, email: e.target.value }))}
                  className="w-full px-4 py-2.5 bg-[#F5F1EB] text-[#3D3D3D] placeholder-[#6B6B6B] focus:outline-none focus:ring-2 focus:ring-[#8B7355]"
                  placeholder="Enter user email"
                  required
                  disabled={isCreating}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#3D3D3D] mb-2">Password</label>
                <input
                  type="password"
                  value={newUser.password}
                  onChange={(e) => setNewUser(prev => ({ ...prev, password: e.target.value }))}
                  className="w-full px-4 py-2.5 bg-[#F5F1EB] text-[#3D3D3D] placeholder-[#6B6B6B] focus:outline-none focus:ring-2 focus:ring-[#8B7355]"
                  placeholder="Enter password (min. 8 characters)"
                  required
                  minLength={8}
                  disabled={isCreating}
                />
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 px-4 py-2.5 bg-[#F5F1EB] text-[#3D3D3D] hover:bg-[#EDE8E0] transition-colors"
                  disabled={isCreating}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2.5 bg-[#8B7355] text-white hover:bg-[#6B5B45] transition-colors disabled:opacity-50"
                  disabled={isCreating}
                >
                  {isCreating ? 'Creating...' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
