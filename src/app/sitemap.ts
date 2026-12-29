import type { MetadataRoute } from 'next'

import { boardReviewChapters } from '@/data/board-review'
import { publicEbusTrainingModules } from '@/data/ebus-training'
import { catalogEntries } from '@/features/lms/catalog/modules'
import { learningPaths } from '@/features/lms/catalog/paths'
import { listedChallenges, publicChallengePath } from '@/features/module-beta/challenges/release'
import { course as ablationCourse } from '@/features/peripheral-ablation/content/course'
import { lessonHref as courseLessonHref } from '@/features/procedure-course/course'
import { rigidCourse } from '@/features/rigid-bronchoscopy/course/course'
import { course as therapeuticCourse } from '@/features/therapeutic-bronchoscopy/course'
import { course as thermalCourse } from '@/features/thermal-ablation/content/course'
import {
  lessonHref as thoracoscopyLessonHref,
  lessons as thoracoscopyLessons,
} from '@/features/thoracoscopy/content/lessons'
import { lessonHref, lessons as tracheostomyLessons } from '@/features/tracheostomy/content/lessons'
import { SITE_INTERFACE_STAGE, interfaceServesLocale } from '@/features/site-interface/stage'
import { activeLocales, defaultLocale } from '@/i18n/locale'
import { localizePath } from '@/i18n/path'
import { listCreativeCommonsCategories } from '@/lib/creative-commons'
import { env } from '@/lib/env'
import { isIndexableInterfacePath, isPublicListedPath } from '@/lib/site-auth/access'

const candidatePaths = [
  '/',
  '/board-prep',
  ...boardReviewChapters.map((chapter) => `/board-prep/${chapter.slug}`),
  '/ebus-training',
  ...publicEbusTrainingModules.map((module) => module.href),
  '/tnm-9-staging',
  '/learn/anatomy',
  '/bronch-navigation-trainer',
  '/fluoroview',
  '/therapeutic-bronchoscopy',
  ...therapeuticCourse.lessons.map(({ id }) => courseLessonHref(therapeuticCourse, id)),
  '/therapeutic-bronchoscopy/simulator',
  '/therapeutic-bronchoscopy/practice',
  '/therapeutic-bronchoscopy/assessment',
  '/therapeutic-bronchoscopy/references',
  '/airway-stent-mechanics',
  '/rigid-bronchoscopy',
  ...rigidCourse.lessons.map(({ id }) => courseLessonHref(rigidCourse, id)),
  '/rigid-bronchoscopy/practice',
  '/rigid-bronchoscopy/assessment',
  '/rigid-bronchoscopy/references',
  '/thermal-ablation',
  ...thermalCourse.lessons.map(({ id }) => courseLessonHref(thermalCourse, id)),
  '/thermal-ablation/laser-lab',
  '/thermal-ablation/electrosurgery-lab',
  '/thermal-ablation/practice',
  '/thermal-ablation/assessment',
  '/thermal-ablation/references',
  '/peripheral-ablation',
  ...ablationCourse.lessons.map(({ id }) => courseLessonHref(ablationCourse, id)),
  '/peripheral-ablation/compare',
  '/peripheral-ablation/practice',
  '/peripheral-ablation/assessment',
  '/peripheral-ablation/references',
  '/tracheostomy',
  ...tracheostomyLessons.map(({ id }) => lessonHref(id)),
  '/tracheostomy/practice',
  '/tracheostomy/assessment',
  '/tracheostomy/references',
  '/medical-thoracoscopy',
  ...thoracoscopyLessons.map(({ id }) => thoracoscopyLessonHref(id)),
  '/medical-thoracoscopy/simulator',
  '/medical-thoracoscopy/practice',
  '/medical-thoracoscopy/assessment',
  '/medical-thoracoscopy/references',
  '/journal-club-podcasts',
  '/resources/creative-commons',
  ...listCreativeCommonsCategories().map(
    (category) => `/resources/creative-commons/${category.slug}`,
  ),
  '/resources/vibe-coding-for-clinicians',
]

/** The rebuilt interface's own pages, once everyone gets it, in the languages it is written in. */
const interfacePaths =
  SITE_INTERFACE_STAGE === 'live'
    ? [
        '/catalog',
        ...catalogEntries.map(({ id }) => `/catalog/${id}`),
        '/paths',
        ...learningPaths.map(({ id }) => `/paths/${id}`),
        ...(listedChallenges.length > 0 ? ['/challenges'] : []),
        ...listedChallenges.map(publicChallengePath),
      ]
    : []

/**
 * The pages a signed-out visitor can really open, at the localized address they are served from,
 * with each one's other languages. The access rules have the last word: a path they do not list
 * never appears here.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const url = (path: string, locale: (typeof activeLocales)[number]) =>
    `${env.NEXT_PUBLIC_SITE_URL}${localizePath(path, locale)}`

  const entries = (path: string, locales: readonly (typeof activeLocales)[number][]) => {
    const languages = {
      ...Object.fromEntries(locales.map((locale) => [locale, url(path, locale)])),
      'x-default': url(path, defaultLocale),
    }

    return locales.map((locale) => ({ url: url(path, locale), alternates: { languages } }))
  }

  return [
    ...candidatePaths.filter(isPublicListedPath).flatMap((path) => entries(path, activeLocales)),
    ...interfacePaths
      .filter(isIndexableInterfacePath)
      .flatMap((path) => entries(path, activeLocales.filter(interfaceServesLocale))),
  ]
}
