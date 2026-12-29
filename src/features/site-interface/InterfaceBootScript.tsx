import Script from 'next/script'

import {
  SITE_INTERFACE_ATTRIBUTE,
  SITE_INTERFACE_COOKIE,
  SITE_INTERFACE_COOKIE_ON,
  SITE_INTERFACE_STAGE,
  interfaceStageFor,
} from './stage'

/*
 * Runs before first paint.
 *
 * During `preview` it marks the document when this browser has the preview switched on, so the
 * current header and footer never flash while the new ones mount. The cookie is checked again,
 * with the account, before anything new is shown (`useNewInterface`).
 *
 * On a document showing the new interface it also applies the saved colour theme, which the theme
 * provider otherwise applies only after the page has painted once in the light theme.
 */
const mark =
  SITE_INTERFACE_STAGE === 'live'
    ? 'var n=true;'
    : `var n=document.cookie.split('; ').indexOf('${SITE_INTERFACE_COOKIE}=${SITE_INTERFACE_COOKIE_ON}')>-1;if(n)d.setAttribute('${SITE_INTERFACE_ATTRIBUTE}','next');`

const theme = `if(n){var t=null;try{t=localStorage.getItem('theme')}catch(e){}if(t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches))d.classList.add('dark')}`

const script = `try{var d=document.documentElement;${mark}${theme}}catch(e){}`

export function InterfaceBootScript({ locale }: { locale: string }) {
  if (interfaceStageFor(locale) === 'off') return null
  return (
    // Rendered by the root layout (`app/[locale]/layout.tsx`), which is where the App Router
    // allows a `beforeInteractive` script; the rule only recognizes the Pages Router's document.
    // eslint-disable-next-line @next/next/no-before-interactive-script-outside-document
    <Script id="site-interface-boot" strategy="beforeInteractive">
      {script}
    </Script>
  )
}
