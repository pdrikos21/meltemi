import type { ReactNode } from "react";

/** One famous building for each destination, drawn for Meltemi. The ground is at 214. */
const LANDMARKS: Record<string, ReactNode> = {
  // The Parthenon on its rock
  ATH: (
    <>
      <path fill="#b9a37e" d="M180 230c16-34 40-52 70-58h150c36 8 60 30 80 58z" />
      <path fill="#8f9a5e" d="M150 236c30-24 70-26 110-14 60-10 130-10 220 10v20H150z" />
      <path fill="#f6ead2" d="M262 112l66-30 66 30v10H262zM258 164h140v10H258z" />
      <path
        fill="#efdfc0"
        d="M266 122h12v42h-12zM287 122h12v42h-12zM308 122h12v42h-12zM329 122h12v42h-12zM350 122h12v42h-12zM371 122h12v42h-12z"
      />
    </>
  ),
  // The White Tower on the seafront
  SKG: (
    <>
      <path fill="#e8d3b4" d="M20 196h34v24H20zM58 188h30v32H58zM92 194h36v26H92zM132 186h28v34h-28zM164 194h40v26h-40z" />
      <path fill="#f7ecd9" d="M276 96h92v124h-92z" />
      <path fill="#dcc7a4" d="M338 96h30v124h-30z" />
      <path
        fill="#f7ecd9"
        d="M268 98V78h12v8h12v-8h12v8h12v-8h12v8h12v-8h12v8h12v-8h12v8h12v12zM298 80V52h8v6h8v-6h16v6h8v-6h8v28z"
      />
      <path fill="#7b6a50" d="M300 112h8v14h-8zM326 134h8v14h-8zM300 158h8v14h-8zM326 180h8v14h-8zM314 198h18v22h-18z" />
      <path stroke="#7b6a50" strokeWidth="2" d="M322 52V22" />
      <path fill="#1d5fe0" d="M323 23h24v14h-24z" />
      <path fill="#fff" d="M323 27h24v3h-24zM323 33h24v2h-24z" />
      <path
        fill="#2f7d54"
        d="M214 222c-16-26 6-48 26-38 12-16 38-6 36 12 14 8 10 24 0 26zM368 222c-10-20 6-38 24-32 12-18 42-10 42 10 22 0 26 18 14 22z"
      />
    </>
  ),
  // Blue domes above the caldera
  JTR: (
    <>
      <path fill="#8a6f62" d="M210 230c20-60 80-96 150-104 50-4 90 6 120 24v90H210z" />
      <path fill="#fff" d="M262 164h66v62h-66zM340 132h84v94h-84zM222 190h44v36h-44zM424 160h56v66h-56z" />
      <path fill="#dbe8f7" d="M308 164h20v62h-20zM404 132h20v94h-20z" />
      <path fill="#1d5fe0" d="M262 164a33 33 0 0 1 66 0zM340 132a42 42 0 0 1 84 0zM424 160a28 28 0 0 1 56 0z" />
      <path stroke="#fff" strokeWidth="4" d="M295 132v-18M288 120h14M382 92V70M373 78h18" />
      <path fill="#2c62a8" d="M286 226v-22a9 9 0 0 1 18 0v22zM372 226v-30a10 10 0 0 1 20 0v30zM236 226v-14h12v14z" />
      <path fill="#e2468f" d="M404 240c-6-18 14-26 24-16 8-14 30-8 28 8 14-4 24 4 24 12v8h-76z" />
    </>
  ),
  // The lighthouse and the houses of the harbour
  CHQ: (
    <>
      <path fill="#dfe9f6" d="M90 170l60-54 40 30 54-46 70 56 50-34 116 60v30H90z" />
      <path fill="#7d95b5" d="M60 196l80-40 60 24 70-30 90 34 60-22 60 34v20H60z" />
      <path fill="#f0b27a" d="M20 178h34v40H20z" />
      <path fill="#f7d9a8" d="M54 168h30v50H54z" />
      <path fill="#e58e6b" d="M84 180h34v38H84z" />
      <path fill="#fbe8c8" d="M118 172h30v46h-30z" />
      <path fill="#d97b5f" d="M148 182h32v36h-32z" />
      <path fill="#c9b594" d="M290 206h150v18H290z" />
      <path fill="#f3e4c6" d="M348 206l8-104h32l8 104z" />
      <path fill="#d9c39c" d="M376 102h12l8 104h-14z" />
      <path fill="#c9b594" d="M346 98h52v8h-52zM350 140h44v6h-44z" />
      <path fill="#0f3f8c" d="M360 72h24v26h-24z" />
      <path fill="#ffe08a" d="M364 78h16v14h-16z" />
      <path fill="#0f3f8c" d="M356 72a16 14 0 0 1 32 0z" />
    </>
  ),
  // The gate of the medieval town
  RHO: (
    <>
      <path fill="#d8bd8f" d="M150 146v-14h14v8h14v-8h14v8h14v-8h14v8h14v-8h14v14h202v-14h14v8h14v92H150z" />
      <path
        fill="#ecd7ae"
        d="M236 226V84h10v10h12V84h12v10h12V84h10v142zM340 226V84h10v10h12V84h12v10h12V84h10v142z"
      />
      <path fill="#cfb27f" d="M280 94h12v132h-12zM384 94h12v132h-12z" />
      <path fill="#5d4a30" d="M302 226v-40a14 14 0 0 1 28 0v40zM260 116h6v18h-6zM364 116h6v18h-6z" />
      <path stroke="#7b6a50" strokeWidth="2" d="M264 84V58M368 84V58" />
      <path fill="#d2322d" d="M265 59h20v12h-20zM369 59h20v12h-20z" />
      <path fill="#2f7d54" d="M140 232c-6-18 10-30 24-22 10-12 30-4 28 12 10 0 14 8 10 14zM420 232c0-16 18-24 28-12 14-8 28 2 26 14z" />
    </>
  ),
  // The Venetian fortress at the old harbour
  HER: (
    <>
      <path fill="#8fb0cf" d="M40 206l90-60 70 34 80-48 90 44 110-30v60z" />
      <path
        fill="#e6cda0"
        d="M210 144v-14h16v8h16v-8h16v8h16v-8h16v8h16v-8h16v8h16v-8h16v8h16v-8h16v8h16v-8h16v14l10 74H200z"
      />
      <path fill="#cfb07c" d="M376 144h26l10 74h-26z" />
      <path fill="#5d4a30" d="M292 218v-26a14 14 0 0 1 28 0v26zM236 162h10v10h-10zM262 162h10v10h-10zM340 162h10v10h-10z" />
      <path fill="#a8906a" d="M180 214h250v12H180z" />
      <path fill="#fff" d="M70 214h64l-12 14H84zM100 168l26 42h-26z" />
      <path fill="#1d5fe0" d="M97 178v32H78z" />
    </>
  ),
  // The clock tower beside the river
  LHR: (
    <>
      <path
        fill="#9db7d6"
        d="M20 186h30v36H20zM54 170h24v52H54zM82 192h40v30H82zM126 162h22v60h-22zM152 184h50v38h-50zM410 176h28v46h-28zM442 190h38v32h-38z"
      />
      <path fill="#e3c993" d="M214 176h112v46H214z" />
      <path fill="#c7a767" d="M222 184h8v30h-8zM240 184h8v30h-8zM258 184h8v30h-8zM276 184h8v30h-8zM294 184h8v30h-8z" />
      <path fill="#efdbae" d="M326 84h46v138h-46z" />
      <path fill="#d3b679" d="M358 84h14v138h-14zM322 78h54v8h-54zM322 128h54v6h-54z" />
      <path fill="#33507d" d="M328 78l12-26h18l12 26zM344 52l5-22 5 22z" />
      <circle cx="349" cy="107" r="16" fill="#fff" />
      <path stroke="#33507d" strokeWidth="3" strokeLinecap="round" d="M349 107V96M349 107l8 5" />
    </>
  ),
};

