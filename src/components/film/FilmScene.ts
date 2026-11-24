// Cena da abertura desenhada em canvas 2D. Não usa vídeo nem frames:
// tudo é calculado a partir do progresso da rolagem (p, de 0 a 1).
//
//  0.00–0.20  A ideia      cursor piscando e a primeira linha sendo digitada
//  0.20–0.40  O código     a linha entra num editor e o componente é escrito
//  0.40–0.60  A estrutura  o editor recua e o wireframe de um painel é traçado
//  0.60–0.80  A interface  o wireframe ganha cor e as telas dos trabalhos chegam
//  0.80–1.00  Assinatura   a cena escurece para dar lugar à apresentação

const MONO = 'ui-monospace, "Cascadia Code", Consolas, "SF Mono", monospace';

const C = {
  mint: "#6ee7b7",
  teal: "#5eead4",
  sky: "#38bdf8",
  green: "#9bceac",
  text: "#dce7e2",
  muted: "#71858c",
};

const CODE = [
  'const ideia = "interface";',
  "",
  "export function Produto({ dados }: Props) {",
  "  const { permissoes } = useAuth();",
  '  const { data } = useSWR("/api/indicadores");',
  "",
  "  return (",
  '    <Painel titulo="Monitoramento">',
  "      <Indicadores dados={data} />",
  "      <Grafico serie={data?.historico} />",
  "    </Painel>",
  "  );",
  "}",
];

type Segment = { text: string; color: string };

const TOKEN =
  /("[^"]*")|\b(const|export|function|return)\b|(<\/?[A-Z]\w*|\/?>)|(\b[A-Z]\w*\b|\buse[A-Z]\w*)|([^"<>\w]+|\w+)/g;

function tokenize(line: string): Segment[] {
  const out: Segment[] = [];
  for (const m of line.matchAll(TOKEN)) {
    const color = m[1]
      ? C.sky
      : m[2]
        ? C.mint
        : m[3]
          ? C.teal
          : m[4]
            ? C.green
            : C.text;
    out.push({ text: m[0], color });
  }
  return out;
}

const CODE_SEGMENTS = CODE.map(tokenize);
// Linhas vazias contam como um caractere para criar uma pequena pausa na digitação.
const REST_CHARS = CODE.slice(1).reduce((n, l) => n + Math.max(1, l.length), 0);

// Wireframe de um painel, em coordenadas relativas à "tela" (0 a 1).
const WIRE: { r: [number, number, number, number]; fill?: boolean }[] = [
  { r: [0, 0, 1, 1] },
  { r: [0, 0, 1, 0.1], fill: true },
  { r: [0, 0.1, 0.18, 0.9], fill: true },
  { r: [0.22, 0.16, 0.23, 0.17], fill: true },
  { r: [0.48, 0.16, 0.23, 0.17], fill: true },
  { r: [0.74, 0.16, 0.23, 0.17], fill: true },
  { r: [0.22, 0.38, 0.49, 0.55], fill: true },
  { r: [0.74, 0.38, 0.23, 0.55], fill: true },
];

const CHART = [
  [0, 0.72],
  [0.12, 0.56],
  [0.25, 0.63],
  [0.38, 0.4],
  [0.5, 0.48],
  [0.63, 0.3],
  [0.76, 0.37],
  [0.88, 0.18],
  [1, 0.24],
];

