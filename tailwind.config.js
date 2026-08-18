/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        // Instrument Sans site-wide, per explicit request that the whole app
        // read like the home page. `sans` is the actual default — `index.css`
        // sets `font-sans` on `html, body`, so every page and every app
        // component (admin tables, forms, the builder dashboard) inherits this
        // without an per-page `font-editorial` class. The stack itself is
        // identical to `editorial` below, which is now redundant rather than
        // different: nothing currently setting `font-editorial` needs to change,
        // since it now names the same font the page would already have; it is
        // kept rather than removed so no existing className breaks.
        sans: [
          '"Instrument Sans"',
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Display"',
          '"SF Pro Text"',
          '"Segoe UI"',
          'Inter',
          'Roboto',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
        editorial: [
          '"Instrument Sans"',
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Display"',
          '"SF Pro Text"',
          '"Segoe UI"',
          'Inter',
          'Roboto',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
        // Global default `font-mono` override. As of 2026-08-11 the only
        // existing consumer is `components/ui/chart.tsx`'s tooltip value
        // (`font-mono tabular-nums` on a numeric chart figure) — a mono
        // numeral font there is a harmless, arguably positive change, so this
        // was overridden globally rather than scoped, matching the mockup's
        // own literal font-family everywhere it marks a figure as monospace.
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      letterSpacing: {
        display: '-0.022em',
        heading: '-0.014em',
      },
      // Continuous "breathing" for the closing CTA's ribbon arcs on
      // `/pre-booking` (`components/prebooking/ClosingCta.tsx`). Two cycles of
      // different length and shape so a stack of arcs given staggered negative
      // delays never reads as one synchronised pulse. Transform/opacity only —
      // both composited, so the loop costs no layout or paint.
      keyframes: {
        ribbonPulse: {
          '0%, 100%': { transform: 'scale(1, 1)', opacity: '0.45' },
          '50%': { transform: 'scale(1.035, 1.07)', opacity: '0.85' },
        },
        ribbonPulseAlt: {
          '0%, 100%': { transform: 'scale(1.02, 1.05)', opacity: '0.75' },
          '50%': { transform: 'scale(1, 1)', opacity: '0.35' },
        },
        glowBreathe: {
          '0%, 100%': { transform: 'scale(1)', opacity: '0.62' },
          '50%': { transform: 'scale(1.06)', opacity: '0.78' },
        },
      },
      animation: {
        'ribbon-pulse': 'ribbonPulse 7s cubic-bezier(0.4, 0, 0.2, 1) infinite',
        'ribbon-pulse-alt': 'ribbonPulseAlt 8.5s cubic-bezier(0.4, 0, 0.2, 1) infinite',
        'glow-breathe': 'glowBreathe 9s cubic-bezier(0.4, 0, 0.2, 1) infinite',
      },
      colors: {
        primary: '#3a6fdb',
        dark: '#1d1d1f',
        muted: '#8a8a8f',
        surface: '#e8e8ec',
        secondary: '#6e6e73',
        label: '#a8a8ad',
        light: '#f4f4f6',
        green: '#1d8a5b',
        star: '#c9a23a',
        // "Stone" editorial palette — page-scoped tokens for /projects/:id's
        // 2026-08-11 exact-mockup rebuild. Do not reuse these on any other
        // page, and do not touch the tokens above (used across the whole app).
        //
        // 2026-08-11 (third pass): reverted to the mockup's own exact hex
        // values, per explicit instruction to match it exactly rather than
        // adapt it — the two gray-shifted passes above are superseded, not
        // layered on. The mockup itself defines exactly two page-level tones
        // (`#FBFAF8` everywhere, `#F5F3EF` for its one highlighted section —
        // the EMI block and an "Ask the builder" callout) plus white cards
        // and a dark CTA; there is no third gray in the source design. So
        // `band` and `wash` are now literally the same real value from the
        // mockup (`#F5F3EF`), not an invented step — `ProjectDetail.tsx`
        // still alternates `bg`/`band` section by section to keep sections
        // visually distinct while scrolling, it just alternates between the
        // mockup's own two real tones instead of custom ones.
        stone: {
          bg: '#FBFAF8',
          band: '#F5F3EF',
          card: '#FFFFFF',
          ink: '#16181A',
          'ink-soft': '#3A3F44',
          body: '#5C6166',
          muted: '#6B6F73',
          faint: '#8A8F94',
          label: '#96999D',
          hairline: '#E9E6E0',
          'hairline-soft': '#EFECE6',
          border: '#E4E1DB',
          wash: '#F5F3EF',
          plate: '#FAF9F7',
        },
        accent: {
          blue: '#0B4F8A',
          'blue-soft': '#5D82A3',
          'blue-bg': '#EDF3F9',
          'blue-bg-strong': '#F4F8FB',
          'blue-border': '#C9DAE8',
          'blue-border-soft': '#DCE7F0',
        },
        success: {
          text: '#2F6B4C',
          bg: '#F2F8F4',
          border: '#C2DCCD',
        },
        warn: {
          text: '#8A6220',
          bg: '#FBF4E9',
          border: '#E2C9A6',
        },
        // Page-scoped palette for `/pre-booking` only, added 2026-08-12. That
        // page is a faithful rebuild of a supplied marketing design whose blues
        // are a whole tone deeper than the app's `primary` (#3a6fdb) and whose
        // surfaces are white-on-near-white rather than the app's `light` gray.
        // Scoped the same way `stone` is scoped to /projects/:id: do not reuse
        // these anywhere else, and do not retune the app-wide tokens above to
        // match them. `constants/theme.ts` is deliberately untouched — these
        // are presentation tokens for one page, not shared design tokens, so
        // there is no `crem-canvas` counterpart to keep in sync.
        prebook: {
          ink: '#0E1526',
          'ink-soft': '#1D2939',
          // Stops for the gradient-filled headings. The reference fills every
          // display heading with a vertical gradient rather than colouring a
          // second line differently — black at the cap height fading to blue at
          // the baseline, and white to pale blue on the dark band.
          'grad-top': '#000000',
          'grad-bottom': '#013B9A',
          'sky-top': '#FFFFFF',
          // Was a pale blue (`#A5D1EF`) matching the reference's own blue
          // trust band; now neutral grey, per explicit request that band not
          // be blue at all. Only ever used there (`GradientText
          // variant="sky"`), so nothing else on the page is affected.
          'sky-bottom': '#C3C7CE',
          // `blue`/`blue-deep`/`azure` are this page's whole ACCENT ramp —
          // solid button fills, icon backgrounds, hover states, glows, the
          // bento diamond card — everywhere across `/pre-booking` except the
          // gradient-filled headings (`GradientText`, which reads `grad-*`/
          // `sky-*` above, deliberately untouched here). Originally a real
          // blue ramp; now grey, per explicit request that no accent colour
          // on the page be blue. Kept the same names rather than renaming to
          // `grey`/`grey-deep`/`ash` — renaming every call site across a
          // dozen components for a colour swap that might change again would
          // be pure churn with no behavioural upside.
          blue: '#6B7280',
          'blue-deep': '#374151',
          azure: '#9CA3AF',
          // The trust band's panel fill — its own separate ramp, so the band
          // reads as a distinct surface rather than disappearing into the rest
          // of the page. Deep ink into cool charcoal since the band became a
          // full-screen card: the previous ramp bottomed out at a mid grey
          // (`#6E7681`), which was fine on a 680px band but read washed and
          // muddy at viewport size, and left the white body copy and the
          // low-opacity `StatArtwork` icons short of contrast over the lower
          // half. Still strictly neutral — no hue, per the standing decision
          // that nothing on this page carries a blue accent.
          'panel-top': '#0B0F17',
          'panel-bottom': '#242B39',
          body: '#667085',
          label: '#8A94A6',
          // Neutral grey, not the blue-leaning off-white this was (`#F6F8FB`,
          // which carried ~5 points more blue than red and read as a pale blue
          // wash across a whole grid of cards). Same value family as the rest of
          // the page's greys, per the standing decision that nothing here reads
          // blue. Two call sites: the "Our Solutions" bento tiles and
          // `SegmentExplorer`'s card media panel.
          card: '#F4F4F5',
          hairline: '#E6EAF2',
          border: '#DFE5EF',
          // NOTE: the landing page's own palette is NOT here. It lives in
          // `src/index.css` as `--pb-*` custom properties, and the page's
          // components reference those directly with arbitrary values
          // (`text-[color:var(--pb-bone)]`).
          //
          // That indirection is deliberate and was earned the hard way. A Vite
          // dev server reads this file once, at startup: adding or renaming a
          // token here leaves an already-running server compiling CSS from the
          // previous config, every class naming the token resolves to nothing,
          // and the page renders the app's default dark ink on a dark ground —
          // invisible text that looks exactly like a design mistake. It was
          // reported as one twice. Arbitrary values are generated from the
          // class string itself and never consult this theme, so the page is
          // immune: colours change in the stylesheet and reload on save.
          //
          // The tokens ABOVE (`ink`, `body`, `label`, `border`, `card`,
          // `blue`, `azure`, ...) are a different, older set, still read by
          // `pages/ErrorScreen.tsx`. Leave them alone.
        },
      },
    },
  },
  plugins: [],
};
