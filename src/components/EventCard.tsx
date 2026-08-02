import React from "react"
import { useNavigate } from "react-router-dom"
import { Calendar, MapPin, Monitor } from "@/lib/icons"
import { supabase } from "@/integrations/supabase/client"
import { useHaptics } from "@/hooks/useHaptics"

export interface EventCardEvent {
  id: string
  title: string
  image_url?: string | null
  start_date: string
  end_date?: string | null
  location?: string | null
  is_virtual?: boolean
  is_free?: boolean
  ticket_price?: number | null
  capacity?: number | null
  attendeeCount?: number
  category?: string | null
  role?: string
}

interface EventCardProps {
  event: EventCardEvent
  mobileLayout?: 'list' | 'grid'
}

function getCap(event: EventCardEvent) {
  const count = event.attendeeCount || 0
  if (!event.capacity || event.capacity <= 0) {
    return { has: false, left: 0, full: false, hurry: false }
  }
  const left = Math.max(0, event.capacity - count)
  return {
    has: true,
    left,
    full: left === 0,
    hurry: left <= Math.ceil(event.capacity * 0.2) && left > 0,
  }
}

function fmtDate(d: string) {
  const date = new Date(d)
  const now = new Date()
  const diff = date.getTime() - now.getTime()
  const days = Math.ceil(diff / 86400000)
  const time = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
  if (days === 0) return `Today, ${time}`
  if (days === 1) return `Tomorrow, ${time}`
  return date.toLocaleDateString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric',
    hour: 'numeric', minute: '2-digit', hour12: true,
  })
}

function fmtPrice(price: number, free: boolean) {
  if (free || !price) return "Free"
  return `\u20B9${price.toFixed(0)}`
}

function imgSrc(event: EventCardEvent): string | null {
  if (!event.image_url) return null
  if (event.image_url.startsWith('http')) return event.image_url
  const { data } = supabase.storage.from('event-images').getPublicUrl(event.image_url)
  return data.publicUrl
}

export function EventCard({ event, mobileLayout = 'grid' }: EventCardProps) {
  const navigate = useNavigate()
  const haptics = useHaptics()
  const cap = getCap(event)
  const src = imgSrc(event)
  const label = fmtPrice(event.ticket_price ?? 0, event.is_free ?? true)
  const free = label === "Free"

  const open = () => { haptics.tap(); navigate(`/event/${event.id}`) }

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`${event.title} on ${fmtDate(event.start_date)}`}
      className="group cursor-pointer event-card-glass overflow-hidden hover:border-[#ffffff]/20 transition-[transform,border-color] duration-200 will-change-transform active:scale-[0.98] motion-reduce:active:scale-100 motion-reduce:transition-none"
      onClick={open}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open() } }}
    >
      {/* mobile list */}
      <div className="md:hidden">
        {mobileLayout === 'list' ? (
          <div className="flex p-3 gap-3">
            <div className="w-20 h-20 rounded-[6px] overflow-hidden shrink-0 bg-[#0b0e14] flex items-center justify-center">
              {src ? <img src={src} alt="" className="w-full h-full object-cover" /> : <Calendar className="w-6 h-6 text-[#a1a4a5]" />}
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-medium text-[#f0f0f0] line-clamp-2 mb-1">{event.title}</h3>
              <div className="text-xs text-[#a1a4a5] mb-1">{fmtDate(event.start_date)}</div>
              <div className="flex items-center text-xs text-[#a1a4a5] mb-1">
                {event.is_virtual ? (
                  <Monitor className="h-3 w-3 mr-1 shrink-0 text-[#70b8ff]" />
                ) : (
                  <MapPin className="h-3 w-3 mr-1 shrink-0" />
                )}
                <span className="truncate">{event.is_virtual ? "Online" : (event.location?.slice(0, 30) ?? '')}</span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className={`font-medium ${free ? 'text-[#3ad389]' : 'text-[#f0f0f0]'}`}>{label}</span>
                {cap.has && (
                  <span className={cap.full ? 'text-[#ff9592]' : cap.hurry ? 'text-[#ffca16]' : 'text-[#a1a4a5]'}>
                    {cap.left} left
                  </span>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="p-3">
            <div className="aspect-video rounded-[6px] overflow-hidden mb-3 bg-[#0b0e14] flex items-center justify-center">
              {src ? <img src={src} alt="" className="w-full h-full object-cover" /> : <Calendar className="w-8 h-8 text-[#a1a4a5]" />}
            </div>
            <h3 className="text-sm font-medium text-[#f0f0f0] line-clamp-2 mb-1">{event.title}</h3>
            <div className="text-xs text-[#a1a4a5] mb-1">{fmtDate(event.start_date)}</div>
            <div className="flex items-center justify-between">
              <div className="flex items-center text-xs text-[#a1a4a5]">
                {event.is_virtual ? (
                  <Monitor className="h-3 w-3 mr-1 shrink-0 text-[#70b8ff]" />
                ) : (
                  <MapPin className="h-3 w-3 mr-1 shrink-0" />
                )}
                <span className="truncate">{event.is_virtual ? "Online" : (event.location?.slice(0, 30) ?? '')}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {cap.has && (
                  <span className={`text-xs ${cap.full ? 'text-[#ff9592]' : cap.hurry ? 'text-[#ffca16]' : 'text-[#a1a4a5]'}`}>
                    {cap.left} left
                  </span>
                )}
                <span className={`text-xs font-medium ${free ? 'text-[#3ad389]' : 'text-[#f0f0f0]'}`}>{label}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* desktop */}
      <div className="hidden md:block p-4">
        <div className="aspect-video rounded-[6px] overflow-hidden mb-4 bg-[#0b0e14] flex items-center justify-center">
          {src ? <img src={src} alt="" className="w-full h-full object-cover" /> : <Calendar className="w-10 h-10 text-[#a1a4a5]" />}
        </div>
        <div className="text-xs text-[#a1a4a5] mb-1">{fmtDate(event.start_date)}</div>
        <h3 className="text-base font-semibold text-[#f0f0f0] line-clamp-2 mb-2">{event.title}</h3>
        <div className="flex items-center text-xs text-[#a1a4a5] mb-3">
          <MapPin className="w-3 h-3 mr-1 shrink-0" />
          <span className="line-clamp-1">{event.is_virtual ? "Online" : (event.location ?? '')}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className={`text-sm font-medium ${free ? 'text-[#3ad389]' : 'text-[#f0f0f0]'}`}>{label}</span>
          {cap.has && (
            <span className={`text-xs ${cap.full ? 'text-[#ff9592]' : cap.hurry ? 'text-[#ffca16]' : 'text-[#a1a4a5]'}`}>
              {cap.left} left
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