type Props = {
  airport: string;
  /** a banner has a long empty sea on the left, where the text stands */
  wide?: boolean;
};

/** A postcard of the destination: sky, sea and its landmark on the right, so a title fits on the left. */
export function DestinationArt({ airport, wide = false }: Props) {
  const id = `art-${airport}`;
  return (
    <svg
      viewBox={wide ? "-520 14 1000 240" : "0 0 480 270"}
      preserveAspectRatio="xMaxYMid slice"
      className="size-full"
    >
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2f7fe0" />
          <stop offset="1" stopColor="#d7ecfd" />
        </linearGradient>
        <linearGradient id={`${id}-sea`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2f86d6" />
          <stop offset="1" stopColor="#0a4596" />
        </linearGradient>
      </defs>
      <rect x="-600" width="1080" height="270" fill={`url(#${id}-sky)`} />
      <path fill="#fff" opacity="0.75" d="M52 78c4-12 20-16 30-6 8-14 32-12 38 4 16-4 28 4 30 14H30c2-8 10-14 22-12z" />
      <path fill="#7fa9d6" d="M-600 220c80-30 150-34 220-14 60-26 130-26 190 0 60-14 120-10 170 14z" />
      {LANDMARKS[airport] ?? <path fill="#6f9cc9" d="M0 220c80-60 150-70 230-30 90-50 170-40 250 0v40H0z" />}
      <path fill={`url(#${id}-sea)`} d="M-600 218H0c60-6 110 4 160 0s110-6 160 0 110 4 160-2v54H-600z" />
      <path
        stroke="#fff"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.4"
        d="M-420 238h50M-250 246h70M-90 234h40M250 240h40M330 252h54M400 236h30"
      />
    </svg>
  );
}
