'use client'

import { useSession } from 'next-auth/react'
import { use, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { 
  ChevronRight, Calendar, Clock, Users, Download, Share2, FileText,
  Sparkles, Copy, Edit3, CheckCircle, Bookmark, Play, Pause,
  Volume2, VolumeX
} from 'lucide-react'
import { meetingsApi } from '@/lib/api'

interface Meeting {
  id: string
  title: string
  date: string
  duration: number | null
  status: 'pending' | 'processing' | 'completed' | 'failed'
  summary: string | null
  transcript: string | null
  action_items: string[]
  highlights: string[]
  notes: string | null
  attendees: string[]
  audio_file_path: string | null
}

export default function MeetingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const { data: session } = useSession()
  const router = useRouter()
  const [meeting, setMeeting] = useState<Meeting | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [meetingNotes, setMeetingNotes] = useState('')
  const [isSavingNotes, setIsSavingNotes] = useState(false)

  // Audio player state
  const audioRef = useRef<HTMLAudioElement>(null)
  const [audioBlobUrl, setAudioBlobUrl] = useState<string | null>(null)
  const [audioLoading, setAudioLoading] = useState(false)
  const [audioError, setAudioError] = useState<string | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [audioDuration, setAudioDuration] = useState(0)
  const [volume, setVolume] = useState(1)
  const [isMuted, setIsMuted] = useState(false)

  useEffect(() => {
    if (session?.accessToken && id) {
      loadMeeting()
    }
  }, [session, id])

  const loadMeeting = async () => {
    try {
      setIsLoading(true)
      const data = await meetingsApi.getOne(id, session!.accessToken) as Meeting
      setMeeting(data)
      setMeetingNotes(data.notes || '')
    } catch (error) {
      console.error('Failed to load meeting:', error)
      router.push('/meetings')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    if (meeting?.audio_file_path && session?.accessToken) {
      setAudioLoading(true)
      setAudioError(null)
      meetingsApi.getAudioBlobUrl(id, session.accessToken)
        .then((url) => setAudioBlobUrl(url))
        .catch((err) => setAudioError(err.message || 'Failed to load audio'))
        .finally(() => setAudioLoading(false))
    }
    return () => {
      if (audioBlobUrl) URL.revokeObjectURL(audioBlobUrl)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meeting?.audio_file_path])

  const togglePlay = () => {
    const el = audioRef.current
    if (!el) return
    if (el.paused) { el.play() } else { el.pause() }
  }

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const el = audioRef.current
    if (!el) return
    el.currentTime = Number(e.target.value)
    setCurrentTime(Number(e.target.value))
  }

  const handleVolume = (e: React.ChangeEvent<HTMLInputElement>) => {
    const el = audioRef.current
    const v = Number(e.target.value)
    if (el) { el.volume = v; el.muted = false }
    setVolume(v)
    setIsMuted(false)
  }

  const toggleMute = () => {
    const el = audioRef.current
    if (!el) return
    el.muted = !el.muted
    setIsMuted(el.muted)
  }

  const skip = (seconds: number) => {
    const el = audioRef.current
    if (!el) return
    el.currentTime = Math.max(0, Math.min(el.duration, el.currentTime + seconds))
  }

  const formatTime = (s: number) => {
    if (!isFinite(s)) return '0:00'
    const m = Math.floor(s / 60)
    const sec = Math.floor(s % 60)
    return `${m}:${sec.toString().padStart(2, '0')}`
  }

  const handleSaveNotes = async () => {
    if (!meeting) return
    
    setIsSavingNotes(true)
    try {
      await meetingsApi.update(meeting.id, { notes: meetingNotes }, session!.accessToken)
      alert('Notes saved successfully!')
    } catch (error: any) {
      alert(error.message || 'Failed to save notes')
    } finally {
      setIsSavingNotes(false)
    }
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })
  }

  const formatDuration = (seconds: number | null) => {
    if (!seconds) return '00:00'
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    alert('Copied to clipboard!')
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

  if (isLoading) {
    return (
      <div className="text-center py-12">
        <p className="text-[#6B6B6B]">Loading meeting details...</p>
      </div>
    )
  }

  if (!meeting) {
    return null
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white shadow-[0_4px_16px_rgba(139,115,85,0.12)] p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <button 
                onClick={() => router.push('/meetings')}
                className="p-1 hover:bg-[#F5F1EB] transition-colors"
              >
                <ChevronRight className="w-5 h-5 text-[#6B6B6B] rotate-180" />
              </button>
              <h2 className="text-2xl font-semibold text-[#3D3D3D]">{meeting.title}</h2>
              <StatusBadge status={meeting.status} />
            </div>
            <div className="flex items-center gap-4 text-sm text-[#6B6B6B] ml-8">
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
                  {meeting.attendees.join(', ')}
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button className="flex items-center gap-2 px-4 py-2 bg-[#8B7355] text-white shadow-[0_4px_16px_rgba(139,115,85,0.3)] hover:shadow-[0_6px_20px_rgba(139,115,85,0.4)] transition-all">
              <Download className="w-4 h-4" />
              Export PDF
            </button>
            <button className="flex items-center gap-2 px-4 py-2 bg-[#F5F1EB] text-[#3D3D3D] hover:bg-[#EDE8E0] transition-colors">
              <Share2 className="w-4 h-4" />
              Share
            </button>
          </div>
        </div>
      </div>

      {/* Audio Player */}
      {meeting.audio_file_path && (
        <div className="bg-white shadow-[0_4px_16px_rgba(139,115,85,0.12)] p-6">
          <h3 className="text-lg font-semibold text-[#3D3D3D] mb-4">Audio Recording</h3>

          {/* Hidden native audio element — drives everything */}
          {audioBlobUrl && (
            <audio
              ref={audioRef}
              src={audioBlobUrl}
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onEnded={() => setIsPlaying(false)}
              onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime ?? 0)}
              onLoadedMetadata={() => setAudioDuration(audioRef.current?.duration ?? 0)}
            />
          )}

          {audioLoading && (
            <p className="text-sm text-[#6B6B6B]">Loading audio...</p>
          )}
          {audioError && (
            <p className="text-sm text-[#B85450]">{audioError}</p>
          )}

          {audioBlobUrl && !audioLoading && (
            <div className="space-y-3">
              {/* Progress bar */}
              <div className="flex items-center gap-3">
                <span className="text-xs text-[#6B6B6B] tabular-nums w-10 text-right">
                  {formatTime(currentTime)}
                </span>
                <input
                  type="range"
                  min={0}
                  max={audioDuration || 0}
                  step={0.5}
                  value={currentTime}
                  onChange={handleSeek}
                  className="flex-1 h-2 accent-[#8B7355] cursor-pointer"
                />
                <span className="text-xs text-[#6B6B6B] tabular-nums w-10">
                  {formatTime(audioDuration)}
                </span>
              </div>

              {/* Controls row */}
              <div className="flex items-center gap-3">
                {/* -15s */}
                <button
                  onClick={() => skip(-15)}
                  className="px-2 py-1 text-xs text-[#6B6B6B] hover:bg-[#F5F1EB] transition-colors"
                  title="Back 15s"
                >
                  -15s
                </button>

                {/* Play / Pause */}
                <button
                  onClick={togglePlay}
                  className="p-3 bg-[#8B7355] text-white shadow-[0_4px_16px_rgba(139,115,85,0.3)] hover:shadow-[0_6px_20px_rgba(139,115,85,0.4)] transition-all"
                >
                  {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                </button>

                {/* +15s */}
                <button
                  onClick={() => skip(15)}
                  className="px-2 py-1 text-xs text-[#6B6B6B] hover:bg-[#F5F1EB] transition-colors"
                  title="Forward 15s"
                >
                  +15s
                </button>

                <div className="flex-1" />

                {/* Volume */}
                <button onClick={toggleMute} className="p-2 hover:bg-[#F5F1EB] transition-colors">
                  {isMuted || volume === 0
                    ? <VolumeX className="w-4 h-4 text-[#6B6B6B]" />
                    : <Volume2 className="w-4 h-4 text-[#6B6B6B]" />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={isMuted ? 0 : volume}
                  onChange={handleVolume}
                  className="w-20 h-1.5 accent-[#8B7355] cursor-pointer"
                />
              </div>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* AI Summary */}
          {meeting.summary && (
            <div className="bg-white shadow-[0_4px_16px_rgba(139,115,85,0.12)] p-6">
              <div className="flex items-center gap-2 mb-4">
                <Sparkles className="w-5 h-5 text-[#C9A227]" />
                <h3 className="text-lg font-semibold text-[#3D3D3D]">AI Summary</h3>
              </div>
              <p className="text-[#3D3D3D] leading-relaxed">{meeting.summary}</p>
            </div>
          )}

          {meeting.status === 'processing' && (
            <div className="bg-white shadow-[0_4px_16px_rgba(139,115,85,0.12)] p-6 text-center">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-[#8B7355] mb-4"></div>
              <p className="text-[#6B6B6B]">Transcription in progress... This may take a few minutes.</p>
            </div>
          )}

          {meeting.status === 'pending' && (
            <div className="bg-white shadow-[0_4px_16px_rgba(139,115,85,0.12)] p-6 text-center">
              <p className="text-[#6B6B6B]">Upload an audio file to start transcription.</p>
            </div>
          )}

          {/* Transcript */}
          {meeting.transcript && (
            <div className="bg-white shadow-[0_4px_16px_rgba(139,115,85,0.12)] p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-[#8B7355]" />
                  <h3 className="text-lg font-semibold text-[#3D3D3D]">Full Transcript</h3>
                </div>
                <button 
                  onClick={() => copyToClipboard(meeting.transcript!)}
                  className="flex items-center gap-1 text-sm text-[#8B7355] hover:underline"
                >
                  <Copy className="w-4 h-4" />
                  Copy
                </button>
              </div>
              <div className="max-h-80 overflow-y-auto">
                <pre className="text-sm text-[#3D3D3D] whitespace-pre-wrap font-sans leading-relaxed">
                  {meeting.transcript}
                </pre>
              </div>
            </div>
          )}

          {/* Notes */}
          <div className="bg-white shadow-[0_4px_16px_rgba(139,115,85,0.12)] p-6">
            <div className="flex items-center gap-2 mb-4">
              <Edit3 className="w-5 h-5 text-[#8B7355]" />
              <h3 className="text-lg font-semibold text-[#3D3D3D]">Your Notes</h3>
            </div>
            <textarea
              value={meetingNotes}
              onChange={(e) => setMeetingNotes(e.target.value)}
              className="w-full h-40 p-4 bg-[#F5F1EB] text-[#3D3D3D] placeholder-[#6B6B6B] focus:outline-none focus:ring-2 focus:ring-[#8B7355] resize-none"
              placeholder="Add your personal notes here..."
            />
            <div className="flex justify-end mt-3">
              <button 
                onClick={handleSaveNotes}
                disabled={isSavingNotes}
                className="flex items-center gap-2 px-4 py-2 bg-[#8B7355] text-white shadow-[0_4px_16px_rgba(139,115,85,0.3)] hover:shadow-[0_6px_20px_rgba(139,115,85,0.4)] transition-all disabled:opacity-50"
              >
                <CheckCircle className="w-4 h-4" />
                {isSavingNotes ? 'Saving...' : 'Save Notes'}
              </button>
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Action Items */}
          <div className="bg-white shadow-[0_4px_16px_rgba(139,115,85,0.12)] p-6">
            <h3 className="text-lg font-semibold text-[#3D3D3D] mb-4">Action Items</h3>
            {meeting.action_items && meeting.action_items.length > 0 ? (
              <ul className="space-y-2">
                {meeting.action_items.map((item, index) => (
                  <li key={index} className="flex items-start gap-2">
                    <CheckCircle className="w-4 h-4 text-[#7A9A7A] mt-0.5 flex-shrink-0" />
                    <span className="text-sm text-[#3D3D3D]">{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-[#6B6B6B]">No action items extracted.</p>
            )}
          </div>

          {/* Key Highlights */}
          <div className="bg-white shadow-[0_4px_16px_rgba(139,115,85,0.12)] p-6">
            <h3 className="text-lg font-semibold text-[#3D3D3D] mb-4">Key Highlights</h3>
            {meeting.highlights && meeting.highlights.length > 0 ? (
              <ul className="space-y-2">
                {meeting.highlights.map((item, index) => (
                  <li key={index} className="flex items-start gap-2">
                    <Bookmark className="w-4 h-4 text-[#C9A227] mt-0.5 flex-shrink-0" />
                    <span className="text-sm text-[#3D3D3D]">{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-[#6B6B6B]">No highlights extracted.</p>
            )}
          </div>

          {/* Attendees */}
          {meeting.attendees.length > 0 && (
            <div className="bg-white shadow-[0_4px_16px_rgba(139,115,85,0.12)] p-6">
              <h3 className="text-lg font-semibold text-[#3D3D3D] mb-4">Attendees</h3>
              <div className="space-y-2">
                {meeting.attendees.map((attendee, index) => (
                  <div key={index} className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-[#8B7355] flex items-center justify-center text-white text-sm">
                      {attendee.charAt(0)}
                    </div>
                    <span className="text-sm text-[#3D3D3D]">{attendee}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
