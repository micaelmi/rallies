export function RacketBounceAnimation() {
  return (
    <div
      className="relative mx-auto flex h-72 w-72 items-center justify-center sm:h-80 sm:w-80"
      data-testid="racket-bounce-animation"
      aria-hidden="true"
    >
      <div className="pointer-events-none absolute inset-6 rounded-full bg-primary/15 blur-2xl" />

      <svg
        viewBox="0 0 260 260"
        className="relative h-full w-full overflow-visible drop-shadow-xl"
      >
        <defs>
          <radialGradient id="rubberGrad" cx="40%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#ef4444" />
            <stop offset="100%" stopColor="#991b1b" />
          </radialGradient>
          <linearGradient id="woodGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#eab308" />
            <stop offset="100%" stopColor="#a16207" />
          </linearGradient>
          <radialGradient id="ballGrad" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="70%" stopColor="#f8fafc" />
            <stop offset="100%" stopColor="#cbd5e1" />
          </radialGradient>
        </defs>

        {/* Impact ripple ring when ball hits the rubber surface */}
        <circle
          cx="124"
          cy="148"
          r="20"
          fill="none"
          stroke="#3b82f6"
          strokeWidth="2.5"
          className="animate-rallies-ripple"
        />

        {/* Animated 2D Table Tennis Racket */}
        <g className="animate-rallies-racket">
          {/* Handle */}
          <rect
            x="166"
            y="168"
            width="24"
            height="68"
            rx="10"
            transform="rotate(-32 178 202)"
            fill="url(#woodGrad)"
            stroke="#713f12"
            strokeWidth="2"
          />
          <rect
            x="171"
            y="182"
            width="14"
            height="42"
            rx="6"
            transform="rotate(-32 178 202)"
            fill="#1e293b"
            opacity="0.55"
          />

          {/* Blade rim */}
          <ellipse
            cx="126"
            cy="148"
            rx="68"
            ry="56"
            transform="rotate(-14 126 148)"
            fill="#fde68a"
            stroke="#92400e"
            strokeWidth="2.5"
          />

          {/* Red rubber surface */}
          <ellipse
            cx="124"
            cy="146"
            rx="62"
            ry="50"
            transform="rotate(-14 124 146)"
            fill="url(#rubberGrad)"
          />

          {/* Highlight sheen */}
          <ellipse
            cx="104"
            cy="132"
            rx="28"
            ry="14"
            transform="rotate(-20 104 132)"
            fill="#ffffff"
            opacity="0.16"
          />
        </g>

        {/* Animated 2D Ping-Pong Ball bouncing vertically off paddle */}
        <g className="animate-rallies-ball">
          <circle
            cx="124"
            cy="128"
            r="16"
            fill="url(#ballGrad)"
            stroke="#94a3b8"
            strokeWidth="1.5"
          />
          <circle cx="118" cy="122" r="4.5" fill="#ffffff" opacity="0.9" />
        </g>
      </svg>
    </div>
  );
}
