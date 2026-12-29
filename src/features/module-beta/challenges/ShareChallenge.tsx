'use client'

import { useState } from 'react'
import { Link2, MessageCircle } from 'lucide-react'
import { type Challenge, challengePath } from './catalog'

export function ShareChallenge({
  item,
  locale,
  path = challengePath(item),
}: {
  item: Challenge
  locale: string
  /** The address to share, without the locale. The development hub's unless told otherwise. */
  path?: string
}) {
  const [fallback, setFallback] = useState('')
  const [notice, setNotice] = useState('')
  async function copy(message: boolean) {
    const url = window.location.origin + '/' + locale + path
    const value = message
      ? item.question +
        ' Try this ' +
        item.minutes.replace(' min', '-minute') +
        ' challenge' +
        (item.screen === 'phone' ? ' on your phone. ' : ' on a tablet or computer. ') +
        url
      : url
    try {
      await navigator.clipboard.writeText(value)
      setFallback('')
      setNotice(message ? 'Message copied' : 'Link copied')
    } catch {
      setNotice('Select the text below to copy it.')
      setFallback(value)
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-x-4 text-sm">
      <button
        type="button"
        className="inline-flex min-h-11 items-center gap-1.5 underline-offset-4 hover:underline"
        onClick={() => copy(false)}
      >
        <Link2 size={16} aria-hidden />
        Copy link
      </button>
      <button
        type="button"
        className="inline-flex min-h-11 items-center gap-1.5 underline-offset-4 hover:underline"
        onClick={() => copy(true)}
      >
        <MessageCircle size={16} aria-hidden />
        Copy message
      </button>
      <span role="status">{notice}</span>
      {fallback && (
        <textarea
          aria-label="Text to copy"
          className="w-full rounded-md border bg-background p-2 text-foreground"
          rows={5}
          readOnly
          onFocus={(event) => event.target.select()}
          value={fallback}
        />
      )}
    </div>
  )
}
