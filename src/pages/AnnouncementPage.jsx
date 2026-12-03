import { useState, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import SEO from '../components/SEO'
import { fetchAnnouncementById } from '../services/api'
import './AnnouncementPage.css'

export default function AnnouncementPage() {
  const { id } = useParams()
  const [announcement, setAnnouncement] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
    fetchAnnouncementById(id)
      .then((data) => {
        setAnnouncement(data)
      })
      .catch((err) => {
        console.warn('Error loading announcement:', err)
      })
      .finally(() => {
        setLoading(false)
      })
  }, [id])

  return (
    <main className="announcement-page-wrap">
      <SEO
        title={`${announcement?.title || 'Announcement'} | Swayamkrushi`}
        description={announcement?.description || 'Swayamkrushi announcement'}
        canonicalUrl={`https://swayamkrushi.org/#/announcements/${id}`}
      />

      {loading ? (
        <div className="announcement-loading">
          <p>Loading announcement…</p>
        </div>
      ) : !announcement ? (
        <div className="announcement-empty-state">
          <p>This announcement is no longer available.</p>
        </div>
      ) : (
        <article className="announcement-article">
          <header className="announcement-header">
            <h1 className="announcement-title">{announcement.title}</h1>
          </header>

          {announcement.description && (
            <p className="announcement-description">{announcement.description}</p>
          )}

          {Array.isArray(announcement.images) && announcement.images.length > 0 && (
            <div className="announcement-images">
              {announcement.images.map((src, idx) => (
                <img
                  key={src || idx}
                  src={src}
                  alt={announcement.title}
                  loading="lazy"
                />
              ))}
            </div>
          )}
        </article>
      )}
    </main>
  )
}
