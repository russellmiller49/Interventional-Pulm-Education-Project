'use client'

import dynamic from 'next/dynamic'
import { useSearchParams } from 'next/navigation'
import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Clock3 } from 'lucide-react'
import { type Challenge } from './catalog'
import { Retry } from './Exercise'
import { trackChallenge, type Action } from './activity'
import { ShareChallenge } from './ShareChallenge'

// Mount the interactive controls together with their load handlers even for cached images.
const loading = () => <p role="status">Loading example…</p>
const exercises = {
  'icu-hemodynamics': dynamic(() => import('./Tracing'), { ssr: false, loading }),
  'bronchoscopy-foundations': dynamic(() => import('./Opening'), { ssr: false, loading }),
  'ebus-guided': dynamic(() => import('./Station'), { ssr: false, loading }),
  'mechanical-ventilation': dynamic(() => import('./Breath'), { ssr: false, loading }),
}
class ExampleBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (this.state.failed) return <Retry retry={() => this.setState({ failed: false })} />
    return this.props.children
  }
}

export function ChallengePanel({ item, locale }: { item: Challenge; locale: string }) {
  const search = useSearchParams()
  const [index, setIndex] = useState<0 | 1>(search.get('case') === 'second' ? 1 : 0)
  const heading = useRef<HTMLHeadingElement>(null)
  const sent = useRef(new Set<Action>())
  const track = useCallback(
    (action: Action) => {
      if (sent.current.has(action)) return
      sent.current.add(action)
      trackChallenge(item, action)
    },
    [item],
  )
  useEffect(() => {
    track('open')
  }, [track])
  useEffect(() => {
    if (index === 1) {
      heading.current?.focus({ preventScroll: true })
      heading.current?.scrollIntoView({ block: 'start' })
      const url = new URL(window.location.href)
      url.searchParams.set('case', 'second')
      window.history.replaceState(window.history.state, '', url)
    }
  }, [index])
  const Example = exercises[item.moduleId]
  return (
    <div className="fixed inset-0 z-50 overflow-auto bg-slate-100 text-slate-950 [color-scheme:light] [overflow-wrap:anywhere]">
      <div className="mx-auto max-w-3xl sm:py-6">
        <section className="space-y-5 border-t-4 border-teal-600 bg-white p-4 shadow-sm sm:rounded-2xl sm:p-7">
          <header className="space-y-2 border-b border-slate-200 pb-4">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm font-semibold text-teal-800">
              <span>{item.topic}</span>
              <span className="inline-flex items-center gap-1">
                <Clock3 size={16} aria-hidden />
                {index ? 'Second example' : '2–3 min'}
              </span>
            </div>
            <h1
              ref={heading}
              tabIndex={-1}
              className="scroll-mt-16 text-2xl font-bold tracking-tight outline-none sm:text-3xl"
            >
              {item.title}
            </h1>
          </header>
          <ExampleBoundary key={index}>
            <Example
              item={item}
              locale={locale}
              index={index}
              track={track}
              another={() => {
                track('another')
                setIndex(1)
              }}
            />
          </ExampleBoundary>
          <footer className="border-t border-slate-200 pt-2 text-slate-700">
            <ShareChallenge item={item} locale={locale} />
            <p className="mt-2 text-sm">For supervised learning only.</p>
          </footer>
        </section>
      </div>
    </div>
  )
}
