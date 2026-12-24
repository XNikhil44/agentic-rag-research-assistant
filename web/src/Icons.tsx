const paths = {
  expand: "M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6",
  history: "M3 11a9 9 0 1 1 2.3 7M3 5v6h6m3-4v5l3.5 2",
  upRight: "M5 19 19 5M5 5h14v14",
  right: "M4 12h16m-7-7 7 7-7 7",
  down: "m6 9 6 6 6-6",
  plus: "M5 12h14M12 5v14",
  cross: "M6 6l12 12M6 18 18 6",
  layers: "m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5",
  globe: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2c-6 6-6 14 0 20 6-6 6-14 0-20Z",
  pause: "M8 5v14m8-14v14",
  play: "M6 4v16l14-8Z",
  stop: "M5 5h14v14H5z",
  route: "M12 8v4m-7 4v-4h14v4M9 2h6v6H9zM2 16h6v6H2zm14 0h6v6h-6z",
  dna: "M4 3c0 12 16 6 16 18M20 3c0 12-16 6-16 18M5 6h10M9 18h10M7 9h3m4 6h3",
  compare: "M3 8h17l-5-5M21 16H4l5 5",
  paper: "M5 2h10l4 4v16H5zM14 2v5h5M9 12h6m-6 4h5",
  book: "M12 6C9 4 6 3 2 4v15c4-1 7 0 10 2 3-2 6-3 10-2V4c-4-1-7 0-10 2Zm0 0v15",
  check: "m4 12 5 5L20 6",
  download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  edit: "m4 16 13-13 4 4L8 20l-5 1zM14 6l4 4",
  rank: "M3 6h18M3 12h12M3 18h6",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6",
  github: "M9 22v-4c-4 1-4-2-6-2m12 6v-4c0-1-.2-1.6-.8-2 3.6-.4 6.8-1.8 6.8-7a6 6 0 0 0-1.6-4A5 5 0 0 0 19 1.7s-1.4-.2-4 1.4a13 13 0 0 0-6 0C6.4 1.5 5 1.7 5 1.7A5 5 0 0 0 4.6 5 6 6 0 0 0 3 9c0 5.2 3.2 6.6 6.8 7-.6.4-.8 1-.8 2",
};

export type Glyph = keyof typeof paths;
export function Icon({ name, size = 18 }: { name: Glyph; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth={name === "pause" ? 3 : 1.7}
    strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

export function Mark() {
  return <svg aria-hidden="true" width="38" height="38" viewBox="0 0 44 44" fill="none">
    {[0, 45, 90, 135].map(angle =>
      <ellipse key={angle} cx="22" cy="22" rx="8.4" ry="20" transform={`rotate(${angle} 22 22)`}
        stroke="currentColor" strokeWidth="2.2" />)}
    <circle cx="22" cy="22" r="3.2" fill="currentColor" />
  </svg>;
}
