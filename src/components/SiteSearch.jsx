import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { allArticles } from '../data/allArticles'
import { defaultFaqItems } from '../pages/FaqPage'
import {
  fetchArticles,
  fetchCommitteeMembers,
  fetchFaqs,
  fetchMediaBuzz,
} from '../services/api'
import './SiteSearch.css'

const PAGES = [
  { id: 'page-home', kind: 'Page', title: 'Home', text: 'Swayamkrushi homepage', to: '/' },
  { id: 'page-accolades', kind: 'Page', title: 'Accolades', text: 'Awards and recognition', to: '/accolades' },
  { id: 'page-faq', kind: 'Page', title: 'FAQs', text: 'Questions about admissions, care, volunteering, and donations', to: '/faq' },
  { id: 'page-insiders', kind: 'Page', title: "Insiders' views", text: 'Stories and views from inside Swayamkrushi', to: '/insiders' },
  { id: 'page-committee', kind: 'Page', title: "Who's Who", text: 'Managing committee members', to: '/committee' },
  { id: 'page-reports', kind: 'Page', title: 'Annual reports', text: 'Yearly reports and accounts', to: '/annual-reports' },
  { id: 'page-contact', kind: 'Page', title: 'Contact', text: 'Phone, email, and how to visit Swayamkrushi', to: '/contact' },
  { id: 'page-media', kind: 'Page', title: 'Media buzz', text: 'News and press coverage', to: '/media-buzz' },
  { id: 'page-events', kind: 'Page', title: 'Events Gallery', text: 'Photos from events', to: '/events' },
  { id: 'page-donate', kind: 'Page', title: 'Donate', text: 'Support Swayamkrushi with a donation', to: '/donation' },
]

function plainText(value) {
  if (!value) return ''
  if (Array.isArray(value)) return value.map(plainText).filter(Boolean).join(' ')
  return String(value).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
}

function snippet(text, query) {
  const clean = plainText(text)
  if (!clean) return ''
  const hay = clean.toLowerCase()
  const at = hay.indexOf(query)
  if (at < 0) return clean.slice(0, 140)
  const start = Math.max(0, at - 40)
  const end = Math.min(clean.length, at + query.length + 90)
  return `${start > 0 ? '…' : ''}${clean.slice(start, end)}${end < clean.length ? '…' : ''}`
}

function articleRecords(list) {
  if (!Array.isArray(list)) return []
  return list
    .filter((article) => article?.id && article?.title)
    .map((article) => ({
      id: `article-${article.id}`,
      kind: 'Article',
      title: article.title,
      text: [article.excerpt, article.category, plainText(article.paragraphs) || plainText(article.contentHtml)]
        .filter(Boolean)
        .join(' '),
      to: `/article/${article.id}`,
    }))
}

const SEARCH_MOTION_MS = 360

function searchMotionMs() {
  if (typeof window === 'undefined') return SEARCH_MOTION_MS
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : SEARCH_MOTION_MS
}

function placeSearchBar() {
  if (window.innerWidth <= 992) {
    document.documentElement.style.setProperty('--site-search-bar', '52px')
    document.documentElement.style.setProperty('--site-search-right', '0px')
    document.documentElement.style.setProperty('--site-search-width', `${window.innerWidth}px`)
    return
  }
  const bar = document.querySelector('nav.sitebar')
  const trigger = document.querySelector('.site-search-trigger')
  const measured = bar ? Math.round(bar.getBoundingClientRect().height) : 0
  const height = measured < 36 ? 48 : measured
  const rect = trigger?.getBoundingClientRect()
  const right = rect ? Math.max(8, Math.round(window.innerWidth - rect.right)) : 48
  const width = rect ? Math.max(120, Math.round(rect.left - 16)) : Math.max(120, window.innerWidth - right - 16)
  document.documentElement.style.setProperty('--site-search-bar', `${height}px`)
  document.documentElement.style.setProperty('--site-search-right', `${right}px`)
  document.documentElement.style.setProperty('--site-search-width', `${width}px`)
}

