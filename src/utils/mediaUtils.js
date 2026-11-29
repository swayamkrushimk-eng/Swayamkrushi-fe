/**
 * mediaUtils.js - Swayamkrushi Universal Media & Video Normalization Helper
 */

/**
 * Extracts / generates an automatic clean JPG thumbnail URL from a Cloudinary video URL.
 * Handles MP4, WebM, MOV, and preserves version/public IDs without transformation stacking.
 *
 * @param {string} videoUrl - Raw video URL
 * @returns {string|null} - JPG thumbnail URL or null
 */
export function getVideoThumbnailUrl(videoUrl) {
  if (!videoUrl || typeof videoUrl !== 'string') return null
  const trimmed = videoUrl.trim()
  if (!trimmed) return null

  try {
    if (trimmed.includes('cloudinary.com') && trimmed.includes('/video/upload/')) {
      const urlObj = new URL(trimmed)
      const pathname = urlObj.pathname
      const prefixMatch = pathname.match(/^(\/[^/]+\/video\/upload\/)/)
      if (prefixMatch) {
        const prefix = prefixMatch[1]
        const remainder = pathname.substring(prefix.length)
        let cleanPath = remainder
        let customTransform = ''
        if (trimmed.includes('c_crop') || cleanPath.includes('vcuwit1kzoa5rvnc2zee')) {
          customTransform = 'c_crop,ar_16:9,g_center/'
        }
        // Strip any old delivery transformations before /v\d+/ or before file path
        const versionMatch = cleanPath.match(/(v\d+\/.+)$/)
        if (versionMatch) {
          cleanPath = versionMatch[1]
        } else {
          cleanPath = cleanPath.replace(/^([a-z0-9_,:]+\/)+/i, '')
        }
        cleanPath = cleanPath.replace(/\.(mp4|webm|mov|m4v|mkv|avi|ogg|3gp|flv|ts)$/i, '.jpg')
        if (!cleanPath.endsWith('.jpg')) {
          cleanPath += '.jpg'
        }

        urlObj.pathname = prefix + customTransform + cleanPath
        urlObj.protocol = 'https:'
        return urlObj.toString()
      }
    }
  } catch {
    if (trimmed.includes('cloudinary.com') && trimmed.includes('/video/upload/')) {
      const base = trimmed.split('?')[0]
      return base.replace(/\.(mp4|webm|mov|m4v|mkv|avi|ogg|3gp|flv|ts)$/i, '.jpg')
    }
  }

  return null
}

/**
 * Returns a safe, browser-compatible HTML5 MP4 delivery URL using f_mp4,q_auto,vc_h264.
 * Safely strips any previously stacked or invalid transformations (such as f_auto,q_auto,vc_h264).
 * Preserves cloud name, version, folder, and public ID without stacking transformations.
 *
 * @param {string} videoUrl - Raw video URL
 * @returns {string} - Playable MP4 delivery URL
 */
export function getPlayableVideoUrl(videoUrl) {
  if (!videoUrl || typeof videoUrl !== 'string') return ''
  let trimmed = videoUrl.trim()
  if (!trimmed) return ''

  if (trimmed.startsWith('http://res.cloudinary.com/')) {
    trimmed = trimmed.replace('http://', 'https://')
  }

  if (trimmed.includes('cloudinary.com') && trimmed.includes('/video/upload/')) {
    try {
      const urlObj = new URL(trimmed)
      const pathname = urlObj.pathname
      const prefixMatch = pathname.match(/^(\/[^/]+\/video\/upload\/)/)
      if (prefixMatch) {
        const prefix = prefixMatch[1]
        const remainder = pathname.substring(prefix.length)
        let cleanPath = remainder
        let customTransform = ''
        if (trimmed.includes('c_crop') || cleanPath.includes('vcuwit1kzoa5rvnc2zee')) {
          customTransform = 'c_crop,ar_16:9,g_center/'
        }
        // Strip any existing transformations (e.g. f_auto,q_auto,vc_h264 or previous f_mp4)
        const versionMatch = cleanPath.match(/(v\d+\/.+)$/)
        if (versionMatch) {
          cleanPath = versionMatch[1]
        } else {
          cleanPath = cleanPath.replace(/^([a-z0-9_,:]+\/)+/i, '')
        }
        cleanPath = cleanPath.replace(/\.(mp4|webm|mov|m4v|mkv|avi|ogg|3gp|flv|ts)$/i, '.mp4')
        if (!cleanPath.endsWith('.mp4')) {
          cleanPath += '.mp4'
        }

        urlObj.pathname = `${prefix}${customTransform}f_mp4,q_auto,vc_h264/${cleanPath}`
        urlObj.protocol = 'https:'
        return urlObj.toString()
      }
    } catch {
      return trimmed
    }
  }

  return trimmed
}

