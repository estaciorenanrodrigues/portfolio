import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import ArrowOutwardIcon from "@mui/icons-material/ArrowOutward";
import DownloadOutlinedIcon from "@mui/icons-material/DownloadOutlined";
import LinkedInIcon from "@mui/icons-material/LinkedIn";
import { Box, Button, Stack, ThemeProvider, Typography } from "@mui/material";
import { useEffect, useMemo, useRef, useState } from "react";
import { profile } from "../../data";
import usePrefersReducedMotion from "../../hooks/usePrefersReducedMotion";
import { makeTheme } from "../../theme";
import { externalLinkProps as external } from "../../utils/links";
import { FilmScene } from "./FilmScene";
import {
  FILM_CHAPTERS,
  FILM_RAIL,
  FILM_SCREENS,
  FINAL_START,
  STATIC_FRAME,
} from "./filmScript";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const fade = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));

export default function CinematicHero() {
  // A abertura é sempre escura, como uma sala de cinema, mesmo no tema claro.
  const filmTheme = useMemo(() => makeTheme("dark"), []);
  const reduced = usePrefersReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chapterRefs = useRef<(HTMLDivElement | null)[]>([]);
  const finalRef = useRef<HTMLDivElement>(null);
  const railFillRef = useRef<HTMLSpanElement>(null);
  const cueRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!section || !stage || !canvas) return;

    const scene = new FilmScene(canvas);
    let current = reduced ? STATIC_FRAME : 0;
    let target = current;
    let raf = 0;
    let running = false;
    let lastActive = -1;
    let screensRequested = false;

    const paintOnce = () => {
      if (!running) scene.draw(current, performance.now());
    };
    // As telas dos trabalhos só são baixadas quando o filme se aproxima delas.
    const requestScreens = () => {
      if (screensRequested) return;
      screensRequested = true;
      scene.setScreens(
        FILM_SCREENS.map((src) => {
          const img = new Image();
          img.decoding = "async";
          img.onload = paintOnce;
          img.src = src;
          return img;
        }),
      );
    };

    const resize = () => {
      scene.resize(
        stage.clientWidth,
        stage.clientHeight,
        Math.min(window.devicePixelRatio || 1, 2),
      );
      paintOnce();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(stage);
    resize();

    if (reduced) {
      requestScreens();
      return () => ro.disconnect();
    }

    const readScroll = () => {
      const rect = section.getBoundingClientRect();
      const total = rect.height - window.innerHeight;
      target = total > 0 ? clamp01(-rect.top / total) : 0;
      if (target > 0.35) requestScreens();
    };

    const apply = (p: number) => {
      FILM_CHAPTERS.forEach((chapter, i) => {
        const el = chapterRefs.current[i];
        if (!el) return;
        const [a, b] = chapter.range;
        const out = 1 - fade(p, b - 0.05, b);
        const o = i === 0 ? out : fade(p, a, a + 0.05) * out;
        el.style.opacity = String(o);
        el.style.translate = `0 ${(1 - o) * 28}px`;
      });
      const final = finalRef.current;
      if (final) {
        const o = fade(p, FINAL_START, FINAL_START + 0.08);
        final.style.opacity = String(o);
        final.style.translate = `0 ${(1 - o) * 32}px`;
        final.dataset.interactive = String(o > 0.6);
      }
      if (railFillRef.current) {
        railFillRef.current.style.transform = `scaleY(${p})`;
      }
      if (cueRef.current) {
        cueRef.current.style.opacity = String(1 - fade(p, 0, 0.04));
      }
      const idx =
        p >= FINAL_START
          ? FILM_RAIL.length - 1
          : Math.max(0, FILM_CHAPTERS.findIndex((c) => p < c.range[1]));
      if (idx !== lastActive) {
        lastActive = idx;
        setActive(idx);
      }
    };

    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      const d = target - current;
      current = Math.abs(d) < 0.0004 ? target : current + d * 0.1;
      scene.draw(current, t);
      apply(current);
    };
    const start = () => {
      if (running) return;
      running = true;
      raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    // O desenho só roda enquanto a abertura está visível.
    const io = new IntersectionObserver(([entry]) =>
      entry.isIntersecting ? start() : stop(),
    );
    io.observe(section);
    readScroll();
    current = target;
    apply(current);
    paintOnce();
    window.addEventListener("scroll", readScroll, { passive: true });
    window.addEventListener("resize", readScroll);

    return () => {
      stop();
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("scroll", readScroll);
      window.removeEventListener("resize", readScroll);
    };
  }, [reduced]);

  const jumpTo = (at: number, smooth = true) => {
    const section = sectionRef.current;
    if (!section) return;
    const total = section.offsetHeight - window.innerHeight;
    const top = section.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({
      top: top + total * at,
      behavior: smooth && !reduced ? "smooth" : "auto",
    });
  };

  // Ao navegar pelo teclado até as chamadas para ação, leva o filme ao final.
  const onFinalFocus = () => {
    if (!reduced && finalRef.current?.dataset.interactive !== "true") {
      jumpTo(1, false);
    }
  };

  return (
    <ThemeProvider theme={filmTheme}>
      <Box
        component="section"
        id="inicio"
        ref={sectionRef}
        className={reduced ? "film film--static" : "film"}
        aria-label="Abertura"
      >
        <div className="film-stage" ref={stageRef}>
          <canvas ref={canvasRef} className="film-canvas" aria-hidden="true" />
          <div className="film-scrim" aria-hidden="true" />

          {!reduced &&
            FILM_CHAPTERS.map((chapter, i) => (
              <div
                key={chapter.id}
                ref={(el) => {
                  chapterRefs.current[i] = el;
                }}
                className="film-chapter"
              >
                <Typography className="eyebrow" color="primary">
                  CAP. 0{i + 1} — {chapter.label.toLocaleUpperCase("pt-BR")}
                </Typography>
                <Typography component="p" className="film-chapter-title">
                  {chapter.title}
                </Typography>
                <Typography color="text.secondary" className="film-chapter-text">
                  {chapter.text}
                </Typography>
              </div>
            ))}

          <div
            ref={finalRef}
            className="film-final"
            onFocusCapture={onFinalFocus}
          >
            <div className="film-final-grid">
              <Box>
                <Typography className="eyebrow" color="primary">
                  {profile.name.toLocaleUpperCase("pt-BR")} ·{" "}
                  {profile.headline.toLocaleUpperCase("pt-BR")}
                </Typography>
                <Typography variant="h1" className="film-title">
                  Ideias ganham
                  <br />
                  forma na
                  <Box component="span" sx={{ display: "block", color: "primary.main" }}>
                    interface.
                  </Box>
                </Typography>
                <Typography color="text.secondary" className="film-intro">
                  {profile.introduction}
                </Typography>
                <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1.5, mt: 3 }}>
                  <Button
                    href="#trabalhos"
                    variant="contained"
                    endIcon={<ArrowOutwardIcon />}
                  >
                    Conheça meu trabalho
                  </Button>
                  <Button
                    href={profile.linkedinPdf}
                    {...external}
                    startIcon={<DownloadOutlinedIcon />}
                  >
                    Ver perfil em PDF
                  </Button>
                  <Button
                    href={profile.linkedin}
                    {...external}
                    startIcon={<LinkedInIcon />}
                  >
                    LinkedIn
                  </Button>
                </Stack>
              </Box>
              <Box
                component="img"
                src={profile.photo}
                alt={profile.name}
                width={440}
                height={440}
                className="film-portrait"
                fetchPriority="high"
              />
            </div>
          </div>

          {!reduced && (
            <>
              <nav className="film-rail" aria-label="Capítulos da abertura">
                <span className="film-rail-track" aria-hidden="true">
                  <span ref={railFillRef} className="film-rail-fill" />
                </span>
                {FILM_RAIL.map((item, i) => (
                  <button
                    type="button"
                    key={item.label}
                    className="film-rail-item"
                    data-active={i === active}
                    aria-current={i === active ? "step" : undefined}
                    onClick={() => jumpTo(item.at)}
                  >
                    <span className="film-rail-dot" aria-hidden="true" />
                    <span className="film-rail-label">{item.label}</span>
                  </button>
                ))}
              </nav>
              <div ref={cueRef} className="film-cue" aria-hidden="true">
                <span>Role para assistir</span>
                <span className="film-cue-line" />
              </div>
              <a href="#sobre" className="film-skip">
                Pular abertura <ArrowDownwardIcon fontSize="inherit" />
              </a>
            </>
          )}
        </div>
      </Box>
    </ThemeProvider>
  );
}