const SCREEN_ROTATION = [-5, 4, 3, -4, 1.5];
const SCREEN_DESKTOP = [
  [-0.66, -0.46],
  [0.52, -0.52],
  [-0.72, 0.44],
  [0.56, 0.5],
  [0.02, 0.74],
];
const SCREEN_MOBILE = [
  [-0.42, -0.78],
  [0.44, -0.72],
  [-0.46, 0.74],
  [0.46, 0.8],
  [0, 1.3],
];

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const range = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const smooth = (t: number) => t * t * (3 - 2 * t);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function seeded(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Layout {
  mobile: boolean;
  cx: number;
  cy: number;
  rw: number;
  rh: number;
  glowX: number;
  glowY: number;
}

export class FilmScene {
  private ctx: CanvasRenderingContext2D;
  private w = 0;
  private h = 0;
  private dpr = 1;
  private sceneAlpha = 1;
  private screens: HTMLImageElement[] = [];
  private particles: { x: number; y: number; z: number; r: number }[] = [];

  constructor(private canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("Canvas 2D indisponível");
    this.ctx = ctx;
    const rand = seeded(7);
    for (let i = 0; i < 70; i++) {
      this.particles.push({
        x: rand(),
        y: rand(),
        z: 0.2 + rand() * 0.8,
        r: 0.4 + rand() * 1.2,
      });
    }
  }

  setScreens(images: HTMLImageElement[]) {
    this.screens = images;
  }

  resize(width: number, height: number, dpr: number) {
    this.w = width;
    this.h = height;
    this.dpr = dpr;
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
  }

  draw(p: number, t: number) {
    const { ctx, w, h } = this;
    if (!w || !h) return;
    const L = this.layout();
    const final = smooth(range(p, 0.8, 0.94));
    this.sceneAlpha = 1 - 0.68 * final;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalAlpha = 1;
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, "#04080a");
    bg.addColorStop(0.6, "#091317");
    bg.addColorStop(1, "#0c231c");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    this.drawGrid(p);
    this.drawParticles(p, t, L);

    // Brilho central que cresce enquanto a interface toma forma.
    const halo = smooth(range(p, 0.3, 0.7)) * this.sceneAlpha;
    if (halo > 0) {
      const g = ctx.createRadialGradient(L.cx, L.cy, 0, L.cx, L.cy, L.rw);
      g.addColorStop(0, `rgba(94, 234, 212, ${0.1 * halo})`);
      g.addColorStop(1, "rgba(94, 234, 212, 0)");
      ctx.globalAlpha = 1;
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }

    // "Câmera": aproximação suave no início, que se abre ao longo do filme.
    const zoom = lerp(1.06, 1, smooth(range(p, 0, 0.6)));
    ctx.save();
    ctx.translate(L.cx, L.cy);
    ctx.scale(zoom, zoom);
    ctx.translate(-L.cx, -L.cy);
    this.drawEditor(p, t, L);
    this.drawWireframe(p, L);
    this.drawScreens(p, L, final);
    ctx.restore();

    if (final > 0) {
      const r = Math.max(w, h) * 0.45;
      const g = ctx.createRadialGradient(L.glowX, L.glowY, 0, L.glowX, L.glowY, r);
      g.addColorStop(0, `rgba(110, 231, 183, ${0.16 * final})`);
      g.addColorStop(1, "rgba(110, 231, 183, 0)");
      ctx.globalAlpha = 1;
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
  }

  private layout(): Layout {
    const { w, h } = this;
    const mobile = w < 760 || w / h < 0.9;
    if (mobile) {
      const rw = w * 0.86;
      const rh = rw / 1.6;
      return {
        mobile,
        cx: w / 2,
        cy: Math.max(h * 0.34, 72 + rh / 2 + 24),
        rw,
        rh,
        glowX: w * 0.3,
        glowY: h * 0.22,
      };
    }
    const rw = Math.min(w * 0.5, h * 0.6 * 1.6);
    const gutter = Math.max(24, (w - 1200) / 2 + 24);
    return {
      mobile,
      cx: w * 0.66,
      cy: h * 0.52,
      rw,
      rh: rw / 1.6,
      glowX: w - gutter - Math.min(w - gutter * 2, 1152) * 0.21,
      glowY: h * 0.52,
    };
  }

  private alpha(a: number) {
    this.ctx.globalAlpha = clamp(a) * this.sceneAlpha;
  }

  private drawGrid(p: number) {
    const a = 0.06 * smooth(range(p, 0.36, 0.56));
    if (a <= 0) return;
    const { ctx, w, h } = this;
    const step = 56;
    const off = (p * 420) % step;
    this.alpha(a);
    ctx.strokeStyle = C.mint;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = (w / 2) % step; x < w; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = -off; y < h; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();
  }

  private drawParticles(p: number, t: number, L: Layout) {
    const { ctx, w, h } = this;
    const count = L.mobile ? 40 : this.particles.length;
    ctx.fillStyle = C.green;
    for (let i = 0; i < count; i++) {
      const s = this.particles[i];
      const y = (((s.y - p * 0.6 * s.z - t * 0.000006 * s.z) % 1) + 1) % 1;
      const twinkle = 0.6 + 0.4 * Math.sin(t * 0.0012 + i * 1.7);
      ctx.globalAlpha = (0.08 + 0.3 * s.z) * twinkle;
      ctx.beginPath();
      ctx.arc(s.x * w, y * h, s.r * s.z * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawCode(segs: Segment[], x: number, y: number, maxChars: number) {
    const { ctx } = this;
    let left = maxChars;
    let cx = x;
    for (const seg of segs) {
      if (left <= 0) break;
      const s = seg.text.slice(0, left);
      ctx.fillStyle = seg.color;
      ctx.fillText(s, cx, y);
      cx += ctx.measureText(s).width;
      left -= s.length;
    }
    return cx;
  }

  private drawEditor(p: number, t: number, L: Layout) {
    if (p > 0.64) return;
    const { ctx } = this;
    const appear = smooth(range(p, 0.16, 0.26));
    const recede = smooth(range(p, 0.4, 0.56));
    const x0 = L.cx - L.rw / 2;
    const y0 = L.cy - L.rh / 2;
    const fs = clamp(L.rw * 0.024, 8, 15);
    const lh = fs * 1.62;
    const pad = fs * 1.6;
    const bar = fs * 2.2;
    const fadeOut = 1 - 0.88 * recede;

    ctx.save();
    const s = 1 - 0.1 * recede;
    ctx.translate(L.cx, L.cy);
    ctx.scale(s, s);
    ctx.translate(-L.cx, -L.cy);
    ctx.textBaseline = "alphabetic";

    if (appear > 0) {
      this.alpha(appear * fadeOut);
      roundRect(ctx, x0, y0, L.rw, L.rh, 14);
      ctx.fillStyle = "rgba(8, 17, 21, 0.94)";
      ctx.fill();
      ctx.strokeStyle = "rgba(110, 231, 183, 0.3)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x0, y0 + bar);
      ctx.lineTo(x0 + L.rw, y0 + bar);
      ctx.stroke();
      [C.mint, C.teal, C.sky].forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(x0 + pad * 0.7 + i * fs * 1.1, y0 + bar / 2, fs * 0.26, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = C.muted;
      ctx.font = `400 ${fs * 0.85}px ${MONO}`;
      ctx.fillText("Produto.tsx", x0 + pad * 0.7 + fs * 4, y0 + bar / 2 + fs * 0.3);
    }

    // Primeira linha: nasce grande no centro e encaixa na primeira linha do editor.
    const big = L.mobile ? clamp(this.w * 0.05, 14, 22) : clamp(this.w * 0.024, 18, 34);
    const size = lerp(big, fs, appear);
    ctx.font = `500 ${size}px ${MONO}`;
    const fullWidth = ctx.measureText(CODE[0]).width;
    const codeX = x0 + pad;
    const codeY = y0 + bar + pad + fs * 0.4;
    const lx = lerp(L.cx - fullWidth / 2, codeX, appear);
    const ly = lerp(L.cy + size * 0.35, codeY, appear);
    const typed0 = Math.round(range(p, 0.03, 0.14) * CODE[0].length);
    this.alpha(fadeOut);
    let cursor = { x: this.drawCode(CODE_SEGMENTS[0], lx, ly, typed0), y: ly, size };

    // Demais linhas, digitadas durante o capítulo "O código".
    ctx.font = `400 ${fs}px ${MONO}`;
    this.alpha(appear * fadeOut);
    let left = Math.round(range(p, 0.22, 0.38) * REST_CHARS);
    for (let i = 1; i < CODE.length && left > 0; i++) {
      const y = codeY + i * lh;
      if (y > y0 + L.rh - pad * 0.5) break;
      const end = this.drawCode(CODE_SEGMENTS[i], codeX, y, left);
      if (CODE[i].length) cursor = { x: end, y, size: fs };
      left -= Math.max(1, CODE[i].length);
    }

    if (p < 0.4 && Math.floor(t / 530) % 2 === 0) {
      this.alpha(fadeOut);
      ctx.fillStyle = C.mint;
      ctx.fillRect(cursor.x + 2, cursor.y - cursor.size * 0.82, Math.max(2, cursor.size * 0.09), cursor.size * 1.02);
    }
    ctx.restore();
  }

  private drawWireframe(p: number, L: Layout) {
    const drawn = range(p, 0.42, 0.62);
    if (drawn <= 0) return;
    const { ctx } = this;
    const fill = smooth(range(p, 0.58, 0.7));
    const recede = smooth(range(p, 0.7, 0.86));
    const x0 = L.cx - L.rw / 2;
    const y0 = L.cy - L.rh / 2;
    const W = L.rw;
    const H = L.rh;
    const base = 1 - 0.5 * recede;

    ctx.save();
    const s = 1 - 0.14 * recede;
    ctx.translate(L.cx, L.cy);
    ctx.scale(s, s);
    ctx.translate(-L.cx, -L.cy);
    ctx.lineWidth = 1.2;

    WIRE.forEach((el, i) => {
      const lt = smooth(range(drawn, i * 0.055, i * 0.055 + 0.45));
      if (lt <= 0) return;
      const [rx, ry, rw, rh] = el.r;
      const x = x0 + rx * W;
      const y = y0 + ry * H;
      if (el.fill && fill > 0) {
        this.alpha(base);
        ctx.fillStyle = `rgba(110, 231, 183, ${0.07 * fill})`;
        ctx.fillRect(x, y, rw * W, rh * H);
      }
      this.alpha(base * 0.85);
      ctx.strokeStyle = C.mint;
      strokeRectProgress(ctx, x, y, rw * W, rh * H, lt);
    });

    if (fill > 0) {
      this.alpha(base * fill);
      // Cabeçalho e menu lateral.
      ctx.fillStyle = C.mint;
      ctx.beginPath();
      ctx.arc(x0 + 0.04 * W, y0 + 0.05 * H, 0.018 * H + 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(220, 231, 226, 0.35)";
      ctx.fillRect(x0 + 0.78 * W, y0 + 0.04 * H, 0.08 * W, 0.02 * H);
      ctx.fillRect(x0 + 0.88 * W, y0 + 0.04 * H, 0.08 * W, 0.02 * H);
      [0.11, 0.08, 0.1, 0.07, 0.09].forEach((lw, k) => {
        ctx.fillStyle = k === 1 ? C.mint : "rgba(220, 231, 226, 0.3)";
        ctx.fillRect(x0 + 0.03 * W, y0 + (0.18 + k * 0.075) * H, lw * W, 0.018 * H);
      });
      // Indicadores.
      [C.mint, C.teal, C.sky].forEach((c, k) => {
        const kx = x0 + (0.235 + k * 0.26) * W;
        ctx.fillStyle = "rgba(220, 231, 226, 0.3)";
        ctx.fillRect(kx, y0 + 0.195 * H, 0.08 * W, 0.016 * H);
        ctx.fillStyle = c;
        ctx.fillRect(kx, y0 + 0.24 * H, 0.13 * W * fill, 0.045 * H);
      });
      // Lista lateral.
      for (let k = 0; k < 6; k++) {
        const ly = y0 + (0.45 + k * 0.075) * H;
        ctx.fillStyle = k % 2 ? C.teal : C.mint;
        ctx.fillRect(x0 + 0.76 * W, ly, 0.012 * W, 0.012 * W);
        ctx.fillStyle = "rgba(220, 231, 226, 0.28)";
        ctx.fillRect(x0 + 0.785 * W, ly + 0.002 * W, (0.09 + ((k * 37) % 5) * 0.012) * W, 0.012 * H + 1);
      }
      // Gráfico traçado progressivamente.
      const chartT = range(p, 0.6, 0.74);
      const cx0 = x0 + 0.245 * W;
      const cy0 = y0 + 0.43 * H;
      const cw = 0.44 * W;
      const ch = 0.44 * H;
      const pts = CHART.map(([px, py]) => [cx0 + px * cw, cy0 + py * ch]);
      const segs = chartT * (pts.length - 1);
      const whole = Math.floor(segs);
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let k = 1; k <= whole; k++) ctx.lineTo(pts[k][0], pts[k][1]);
      if (whole < pts.length - 1) {
        const f = segs - whole;
        const [ax, ay] = pts[whole];
        const [bx, by] = pts[whole + 1];
        ctx.lineTo(lerp(ax, bx, f), lerp(ay, by, f));
      }
      ctx.strokeStyle = C.sky;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.lineTo(Math.min(cx0 + cw, cx0 + chartT * cw), cy0 + ch);
      ctx.lineTo(cx0, cy0 + ch);
      ctx.closePath();
      ctx.fillStyle = "rgba(56, 189, 248, 0.12)";
      ctx.fill();
    }
    ctx.restore();
  }

  private drawScreens(p: number, L: Layout, final: number) {
    const arrive = range(p, 0.66, 0.88);
    if (arrive <= 0) return;
    const { ctx } = this;
    const positions = L.mobile ? SCREEN_MOBILE : SCREEN_DESKTOP;
    this.screens.forEach((img, i) => {
      if (!img.complete || !img.naturalWidth || i >= positions.length) return;
      const lt = easeOut(range(arrive, i * 0.1, i * 0.1 + 0.55));
      if (lt <= 0) return;
      const spread = 1.7 - 0.7 * lt + 0.3 * final;
      const x = L.cx + positions[i][0] * L.rw * spread;
      const y = L.cy + positions[i][1] * L.rh * spread;
      const sw = L.rw * (L.mobile ? 0.5 : 0.42) * (0.8 + 0.2 * lt);
      const sh = sw / 1.6;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((SCREEN_ROTATION[i] * (1 - 0.6 * lt) * Math.PI) / 180);
      this.alpha(lt * (1 - 0.3 * final));
      if (!L.mobile) {
        ctx.shadowColor = "rgba(94, 234, 212, 0.28)";
        ctx.shadowBlur = 40;
      }
      roundRect(ctx, -sw / 2, -sh / 2, sw, sh, 10);
      ctx.fillStyle = "#0b1419";
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.save();
      ctx.clip();
      const scale = Math.max(sw / img.naturalWidth, sh / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      ctx.drawImage(img, -sw / 2 + (sw - dw) / 2, -sh / 2, dw, img.naturalHeight * scale);
      ctx.restore();
      ctx.strokeStyle = "rgba(110, 231, 183, 0.45)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    });
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** Contorno de um retângulo desenhado até a fração t do seu perímetro. */
function strokeRectProgress(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, t: number) {
  let len = t * 2 * (w + h);
  const sides: [number, number, number, number][] = [
    [x, y, x + w, y],
    [x + w, y, x + w, y + h],
    [x + w, y + h, x, y + h],
    [x, y + h, x, y],
  ];
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (const [ax, ay, bx, by] of sides) {
    const side = Math.hypot(bx - ax, by - ay);
    if (len >= side) {
      ctx.lineTo(bx, by);
      len -= side;
    } else {
      const f = len / side;
      ctx.lineTo(lerp(ax, bx, f), lerp(ay, by, f));
      break;
    }
  }
  ctx.stroke();
}