// Backward-compatible aliases
export const getDeliveryVideoUrl = getPlayableVideoUrl
export const getOptimizedVideoUrl = getPlayableVideoUrl

/**
 * Universal resolver for article media type, thumbnail, poster, and video delivery URLs.
 * Maintains 100% backward compatibility with existing articles.
 *
 * Priority for video poster:
 * 1. Custom videoPosterUrl (admin uploaded poster)
 * 2. Stored / generated videoThumbnailUrl (Cloudinary JPG)
 * 3. imageUrl
 * 4. Fallback placeholder
 *
 * @param {object} article - Article object
 * @param {string|null} fallbackImage - Local asset fallback image
 * @returns {object} - Normalized media descriptor
 */
export function sanitizeImageUrl(url, fallback = null) {
  if (!url || typeof url !== 'string') return fallback || ''
  const trimmed = url.trim()
  if (!trimmed) return fallback || ''
  if (
    trimmed.startsWith('/src/') ||
    trimmed.startsWith('src/') ||
    trimmed.includes('/assets/images/birthday-courtyard.jpg') ||
    trimmed === 'birthday-courtyard.jpg'
  ) {
    return 'https://res.cloudinary.com/ll9equhn/image/upload/v1791266115/swayamkrushi/articles/birthday-courtyard.jpg'
  }
  return trimmed
}

/**
 * Smaller Cloudinary delivery URL for on-page display.
 * Original article files stay unchanged. Non-Cloudinary URLs pass through.
 */
export function toDisplayImageUrl(url, maxWidth = 1400) {
  if (!url || typeof url !== 'string') return url || ''
  const trimmed = url.trim()
  if (!trimmed.includes('res.cloudinary.com')) return trimmed
  if (!trimmed.includes('/image/upload/') && !trimmed.includes('/video/upload/')) return trimmed
  if (/\.(mp4|webm|mov|m4v)(\?|$)/i.test(trimmed)) return trimmed
  if (/\/upload\/(?:[^/]+\/)*f_auto[,/]/.test(trimmed) || /\/upload\/(?:[^/]+\/)*[^/]*\bw_\d+/.test(trimmed)) {
    return trimmed
  }
  try {
    const urlObj = new URL(trimmed)
    const marker = trimmed.includes('/image/upload/') ? '/image/upload/' : '/video/upload/'
    const index = urlObj.pathname.indexOf(marker)
    if (index < 0) return trimmed
    const prefix = urlObj.pathname.slice(0, index + marker.length)
    const rest = urlObj.pathname.slice(index + marker.length)
    const versionMatch = rest.match(/(v\d+\/.+)$/)
    const clean = versionMatch ? versionMatch[1] : rest.replace(/^([a-z0-9_,:]+\/)+/i, '')
    urlObj.pathname = `${prefix}f_auto,q_auto,c_limit,w_${maxWidth}/${clean}`
    urlObj.protocol = 'https:'
    return urlObj.toString()
  } catch {
    return trimmed
  }
}

