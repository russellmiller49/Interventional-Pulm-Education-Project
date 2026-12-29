import {
  getTracheostomyPart,
  tracheostomyModelParts,
  tracheostomyPartColors,
} from '@/features/tracheostomy/content/modelParts'

describe('tracheostomy segmented 3D model content', () => {
  test('every selectable component has a unique id and color', () => {
    const ids = tracheostomyModelParts.map((part) => part.id)

    expect(new Set(ids).size).toBe(ids.length)
    expect(Object.keys(tracheostomyPartColors).sort()).toEqual([...ids].sort())
  })

  test('the removable components encode the critical setup guardrails', () => {
    expect(getTracheostomyPart('obturator').safety).toMatch(/no gas passes/i)
    expect(getTracheostomyPart('inner-cannula').safety).toMatch(/comes out before anything else/i)
  })

  test('cuff teaching prevents the unsafe speaking-valve state', () => {
    const cuff = getTracheostomyPart('cuff')

    expect(cuff.description).toMatch(/seals the trachea/i)
    expect(cuff.safety).toMatch(
      /speaking valve on an inflated cuff lets the patient breathe in and not out/i,
    )
    expect(cuff.safety).toMatch(/still seep past an inflated cuff/i)
  })

  test('unknown component ids fall back to the complete model copy', () => {
    expect(getTracheostomyPart('missing' as never).id).toBe('whole')
  })
})
