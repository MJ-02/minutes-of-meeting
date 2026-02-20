'use client'

import { useSession } from 'next-auth/react'
import { useEffect, useRef, useState } from 'react'
import { 
  Calendar, Clock, CheckCircle, TrendingUp, Mic, MicOff, 
  ChevronRight, Bookmark, BookmarkCheck, MoreVertical, Users 
} from 'lucide-react'
import { meetingsApi } from '@/lib/api'
import { useAudioRecorder } from '@/hooks/useAudioRecorder'
import Link from 'next/link'

interface Meeting {
  id: string
  title: string
  date: string
  duration: string | null
  status: 'pending' | 'processing' | 'completed' | 'failed'
  summary: string | null
  attendees: string[]
  user_id: string
  created_at: string
}

export default function DashboardPage() {
  const { data: session } = useSession()
  const [meetings, setMeetings] = useState<Meeting[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [newMeetingTitle, setNewMeetingTitle] = useState('')
  const [bookmarkedMeetings, setBookmarkedMeetings] = useState<string[]>([])
  const [isCreating, setIsCreating] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [recordingError, setRecordingError] = useState<string | null>(null)
  const activeMeetingIdRef = useRef<string | null>(null)

  const { state: recorderState, elapsedSeconds, startRecording, stopRecording, error: micError } = useAudioRecorder()
  const isRecording = recorderState === 'recording'

  useEffect(() => {
    if (session?.accessToken) {
      loadMeetings()
    }
  }, [session])

  const loadMeetings = async () => {
    try {
      setIsLoading(true)
      const data = await meetingsApi.getAll(session!.accessToken)
      setMeetings(data)
    } catch (error) {
      console.error('Failed to load meetings:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const formatElapsed = (seconds: number) => {
    const h = Math.floor(seconds / 3600)
    const m = Math.floor((seconds % 3600) / 60)
    const s = seconds % 60
    if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  }

  const handleStartRecording = async () => {
    if (!newMeetingTitle.trim()) return
    setRecordingError(null)
    setIsCreating(true)
    try {
      const meeting: any = await meetingsApi.create(newMeetingTitle, [], session!.accessToken)
      activeMeetingIdRef.current = meeting.id
      await startRecording()
      setNewMeetingTitle('')
      await loadMeetings()
    } catch (error: any) {
      activeMeetingIdRef.current = null
      setRecordingError(error.message || 'Failed to start recording')
    } finally {
      setIsCreating(false)
    }
  }

  const handleStopRecording = async () => {
    const meetingId = activeMeetingIdRef.current
    if (!meetingId) return
    setIsUploading(true)
    try {
      const audioFile = await stopRecording()
      await meetingsApi.uploadAudio(meetingId, audioFile, session!.accessToken)
      activeMeetingIdRef.current = null
      await loadMeetings()
    } catch (error: any) {
      setRecordingError(error.message || 'Failed to stop / upload recording')
    } finally {
      setIsUploading(false)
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

  const formatDuration = (duration: string | null) => {
    return duration ?? '00:00'
  }

  const parseDurationToSeconds = (duration: string | null): number => {
    if (!duration) return 0
    const [mins, secs] = duration.split(':').map(Number)
    if (isNaN(mins) || isNaN(secs)) return 0
    return mins * 60 + secs
  }

  const stats = {
    totalMeetings: meetings.length,
    completedMeetings: meetings.filter(m => m.status === 'completed').length,
    totalHours: meetings.reduce((acc, m) => acc + parseDurationToSeconds(m.duration), 0) / 3600,
    thisWeek: meetings.filter(m => {
      const meetingDate = new Date(m.created_at)
      const weekAgo = new Date()
      weekAgo.setDate(weekAgo.getDate() - 7)
      return meetingDate > weekAgo
    }).length
  }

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
      {/* Welcome Section */}
      <div className="bg-white shadow-[0_4px_16px_rgba(139,115,85,0.12)] p-6">
        <h2 className="text-2xl font-semibold text-[#3D3D3D] mb-2">
          Welcome back, {session?.user.name?.split(' ')[0]}!
        </h2>
        <p className="text-[#6B6B6B]">Ready to capture your next meeting? Start a recording below.</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white shadow-[0_2px_12px_rgba(139,115,85,0.1)] p-5 hover:shadow-[0_6px_20px_rgba(139,115,85,0.15)] transition-all">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 bg-[#F5F1EB] text-[#8B7355]">
              <Calendar className="w-5 h-5" />
            </div>
            <span className="text-sm text-[#6B6B6B]">Total Meetings</span>
          </div>
          <p className="text-2xl font-semibold text-[#3D3D3D]">{stats.totalMeetings}</p>
          <p className="text-xs mt-1 text-[#6B6B6B]">+{stats.thisWeek} this week</p>
        </div>

        <div className="bg-white shadow-[0_2px_12px_rgba(139,115,85,0.1)] p-5 hover:shadow-[0_6px_20px_rgba(139,115,85,0.15)] transition-all">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 bg-[#F5F1EB] text-[#8B7355]">
              <CheckCircle className="w-5 h-5" />
            </div>
            <span className="text-sm text-[#6B6B6B]">Completed</span>
          </div>
          <p className="text-2xl font-semibold text-[#3D3D3D]">{stats.completedMeetings}</p>
          <p className="text-xs mt-1 text-[#7A9A7A]">
            {stats.totalMeetings > 0 ? Math.round(stats.completedMeetings / stats.totalMeetings * 100) : 0}% success
          </p>
        </div>

        <div className="bg-white shadow-[0_2px_12px_rgba(139,115,85,0.1)] p-5 hover:shadow-[0_6px_20px_rgba(139,115,85,0.15)] transition-all">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 bg-[#F5F1EB] text-[#8B7355]">
              <Clock className="w-5 h-5" />
            </div>
            <span className="text-sm text-[#6B6B6B]">Total Hours</span>
          </div>
          <p className="text-2xl font-semibold text-[#3D3D3D]">{stats.totalHours.toFixed(1)}h</p>
        </div>

        <div className="bg-white shadow-[0_2px_12px_rgba(139,115,85,0.1)] p-5 hover:shadow-[0_6px_20px_rgba(139,115,85,0.15)] transition-all">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 bg-[#F5F1EB] text-[#8B7355]">
              <TrendingUp className="w-5 h-5" />
            </div>
            <span className="text-sm text-[#6B6B6B]">This Week</span>
          </div>
          <p className="text-2xl font-semibold text-[#3D3D3D]">{stats.thisWeek}</p>
        </div>
      </div>

      {/* Recording Section */}
      <div className="bg-white shadow-[0_4px_16px_rgba(139,115,85,0.12)] p-6">
        <h3 className="text-lg font-semibold text-[#3D3D3D] mb-4">Start New Recording</h3>
        
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#3D3D3D] mb-2">Meeting Title</label>
            <input
              type="text"
              value={newMeetingTitle}
              onChange={(e) => setNewMeetingTitle(e.target.value)}
              className="w-full px-4 py-3 bg-[#F5F1EB] text-[#3D3D3D] placeholder-[#6B6B6B] focus:outline-none focus:ring-2 focus:ring-[#8B7355] transition-all"
              placeholder="Enter meeting title..."
              disabled={isCreating}
            />
          </div>

          {(recordingError || micError) && (
            <p className="text-sm text-[#B85450] bg-[#B85450]/10 px-4 py-2">
              {recordingError || micError}
            </p>
          )}

          <div className="flex items-center gap-4">
            {!isRecording ? (
              <button
                onClick={handleStartRecording}
                disabled={isCreating || !newMeetingTitle.trim()}
                className="flex items-center gap-3 px-6 py-4 font-medium bg-[#8B7355] text-white shadow-[0_4px_16px_rgba(139,115,85,0.3)] hover:shadow-[0_6px_20px_rgba(139,115,85,0.4)] disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                <Mic className="w-6 h-6" />
                {isCreating ? 'Starting...' : 'Start Recording'}
              </button>
            ) : (
              <button
                onClick={handleStopRecording}
                disabled={isUploading}
                className="flex items-center gap-3 px-6 py-4 font-medium bg-[#B85450] text-white shadow-[0_4px_16px_rgba(184,84,80,0.3)] disabled:opacity-50 disabled:cursor-not-allowed transition-all pulse-recording"
              >
                <MicOff className="w-6 h-6" />
                {isUploading ? 'Uploading...' : 'Stop Recording'}
              </button>
            )}

            {isRecording && (
              <div className="flex items-center gap-2 text-[#B85450]">
                <span className="w-3 h-3 bg-[#B85450] rounded-full animate-pulse"></span>
                <span className="font-medium tabular-nums">{formatElapsed(elapsedSeconds)}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Meetings */}
      <div className="bg-white shadow-[0_4px_16px_rgba(139,115,85,0.12)] p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-[#3D3D3D]">Recent Meetings</h3>
          <Link 
            href="/meetings"
            className="flex items-center gap-1 text-sm text-[#8B7355] hover:underline"
          >
            View all <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        {isLoading ? (
          <div className="text-center py-8 text-[#6B6B6B]">Loading meetings...</div>
        ) : meetings.length === 0 ? (
          <div className="text-center py-8 text-[#6B6B6B]">
            No meetings yet. Create your first meeting above!
          </div>
        ) : (
          <div className="space-y-3">
            {meetings.slice(0, 5).map(meeting => (
              <Link 
                key={meeting.id} 
                href={`/meetings/${meeting.id}`}
                className="block bg-white shadow-[0_2px_12px_rgba(139,115,85,0.1)] hover:shadow-[0_6px_20px_rgba(139,115,85,0.15)] transition-all p-4"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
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
                  </div>
                  <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
                    <button 
                      onClick={(e) => {
                        e.preventDefault()
                        toggleBookmark(meeting.id)
                      }}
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
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