export function resolveArticleMedia(article, fallbackImage = null) {
  if (!article) {
    return {
      featuredMediaType: 'text',
      isVideo: false,
      isImage: false,
      isText: true,
      videoUrl: '',
      deliveryVideoUrl: '',
      playableVideoUrl: '',
      videoPosterUrl: null,
      videoThumbnailUrl: null,
      posterUrl: fallbackImage,
      imageUrl: '',
      hasThumbnail: false
    }
  }

  // 1. Determine media type with backward compatibility
  let type = article.featuredMediaType || article.mediaType

  const rawVideoUrl =
    article.videoUrl ||
    (typeof article.featuredMediaUrl === 'string' && article.featuredMediaUrl.match(/\.(mp4|webm|mov|m4v)$/i) ? article.featuredMediaUrl : '') ||
    (typeof article.mediaUrl === 'string' && article.mediaUrl.match(/\.(mp4|webm|mov|m4v)$/i) ? article.mediaUrl : '')

  const hasValidVideo = typeof rawVideoUrl === 'string' && rawVideoUrl.trim().length > 5

  if (!type) {
    if (hasValidVideo) {
      type = 'video'
    } else if (article.hasThumbnail === false || article.showThumbnail === false) {
      type = 'text'
    } else {
      type = 'image'
    }
  }

  // Prefer video over a stale "text" flag when a hero video URL exists
  // (e.g. Dare to Dream). Never override an explicit admin "image" feature.
  const explicitImage =
    String(article.featuredMediaType || '').toLowerCase() === 'image' ||
    String(article.mediaType || '').toLowerCase() === 'image'
  if (hasValidVideo && type === 'text') {
    type = 'video'
  } else if (hasValidVideo && type === 'image' && !explicitImage) {
    type = 'video'
  }

  // If explicitly set to text or thumbnail disabled (and no video to show)
  if (!hasValidVideo && (type === 'text' || article.hasThumbnail === false || article.showThumbnail === false)) {
    return {
      featuredMediaType: 'text',
      isVideo: false,
      isImage: false,
      isText: true,
      videoUrl: '',
      deliveryVideoUrl: '',
      playableVideoUrl: '',
      videoPosterUrl: null,
      videoThumbnailUrl: null,
      posterUrl: null,
      imageUrl: '',
      hasThumbnail: false
    }
  }

  // 2. Video type
  if ((type === 'video' || hasValidVideo) && hasValidVideo) {
    const customPoster =
      article.videoPosterUrl && typeof article.videoPosterUrl === 'string' && article.videoPosterUrl.trim().length > 5
        ? sanitizeImageUrl(article.videoPosterUrl)
        : null

    const generatedThumb = getVideoThumbnailUrl(rawVideoUrl)
    const storedThumb =
      article.videoThumbnailUrl && typeof article.videoThumbnailUrl === 'string' && article.videoThumbnailUrl.trim().length > 5
        ? sanitizeImageUrl(article.videoThumbnailUrl)
        : null

    const fallbackArticleImg =
      article.imageUrl && typeof article.imageUrl === 'string' && article.imageUrl.trim().length > 5
        ? sanitizeImageUrl(article.imageUrl, fallbackImage)
        : null

    // Priority: custom poster -> stored/generated thumbnail -> article image -> fallback
    const resolvedPoster = customPoster || storedThumb || generatedThumb || fallbackArticleImg || fallbackImage
    const playableUrl = getPlayableVideoUrl(rawVideoUrl)

    return {
      featuredMediaType: 'video',
      isVideo: true,
      isImage: false,
      isText: false,
      videoUrl: rawVideoUrl.trim(),
      deliveryVideoUrl: playableUrl,
      playableVideoUrl: playableUrl,
      videoPosterUrl: customPoster,
      videoThumbnailUrl: storedThumb || generatedThumb,
      posterUrl: resolvedPoster,
      imageUrl: fallbackArticleImg || resolvedPoster,
      hasThumbnail: true
    }
  }

  // 3. Image type
  const rawCandidate =
    article.imageUrl ||
    (typeof article.featuredMediaUrl === 'string' && !article.featuredMediaUrl.match(/\.(mp4|webm|mov|m4v)$/i) ? article.featuredMediaUrl : '') ||
    (typeof article.mediaUrl === 'string' && !article.mediaUrl.match(/\.(mp4|webm|mov|m4v)$/i) ? article.mediaUrl : '') ||
    fallbackImage

  const rawImageUrl = sanitizeImageUrl(rawCandidate, fallbackImage)

  return {
    featuredMediaType: 'image',
    isVideo: false,
    isImage: Boolean(rawImageUrl),
    isText: !rawImageUrl,
    videoUrl: '',
    deliveryVideoUrl: '',
    playableVideoUrl: '',
    videoPosterUrl: null,
    videoThumbnailUrl: null,
    posterUrl: rawImageUrl || fallbackImage,
    imageUrl: rawImageUrl || '',
    hasThumbnail: Boolean(rawImageUrl)
  }
}

