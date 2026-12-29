'use client'

import dynamic from 'next/dynamic'
import { useSearchParams } from 'next/navigation'
import {
  Component,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react'
import { Clock3, Monitor, Smartphone } from 'lucide-react'
import { type Challenge, challengeVariant } from './catalog'
import { trackChallenge, type Action } from './activity'
import { ShareChallenge } from './ShareChallenge'
import { ScreenGate } from './kit/ChallengeShell'
import { screenWords } from './kit/screen'
import type { ChallengeProps } from './kit/types'

// Each challenge loads only its own simulator.
const loading = () => <p role="status">Loading the challenge…</p>
const library: Record<Challenge['slug'], ComponentType<ChallengeProps>> = {
  'float-and-wedge': dynamic(() => import('./library/float-and-wedge'), { ssr: false, loading }),
  'stage-the-mediastinum': dynamic(() => import('./library/stage-the-mediastinum'), {
    ssr: false,
    loading,
  }),
  'peak-pressure-alarm': dynamic(() => import('./library/peak-pressure-alarm'), {
    ssr: false,
    loading,
  }),
  'drive-without-labels': dynamic(() => import('./library/drive-without-labels'), {
    ssr: false,
    loading,
  }),
  'read-the-circuit': dynamic(() => import('./library/read-the-circuit'), { ssr: false, loading }),
  'nodule-from-the-tip': dynamic(() => import('./library/nodule-from-the-tip'), {
    ssr: false,
    loading,
  }),
  'breath-out-of-step': dynamic(() => import('./library/breath-out-of-step'), {
    ssr: false,
    loading,
  }),
  'left-paratracheal': dynamic(() => import('./library/left-paratracheal'), {
    ssr: false,
    loading,
  }),
  'time-the-balloon': dynamic(() => import('./library/time-the-balloon'), { ssr: false, loading }),
  'crrt-pressure-alarm': dynamic(() => import('./library/crrt-pressure-alarm'), {
    ssr: false,
    loading,
  }),
  'write-the-prescription': dynamic(() => import('./library/write-the-prescription'), {
    ssr: false,
    loading,
  }),
  'trace-the-route': dynamic(() => import('./library/trace-the-route'), { ssr: false, loading }),
  'landmarks-from-the-esophagus': dynamic(() => import('./library/landmarks-from-the-esophagus'), {
    ssr: false,
    loading,
  }),
  'match-the-ct': dynamic(() => import('./library/match-the-ct'), { ssr: false, loading }),
  'where-am-i': dynamic(() => import('./library/where-am-i'), { ssr: false, loading }),
  'two-arterial-lines': dynamic(() => import('./library/two-arterial-lines'), {
    ssr: false,
    loading,
  }),
  'low-flow-alarm': dynamic(() => import('./library/low-flow-alarm'), { ssr: false, loading }),
  'set-the-peep': dynamic(() => import('./library/set-the-peep'), { ssr: false, loading }),
  'tool-in-lesion': dynamic(() => import('./library/tool-in-lesion'), { ssr: false, loading }),
}

export function Retry({ retry }: { retry: () => void }) {
  return (
    <div role="alert" className="space-y-3 rounded-xl border p-4">
      <p>The challenge could not load. Please try again.</p>
      <button
        type="button"
        className="min-h-11 rounded-lg border px-4 font-semibold"
        onClick={retry}
      >
        Retry
      </button>
    </div>
  )
}

class ChallengeBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (this.state.failed) return <Retry retry={() => this.setState({ failed: false })} />
    return this.props.children
  }
}

export function ChallengePanel({
  item,
  locale,
  sharePath,
  onAction = trackChallenge,
  inPage = false,
}: {
  item: Challenge
  locale: string
  /** The address the share buttons copy, where it is not the development hub's. */
  sharePath?: string
  /** What to do with "opened", "finished" and the rest. Each arrives once per visit to the challenge. */
  onAction?: (item: Challenge, action: Action) => void
  /** Part of a page with its own header, rather than filling a frame. */
  inPage?: boolean
}) {
  const search = useSearchParams()
  const [variant, setVariant] = useState<string>(() => challengeVariant(item, search.get('case')))
  const heading = useRef<HTMLHeadingElement>(null)
  const sent = useRef(new Set<Action>())
  const track = useCallback(
    (action: Action) => {
      if (sent.current.has(action)) return
      sent.current.add(action)
      onAction(item, action)
    },
    [item, onAction],
  )
  useEffect(() => {
    track('open')
  }, [track])
  // The patient on screen rides in the address, so feedback records which one it was about.
  useEffect(() => {
    const url = new URL(window.location.href)
    if (variant === item.variants[0]) url.searchParams.delete('case')
    else url.searchParams.set('case', variant)
    window.history.replaceState(window.history.state, '', url)
  }, [variant, item.variants])
  const nextVariant =
    item.variants.length > 1
      ? () => {
          track('another')
          const variants: readonly string[] = item.variants
          setVariant(variants[(variants.indexOf(variant) + 1) % variants.length])
          heading.current?.focus({ preventScroll: true })
          heading.current?.scrollIntoView({ block: 'start' })
        }
      : undefined
  const Run = library[item.slug]
  const ScreenIcon = item.screen === 'phone' ? Smartphone : Monitor
  return (
    <div
      className={
        (inPage
          ? '[--challenge-top:var(--site-header-height,0px)] '
          : 'fixed inset-0 z-50 overflow-auto bg-slate-100 ') +
        'text-slate-950 [color-scheme:light] [overflow-wrap:anywhere]'
      }
    >
      <div className={inPage ? '' : 'mx-auto max-w-[1680px] sm:px-3 sm:py-3'}>
        <section className="space-y-4 border-t-4 border-teal-600 bg-white p-4 shadow-sm sm:rounded-2xl sm:p-5">
          <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1 border-b border-slate-200 pb-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-teal-800">{item.topic} · Quick challenge</p>
              <h1
                ref={heading}
                tabIndex={-1}
                className="scroll-mt-20 text-2xl font-bold tracking-tight outline-none sm:text-3xl"
              >
                {item.title}
              </h1>
            </div>
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-medium text-slate-600">
              <span className="inline-flex items-center gap-1">
                <Clock3 size={16} aria-hidden />
                {item.minutes}
              </span>
              <span className="inline-flex items-center gap-1">
                <ScreenIcon size={16} aria-hidden />
                {screenWords[item.screen]}
              </span>
            </p>
          </header>
          <ScreenGate need={item.screen}>
            <ChallengeBoundary key={variant}>
              <Run
                item={item}
                locale={locale}
                variant={variant}
                track={track}
                nextVariant={nextVariant}
              />
            </ChallengeBoundary>
          </ScreenGate>
          <footer className="border-t border-slate-200 pt-2 text-slate-700">
            <ShareChallenge item={item} locale={locale} path={sharePath} />
            <p className="mt-2 text-sm">For supervised learning only.</p>
          </footer>
        </section>
      </div>
    </div>
  )
}
