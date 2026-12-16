---
name: rallies-brand-system
description: Visual identity, court-and-arcade UI components, inline SVG patterns, Framer Motion physics, and dotLottie mascot conventions for Rallies. Always consult when building or modifying frontend pages, components, styles, or animations.
---

# Rallies Brand, Visual & Motion System

When creating or updating any UI in `frontend/`, reject generic AI SaaS aesthetics (pitch-black `#000` backgrounds, uniform `1px` gray boxes, flat buttons, generic `@` placeholders, or unmotivated fade-ins). Instead, apply Rallies' tactile **Court & Arcade** identity while preserving existing `AppShell` navigation guardrails (5-tab mobile bottom nav, untouched signed-out header) and `next-intl` localization (`en` and `pt-BR`).

---

## 1. Color System & Surface Hierarchy

Never use pure `#000000` for page backgrounds. Layer surfaces using table tennis court and equipment tones:

- **Arena Midnight (Page Canvas):** `#070D19` (deep midnight navy replacing pitch black)
- **ITTF Table Navy (Primary Card Surface):** `#0F1E36` with subtle `#1E3354` borders (`1px`) and top accent strips
- **Elevated Surface / Hover:** `#152847`
- **Court Blue (Primary Brand & Side A):** `#1D4ED8` / `#2563EB` with `#1E3A8A` 3D bottom lip; Scoreboard Side A gradient `#0B3B60` -> `#072540`
- **Pimpled Rubber Crimson (Side B, Official Tags, End Match):** `#E63946` / `#DC2626` with `#991B1B` bottom lip; Scoreboard Side B gradient `#6B1420` -> `#3D0A11`
- **3-Star Ball Amber (Coins, Boosted Events, Category Badges):** `#FF9F1C` / `#F59E0B` (`bg-amber-500/15 text-amber-300 border-amber-400/40`)
- **Court Emerald (Serve Indicator, Free / Spectator Tags, Open Slots):** `#10B981` (`bg-emerald-500/15 text-emerald-300 border-emerald-400/40`)

---

## 2. Typography & Athletic Hierarchy

- **Heading Font:** `Outfit` (weights `600`, `700`) via `next/font/google` (`--font-heading` / `.font-heading`) for page headlines, welcome greetings, and section titles.
- **Display & Scoreboard Font:** `Barlow Condensed` (weights `700`, `800`) via `next/font/google` (`--font-display` / `.font-display`) strictly for compact numeric/athletic tokens: scoreboard numerals, calendar date stamps, player ratings, league ranks, and wallet coin counters.
- **Body & UI Font:** `Plus Jakarta Sans` or `Inter` (`--font-sans`) for readable descriptions, forms, and metadata.
- **Tabular Numerals:** Always apply `tabular-nums` to scoreboard points, set counters, wallet coin balances, and countdowns to prevent layout jitter.

---

## 3. Tactile "Arcade" Buttons & Micro-Controls

Primary CTAs and interactive match controls must feel physical:

- **Tactile 3D Button Utility (`.btn-tactile`):**
  - Apply `border-b-4` in a darker shade of the button color (e.g., `bg-blue-600 border-blue-800 hover:bg-blue-500`) combined with `active:border-b-0 active:translate-y-[3px] transition-all duration-100`.
- **Top Navbar Coin Pill:**
  - Style the wallet coin counter (`195 Moedas`) with a golden rim (`border-amber-400/50 bg-amber-500/10 text-amber-300`) and a crisp coin icon.

---

## 4. Card Metaphors (Distinct Per Domain)

Do not render identical generic cards across modules. Give each domain entity its own physical metaphor:

1. **Event Cards -> Tournament Pass / Match Ticket:**
   - Pin a high-contrast rotated or corner **Calendar Date Stamp** (`12-13 DEZ` in `Barlow Condensed`) over the top-right of the banner image.
   - Add semicircular **ticket cutout notches** on the left/right edges between the banner/details and a dashed perforation divider above the CTA footer.
   - Color-code tag pills semantically: **Amber** (`Com Premiação`, `Impulsionado`), **Crimson** (`Torneio Oficial`), **Emerald** (`Gratuito`, `Venha Assistir`), **Blue** (`Inscrição Paga`, `Individual`).
2. **Club Cards -> Team Pennant & Court Banner:**
   - When `coverUrl` is missing, render an inline SVG **diagonal court-line & net-mesh jersey pattern** (tinted deterministically from the club slug) instead of an empty dark box.
   - Overlap a **shield/pennant crest** (`SO`, `IL`, `MI` or `logoUrl`) across the banner seam with a crisp white ring.
   - Include a compact visual member capacity bar (`2/35 membros`) with a miniature paddle marker.
3. **Player Directory Cards -> Collectible Athlete Trading Card:**
   - Never show generic `@` boxes when `avatarUrl` is null. Render `<PlayerFallbackAvatar />` (deterministic inline SVG paddle/mascot silhouette tinted by playing style: Crimson = Offensive, Blue = All-Round, Emerald = Defensive).
   - Display a gold-trimmed **Category / Level Corner Badge** (`Absoluto`) at the top-right.
   - Pair grip style, dominant hand, and playing style pills with crisp `14px–16px` equipment icons.

---

## 5. Motion, Inline SVG & Mascot Architecture

- **Framer Motion (`motion` / `framer-motion`):**
  - Wrap the app in `<LazyMotion features={domAnimation}>` and `<MotionConfig reducedMotion="user">` so mobile PWA bundles stay lean (~15 KB) and accessibility preferences are honored.
  - Use spring physics (`stiffness: 500, damping: 28`) for scoreboard `+1` point flips (`<AnimatePresence mode="popLayout">`), `layoutId="active-serve"` so the `Saque` pill glides across the net when serve switches, `whileTap={{ y: 3 }}` on tactile buttons, staggered `scaleY` podium risers in Leagues, and `useSpring` count-ups on the wallet coin badge.
- **Inline SVGs (`frontend/src/components/shared/sport-svgs.tsx`):**
  - Use inline SVGs for court grid backgrounds, scoreboard net-mesh dividers, 3-star serve pips, shield crests, and fallback player avatars (0 network requests, theme-reactive).
- **dotLottie Mascot (`<MascotLottie />`):**
  - Centralize mascot animations in `frontend/src/components/shared/mascot-lottie.tsx` using `@lottiefiles/dotlottie-react` with pose variants (`heroIdle`, `emptyTable`, `victory`, `coinCelebrate`, `offline`).
  - Provide a clean static SVG/PNG fallback when `.lottie` assets are loading or `prefers-reduced-motion` is enabled so swapping in final artwork requires zero page refactors.