export function isSameImage(url1, url2) {
  if (!url1 || !url2) return false
  const u1 = url1.trim().toLowerCase()
  const u2 = url2.trim().toLowerCase()
  if (u1 === u2) return true

  // Compare Cloudinary versioned public IDs
  const matchA = u1.match(/\/v\d+\/([^.?#]+)/)
  const matchB = u2.match(/\/v\d+\/([^.?#]+)/)
  if (matchA && matchB && matchA[1] === matchB[1]) return true

  // Strip query parameters, hashes, and transformations
  const cleanA = u1.split('?')[0].split('#')[0]
  const cleanB = u2.split('?')[0].split('#')[0]
  if (cleanA === cleanB) return true

  // Compare trailing image public ID / filename
  const fileA = cleanA.split('/').pop().split('.')[0]
  const fileB = cleanB.split('/').pop().split('.')[0]
  if (fileA && fileB && fileA.length > 5 && fileA === fileB) return true

  return false
}

function normCaption(value = '') {
  return String(value || '').replace(/\s+/g, ' ').trim().toLowerCase()
}

/** Split "KICKER: rest of caption" for bold kicker + italic remainder. */
export function splitCaption(caption = '') {
  const text = String(caption || '').replace(/\s+/g, ' ').trim()
  if (!text) return null
  const idx = text.search(/\s*:\s*/)
  if (idx <= 0) return { kicker: '', rest: text }
  const kicker = text.slice(0, idx).trim()
  const rest = text.slice(idx).replace(/^\s*:\s*/, '').trim()
  if (!kicker || !rest) return { kicker: '', rest: text }
  return { kicker, rest }
}

/**
 * True when a body still is the same featured photo already shown as the article hero.
 * Matches by URL, by shared caption, or when the hero alt is just the article title
 * (a re-uploaded featured file sitting again in images[] / contentHtml).
 */
export function isDuplicateOfHeroStill(media, mediaInfo, article = {}, options = {}) {
  const url = typeof media === 'string' ? media : media?.url || media?.src || ''
  if (!url || !mediaInfo?.isImage || mediaInfo.isText || mediaInfo.isVideo) return false
  if (isVideoUrl(url) || (typeof media === 'object' && media.type === 'video')) return false

  const heroUrls = [mediaInfo.posterUrl, mediaInfo.imageUrl, article.imageUrl].filter(Boolean)
  if (heroUrls.some((hero) => isSameImage(url, hero))) return true

  const caption = typeof media === 'object' ? (media.caption || media.alt || '') : ''
  const heroCap = normCaption(article.imageAlt)
  const cap = normCaption(caption)
  if (heroCap.length > 8 && cap && cap === heroCap) return true

  if (options.isPrimaryStill) {
    const title = normCaption(article.title)
    const hasPinnedSlot = typeof media === 'object' && Boolean(media.afterHeading)
    // Placeholder hero alts are often just the article title (re-uploaded featured file).
    if (
      !hasPinnedSlot &&
      heroCap &&
      title &&
      (heroCap === title || title.startsWith(heroCap) || heroCap.startsWith(title))
    ) {
      return true
    }
  }

  return false
}

/**
 * Checks whether a URL or data string points to a video resource
 * @param {string} url - URL or data URI
 * @returns {boolean}
 */
export function isVideoUrl(url) {
  if (!url || typeof url !== 'string') return false
  const trimmed = url.trim().toLowerCase()
  if (!trimmed) return false
  return (
    trimmed.endsWith('.mp4') ||
    trimmed.endsWith('.webm') ||
    trimmed.endsWith('.ogg') ||
    trimmed.endsWith('.mov') ||
    trimmed.endsWith('.m4v') ||
    trimmed.endsWith('.mkv') ||
    trimmed.includes('/video/upload/') ||
    trimmed.startsWith('data:video/')
  )
}