export default function SiteSearch({ open, onClose }) {
  const [query, setQuery] = useState('')
  const [live, setLive] = useState(null)
  const [mounted, setMounted] = useState(open)
  const [active, setActive] = useState(false)
  const inputRef = useRef(null)

  useEffect(() => {
    if (open) {
      setMounted(true)
      placeSearchBar()
      const frame = window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => setActive(true))
      })
      return () => window.cancelAnimationFrame(frame)
    }
    setActive(false)
    const timer = window.setTimeout(() => setMounted(false), searchMotionMs())
    return () => window.clearTimeout(timer)
  }, [open])

  useEffect(() => {
    if (!mounted) {
      setQuery('')
      return undefined
    }
    placeSearchBar()
    window.addEventListener('resize', placeSearchBar)
    return () => {
      window.removeEventListener('resize', placeSearchBar)
      document.documentElement.style.removeProperty('--site-search-bar')
      document.documentElement.style.removeProperty('--site-search-right')
      document.documentElement.style.removeProperty('--site-search-width')
    }
  }, [mounted])

  useEffect(() => {
    document.body.classList.toggle('site-search-open', active)
    return () => document.body.classList.remove('site-search-open')
  }, [active])

  useEffect(() => {
    if (!active) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') onClose()
    }
    const onPointerDown = (event) => {
      const target = event.target
      if (!(target instanceof Element)) return
      if (target.closest('.site-search-form, .site-search-body, .site-search-trigger')) return
      onClose()
    }
    window.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointerDown)
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 80)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointerDown)
      window.clearTimeout(focusTimer)
    }
  }, [active, onClose])

  useEffect(() => {
    if (!open) return undefined
    let cancelled = false
    Promise.all([
      fetchArticles().catch(() => null),
      fetchFaqs().catch(() => null),
      fetchCommitteeMembers().catch(() => null),
      fetchMediaBuzz().catch(() => null),
    ]).then(([articles, faqs, members, media]) => {
      if (!cancelled) setLive({ articles, faqs, members, media })
    })
    return () => {
      cancelled = true
    }
  }, [open])

  const catalog = useMemo(() => {
    const articleSource =
      Array.isArray(live?.articles) && live.articles.length > 0 ? live.articles : allArticles
    const byId = new Map()
    articleRecords(articleSource).forEach((item) => byId.set(item.id, item))

    const faqs = Array.isArray(live?.faqs) && live.faqs.length > 0 ? live.faqs : defaultFaqItems
    const faqRecords = faqs
      .filter((item) => item?.question)
      .map((item) => ({
        id: `faq-${item.id || item._id || item.question}`,
        kind: 'FAQ',
        title: item.question,
        text: plainText(item.answer),
        to: '/faq',
      }))

    const members = Array.isArray(live?.members) ? live.members : []
    const memberRecords = members
      .filter((member) => member?.name)
      .map((member) => ({
        id: `member-${member.id || member._id || member.name}`,
        kind: 'People',
        title: member.name,
        text: [member.role, member.designation, member.credentials, plainText(member.bio)].filter(Boolean).join(' '),
        to: '/committee',
      }))

    const media = Array.isArray(live?.media) ? live.media : []
    const mediaRecords = media
      .filter((item) => item?.title)
      .map((item) => ({
        id: `media-${item.id || item._id || item.title}`,
        kind: 'Media',
        title: item.title,
        text: [item.outlet, item.excerpt, item.category].filter(Boolean).join(' '),
        to: '/media-buzz',
      }))

    return [...PAGES, ...byId.values(), ...faqRecords, ...memberRecords, ...mediaRecords]
  }, [live])

  const needle = query.trim().toLowerCase()
  const results = useMemo(() => {
    if (!needle) return []
    return catalog
      .map((item) => {
        const title = item.title.toLowerCase()
        const text = item.text.toLowerCase()
        const titleHit = title.includes(needle)
        const textHit = text.includes(needle)
        if (!titleHit && !textHit) return null
        let rank = 2
        if (title.startsWith(needle)) rank = 0
        else if (titleHit) rank = 1
        return { item, rank }
      })
      .filter(Boolean)
      .sort((a, b) => a.rank - b.rank || a.item.title.localeCompare(b.item.title))
      .slice(0, 24)
      .map(({ item }) => item)
  }, [catalog, needle])

  if (!mounted) return null

  return (
    <div className="site-search-root" role="dialog" aria-modal="true" aria-label="Search Swayamkrushi">
      <form className={`site-search-form${active ? ' is-open' : ''}`} role="search" onSubmit={(event) => event.preventDefault()}>
        <label className="site-search-label" htmlFor="site-search-input">
          Search
        </label>
        <input
          id="site-search-input"
          ref={inputRef}
          className="site-search-input"
          type="text"
          value={query}
          placeholder="Search the site…"
          autoComplete="off"
          onChange={(event) => setQuery(event.target.value)}
        />
      </form>

      {needle && (
        <div className={`site-search-body${active ? ' is-open' : ''}`} aria-live="polite">
          {results.length === 0 && (
            <p className="site-search-hint">No matches for “{query.trim()}”.</p>
          )}
          {results.length > 0 && (
            <ul className="site-search-list">
              {results.map((item) => {
                const preview = snippet(item.text, needle)
                return (
                  <li key={item.id}>
                    <Link className="site-search-hit" to={item.to} onClick={onClose}>
                      <span className="site-search-kind">{item.kind}</span>
                      <span className="site-search-title">{item.title}</span>
                      {preview && preview.toLowerCase() !== item.title.toLowerCase() && (
                        <span className="site-search-snippet">{preview}</span>
                      )}
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
