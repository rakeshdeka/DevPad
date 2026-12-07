const paths = {
  book: "M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zm0 0v14",
  external: "M13 5h6v6m0-6-8 8m5 0v6H5V8h6",
  code: "m8 6-6 6 6 6m8-12 6 6-6 6m-3-15-2 18",
  plus: "M12 5v14M5 12h14",
  open: "M3 7V5h7l2 2h9v4M3 7v13h16l3-9H7l-4 9",
  chevron: "m7 10 5 5 5-5",
  right: "m10 7 5 5-5 5",
  play: "m8 5 12 7-12 7z",
  download: "M12 3v12m-4-4 4 4 4-4M5 16v5h14v-5",
  terminal: "m4 7 5 5-5 5m8 0h8",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7m4-7v7",
  check: "m5 12 4 4L19 6",
  close: "m6 6 12 12M18 6 6 18",
  file: "M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6m-6 4h6",
  menu: "M4 6h16M4 12h16M4 18h16",
};

export function Icon({ name, size = 16 }: { name: keyof typeof paths; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

export function FileIcon({ name }: { name: string }) {
  if (/\.[cm]?js$/i.test(name)) return <span aria-hidden="true" className="file-type js">JS</span>;
  if (/\.py$/i.test(name)) return <span aria-hidden="true" className="file-type py">PY</span>;
  if (/\.md$/i.test(name)) return <span aria-hidden="true" className="file-type md">MD</span>;
  if (/\.tsx?$/i.test(name)) return <span aria-hidden="true" className="file-type py">TS</span>;
  return <span className="file-type"><Icon name="file" size={15} /></span>;
}
