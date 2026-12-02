import { render, screen } from '@testing-library/react'

import { boardReviewChapters } from '@/data/board-review'

import { BoardReviewCard } from './BoardReviewCard'

jest.mock('@/i18n/handoff', () => ({
  HandoffContent: ({ children }: { children: React.ReactNode }) => children,
}))

jest.mock('@/i18n/navigation', () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

describe('BoardReviewCard', () => {
  it('links every chapter to its module and offers its audio companion', () => {
    for (const chapter of boardReviewChapters) {
      const { unmount } = render(<BoardReviewCard chapter={chapter} />)

      expect(screen.getByRole('link', { name: /enter module/i })).toHaveAttribute(
        'href',
        `/board-prep/${chapter.slug}`,
      )
      expect(screen.getByRole('button', { name: /listen to audio companion/i })).toBeInTheDocument()

      unmount()
    }
  })

  it('keeps the module link when a chapter has no recording', () => {
    const withoutAudio = { ...boardReviewChapters[0], audioFile: undefined }

    render(<BoardReviewCard chapter={withoutAudio} />)

    expect(screen.getByRole('link', { name: /enter module/i })).toHaveAttribute(
      'href',
      `/board-prep/${withoutAudio.slug}`,
    )
    expect(screen.queryByRole('button', { name: /audio companion/i })).not.toBeInTheDocument()
  })
})
