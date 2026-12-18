import type { Pose } from './skillcheck';

type P = [number, number];
interface Joints { c: P; n: P; h: P; ls: P; rs: P; le: P; lh: P; re: P; rh: P; lk: P; lf: P; rk: P; rf: P; extra?: string }

// A simple faceless figure so the posture, not an expression, carries the message.
const J: Record<Pose, Joints> = {
  crossed: { c: [96, 50], n: [100, 78], h: [100, 160], ls: [74, 88], rs: [126, 88], le: [60, 126], lh: [124, 116], re: [140, 126], rh: [76, 116], lk: [90, 210], lf: [86, 258], rk: [110, 210], rf: [114, 258] },
  lean: { c: [124, 48], n: [112, 78], h: [94, 160], ls: [98, 90], rs: [128, 90], le: [98, 128], lh: [114, 148], re: [132, 128], rh: [120, 148], lk: [84, 210], lf: [76, 258], rk: [104, 210], rf: [112, 258] },
  hips: { c: [100, 46], n: [100, 74], h: [100, 160], ls: [74, 86], rs: [126, 86], le: [50, 122], lh: [80, 152], re: [150, 122], rh: [120, 152], lk: [86, 210], lf: [80, 258], rk: [120, 206], rf: [148, 240], extra: 'M154 226 q10 -4 14 5 M158 212 q12 -4 18 8' },
  slump: { c: [82, 58], n: [94, 82], h: [102, 162], ls: [76, 94], rs: [114, 94], le: [68, 130], lh: [66, 164], re: [124, 130], rh: [122, 164], lk: [94, 212], lf: [92, 258], rk: [110, 212], rf: [112, 258] },
  pockets: { c: [108, 46], n: [100, 74], h: [100, 160], ls: [76, 86], rs: [124, 86], le: [84, 128], lh: [90, 154], re: [118, 128], rh: [110, 154], lk: [88, 210], lf: [84, 258], rk: [112, 210], rf: [122, 258] },
  open: { c: [100, 46], n: [100, 74], h: [100, 160], ls: [74, 86], rs: [126, 86], le: [54, 118], lh: [36, 146], re: [146, 118], rh: [164, 146], lk: [88, 210], lf: [82, 258], rk: [112, 210], rf: [118, 258], extra: 'M28 144 a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0 M154 144 a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0' },
};

const seg = (a: P, b: P, c?: P) => (c ? `M${a[0]} ${a[1]} L${b[0]} ${b[1]} L${c[0]} ${c[1]}` : `M${a[0]} ${a[1]} L${b[0]} ${b[1]}`);

export function Figure({ pose, gaze, label }: { pose: Pose; gaze: 'left' | 'right' | 'down' | 'front'; label: string }) {
  const j = J[pose];
  const nose: Record<string, string> = {
    left: `M${j.c[0] - 22} ${j.c[1]} l-9 4 l9 4 z`, right: `M${j.c[0] + 22} ${j.c[1]} l9 4 l-9 4 z`,
    down: `M${j.c[0] - 12} ${j.c[1] + 16} l-9 2 l5 9 z`, front: '',
  };
  return (
    <svg viewBox="0 0 200 270" role="img" aria-label={label} className="figure">
      <g fill="none" stroke="currentColor" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round">
        <path d={seg(j.n, j.h)} />
        <path d={seg(j.ls, j.rs)} />
        <path d={seg(j.ls, j.le, j.lh)} />
        <path d={seg(j.rs, j.re, j.rh)} />
        <path d={seg(j.h, j.lk, j.lf)} />
        <path d={seg(j.h, j.rk, j.rf)} />
        {j.extra && <path d={j.extra} strokeWidth="3" />}
      </g>
      <circle cx={j.c[0]} cy={j.c[1]} r="20" fill="none" stroke="currentColor" strokeWidth="7" />
      {nose[gaze] && <path d={nose[gaze]} fill="currentColor" />}
    </svg>
  );
}
