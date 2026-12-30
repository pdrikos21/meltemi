/** The Aegean from the window seat. */
export function HeroArt() {
  return (
    <svg viewBox="0 0 1600 640" preserveAspectRatio="xMaxYMid slice" className="size-full">
      <defs>
        <linearGradient id="hero-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0a4fb8" />
          <stop offset="0.6" stopColor="#4b9bee" />
          <stop offset="1" stopColor="#bfe0fb" />
        </linearGradient>
        <linearGradient id="hero-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2f86d6" />
          <stop offset="1" stopColor="#053a86" />
        </linearGradient>
        <linearGradient id="hero-wing" x1="0" y1="0" x2="0.5" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#a9bdd6" />
        </linearGradient>
        <linearGradient id="hero-bay" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5fd6d8" />
          <stop offset="1" stopColor="#1f86cf" />
        </linearGradient>
      </defs>
      <rect width="1600" height="640" fill="url(#hero-sky)" />
      <g fill="#fff">
        <path
          opacity="0.9"
          d="M1130 226c6-30 42-44 66-28 12-34 62-42 84-12 26-22 68-8 72 22 32-6 58 6 62 30 30-2 50 8 56 24h-396c4-20 28-36 56-36z"
        />
        <path opacity="0.55" d="M690 176c8-20 34-26 50-12 14-20 48-18 58 4 24-6 44 4 48 20H640c4-10 24-16 50-12z" />
        <path opacity="0.45" d="M300 262c8-16 30-20 44-8 14-14 42-10 50 8 20-4 34 2 38 14H254c6-10 22-16 46-14z" />
      </g>
      <rect y="330" width="1600" height="310" fill="url(#hero-sea)" />
      <path
        fill="#7fa9d6"
        d="M420 332c60-20 120-34 190-30 60-16 130-10 190 8 70-22 150-20 220 4 60-10 130-4 190 18z"
      />
      <path fill="#4d7fae" d="M560 352c60-26 130-32 200-18 60-10 120 0 170 18z" />
      <path fill="#3b7f79" d="M690 420c36-22 84-28 130-14 34-6 70 0 96 14z" />
      <path fill="url(#hero-bay)" d="M0 640V470c120-46 260-60 380-30 90 24 150 74 260 90 60 10 60 60 0 110z" />
      <path
        fill="#f4e3c1"
        d="M0 640V440c90-30 190-34 280-10 70 20 116 62 190 78 60 14 76 46 40 70-60 10-130 30-190 62z"
      />
      <path
        fill="#2f7d54"
        d="M0 640V360c70-34 150-44 220-22 60 20 90 66 160 84 60 16 100 44 88 72-70 10-130 40-190 76-30 26-50 48-66 70z"
      />
      <path fill="#24694a" d="M0 640V420c60-20 130-14 180 20 40 28 100 40 140 66-60 24-110 70-140 134z" />
      <g fill="#fff">
        <path d="M66 402h34v26H66zM106 392h26v36h-26zM138 408h30v24h-30zM40 418h22v20H40zM176 418h24v18h-24z" />
      </g>
      <g fill="#1d5fe0">
        <path d="M106 392a13 13 0 0 1 26 0zM66 402a10 10 0 0 1 20 0z" />
      </g>
      <g stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.35">
        <path d="M620 470h70M760 520h110M660 590h80M900 460h60M860 600h100" />
      </g>
      <g>
        <path fill="url(#hero-wing)" d="M900 262c36-4 62 2 96 14l604 164v200h-250C1210 520 1060 380 900 262z" />
        <path fill="#8fa6c4" d="M1350 640C1210 520 1060 380 900 262l22 2c170 112 330 236 508 376z" />
        <path stroke="#8fa6c4" strokeWidth="3" fill="none" d="M1010 282l590 196M1120 356l480 176M1230 452l250 188" />
        <path fill="#dfe8f3" d="M930 392c60-16 120-6 190 26l80 62c-90 10-210-20-270-60-14-10-14-24 0-28z" />
        <path fill="#0b3fc4" d="M842 96c24-2 44 4 56 22 24 44 50 104 100 158-34-8-66-14-98-14C884 206 866 150 842 96z" />
        <g fill="#fff">
          <path d="M886 186c14-8 28-4 44-14-6 14-24 20-40 20z" />
          <path d="M893 202c14-8 30-4 46-14-6 14-26 20-42 20z" />
          <path d="M901 218c14-8 30-4 46-14-6 14-26 20-42 20z" />
        </g>
      </g>
    </svg>
  );
}
