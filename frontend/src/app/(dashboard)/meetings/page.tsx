'use client'

import { useSession } from 'next-auth/react'
import { useEffect, useState } from 'react'
import { 
  Search, Filter, Calendar, Clock, Users, Bookmark, BookmarkCheck,
  MoreVertical, ChevronDown, ArrowUpDown, FolderOpen, Upload
} from 'lucide-react'
import { meetingsApi } from '@/lib/api'
import Link from 'next/link'

interface Meeting {
  id: string
  title: string
  date: string
  duration: number | null
  status: 'pending' | 'processing' | 'completed' | 'failed'
  summary: string | null
  attendees: string[]
  user_id: string
  created_at: string
}

export default function MeetingsPage() {
  const { data: session } = useSession()
  const [meetings, setMeetings] = useState<Meeting[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [bookmarkedMeetings, setBookmarkedMeetings] = useState<string[]>([])
  const [uploadingId, setUploadingId] = useState<string | null>(null)

  useEffect(() => {
    if (session?.accessToken) {
      loadMeetings()
    }
  }, [session])

  const loadMeetings = async () => {
    try {
      setIsLoading(true)
      const statusFilter = filterStatus === 'all' ? undefined : filterStatus
      const data = await meetingsApi.getAll(session!.accessToken, statusFilter)
      setMeetings(data)
    } catch (error) {
      console.error('Failed to load meetings:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleFileUpload = async (meetingId: string, file: File) => {
    setUploadingId(meetingId)
    try {
      await meetingsApi.uploadAudio(meetingId, file, session!.accessToken)
      await loadMeetings()
      alert('Audio uploaded successfully! Transcription will begin shortly.')
    } catch (error: any) {
      alert(error.message || 'Failed to upload audio')
    } finally {
      setUploadingId(null)
    }
  }

  const toggleBookmark = (meetingId: string) => {
    setBookmarkedMeetings(prev => 
      prev.includes(meetingId) 
        ? prev.filter(id => id !== meetingId)
        : [...prev, meetingId]
    )
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    })
  }

  const formatDuration = (seconds: number | null) => {
    if (!seconds) return '00:00'
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  const filteredMeetings = meetings.filter(meeting => {
    const matchesSearch = meeting.title.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesFilter = filterStatus === 'all' || meeting.status === filterStatus
    return matchesSearch && matchesFilter
  })

  const StatusBadge = ({ status }: { status: string }) => (
    <span className={`px-2 py-0.5 text-xs font-medium ${
      status === 'completed' 
        ? 'bg-[#7A9A7A]/10 text-[#7A9A7A]' 
        : status === 'processing' 
        ? 'bg-[#C9A227]/10 text-[#C9A227]' 
        : status === 'pending'
        ? 'bg-[#6B6B6B]/10 text-[#6B6B6B]'
        : 'bg-[#B85450]/10 text-[#B85450]'
    }`}>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  )

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-[#3D3D3D]">Meeting History</h1>
          <p className="text-[#6B6B6B] mt-1">View and manage all your past meetings</p>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="bg-white shadow-[0_4px_16px_rgba(139,115,85,0.12)] p-4">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[#6B6B6B]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-[#F5F1EB] text-[#3D3D3D] placeholder-[#6B6B6B] focus:outline-none focus:ring-2 focus:ring-[#8B7355] transition-all"
              placeholder="Search meetings..."
            />
          </div>
          
          <div className="flex items-center gap-3">
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B6B6B]" />
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="pl-9 pr-8 py-2.5 bg-[#F5F1EB] text-[#3D3D3D] focus:outline-none focus:ring-2 focus:ring-[#8B7355] appearance-none cursor-pointer"
              >
                <option value="all">All Status</option>
                <option value="pending">Pending</option>
                <option value="processing">Processing</option>
                <option value="completed">Completed</option>
                <option value="failed">Failed</option>
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B6B6B] pointer-events-none" />
            </div>
            
            <button className="flex items-center gap-2 px-4 py-2.5 bg-[#F5F1EB] text-[#6B6B6B] hover:bg-[#EDE8E0] transition-colors">
              <ArrowUpDown className="w-4 h-4" />
              Sort
            </button>
          </div>
        </div>
      </div>

      {/* Meetings List */}
      {isLoading ? (
        <div className="bg-white shadow-[0_4px_16px_rgba(139,115,85,0.12)] p-12 text-center">
          <p className="text-[#6B6B6B]">Loading meetings...</p>
        </div>
      ) : filteredMeetings.length > 0 ? (
        <div className="space-y-4">
          {filteredMeetings.map(meeting => (
            <div
              key={meeting.id}
              className="bg-white shadow-[0_2px_12px_rgba(139,115,85,0.1)] hover:shadow-[0_6px_20px_rgba(139,115,85,0.15)] transition-all p-5"
            >
              <div className="flex items-start justify-between gap-4">
                <Link href={`/meetings/${meeting.id}`} className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2">
                    <h4 className="font-medium text-[#3D3D3D] truncate">{meeting.title}</h4>
                    <StatusBadge status={meeting.status} />
                  </div>
                  <div className="flex items-center gap-4 text-sm text-[#6B6B6B]">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-4 h-4" />
                      {formatDate(meeting.date)}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-4 h-4" />
                      {formatDuration(meeting.duration)}
                    </span>
                    {meeting.attendees.length > 0 && (
                      <span className="flex items-center gap-1">
                        <Users className="w-4 h-4" />
                        {meeting.attendees.length} attendees
                      </span>
                    )}
                  </div>
                </Link>
                <div className="flex items-center gap-2">
                  {meeting.status === 'pending' && (
                    <label className="relative">
                      <input
                        type="file"
                        accept=".mp3,.wav,.m4a,.ogg,.flac,.webm"
                        onChange={(e) => {
                          const file = e.target.files?.[0]
                          if (file) handleFileUpload(meeting.id, file)
                        }}
                        className="hidden"
                        disabled={uploadingId === meeting.id}
                      />
                      <button
                        className="flex items-center gap-2 px-3 py-2 bg-[#8B7355] text-white text-sm hover:bg-[#6B5B45] transition-colors disabled:opacity-50"
                        disabled={uploadingId === meeting.id}
                        onClick={() => {}}
                      >
                        <Upload className="w-4 h-4" />
                        {uploadingId === meeting.id ? 'Uploading...' : 'Upload Audio'}
                      </button>
                    </label>
                  )}
                  <button 
                    onClick={() => toggleBookmark(meeting.id)}
                    className="p-2 hover:bg-[#F5F1EB] transition-colors"
                  >
                    {bookmarkedMeetings.includes(meeting.id) ? (
                      <BookmarkCheck className="w-5 h-5 text-[#8B7355]" />
                    ) : (
                      <Bookmark className="w-5 h-5 text-[#6B6B6B]" />
                    )}
                  </button>
                  <button className="p-2 hover:bg-[#F5F1EB] transition-colors">
                    <MoreVertical className="w-5 h-5 text-[#6B6B6B]" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white shadow-[0_4px_16px_rgba(139,115,85,0.12)] p-12 text-center">
          <FolderOpen className="w-12 h-12 text-[#C9BBA0] mx-auto mb-4" />
          <p className="text-[#6B6B6B]">No meetings found matching your criteria.</p>
        </div>
      )}
    </div>
  )
}
