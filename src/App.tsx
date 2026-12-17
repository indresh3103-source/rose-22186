import {
  Component,
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { RoseExperience } from './scene/RoseExperience';
import { LANGUAGE_COUNT, PHRASE_COUNT, PHRASES } from './data/phrases';

gsap.registerPlugin(ScrollTrigger);

type PhasePayload = { index: number; label: string; progress: number; final: boolean };

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

function hasWebGL2() {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false });
    if (!gl) return false;
    const lose = gl.getExtension('WEBGL_lose_context');
    lose?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function useCountUp(target: number, active: boolean, duration = 2400) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!active) return;
    if (prefersReducedMotion()) {
      setValue(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 4);
      setValue(Math.round(target * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, target, duration]);
  return value;
}

/* ------------------------------------------------------------------ */
/* error boundary                                                      */
/* ------------------------------------------------------------------ */

class SceneBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error('Rose scene failed to render:', error);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function WebGLFallback() {
  return (
    <div className="webgl-fallback">
      <div className="fallback-ring" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <p className="fallback-title">The rose could not bloom here.</p>
      <p className="fallback-copy">
        This poem is drawn live with WebGL. Open it in a browser with hardware
        acceleration enabled to see all {PHRASE_COUNT.toLocaleString('en-US')} phrases.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* constants                                                           */
/* ------------------------------------------------------------------ */

const TERMINAL_OUTPUT = [
  { sign: '+', label: 'generating', value: `${PHRASE_COUNT.toLocaleString('en-US')} phrases` },
  { sign: '+', label: 'loading', value: `${LANGUAGE_COUNT} languages` },
  { sign: '+', label: 'constructing', value: 'rose petals' },
  { sign: '+', label: 'generating', value: 'text geometry' },
  { sign: '+', label: 'forming', value: 'stem and leaves' },
  { sign: '+', label: 'bloom animation', value: 'initialized' },
];

const TERMINAL_CODES = [
  'en',
  'hi',
  'fr',
  'es',
  'de',
  'ja',
  'ko',
  'ar',
  'zh',
  'ru',
  'pt',
  'bn',
  'ta',
  'he',
  'el',
  'sw',
  'am',
  'ga',
];

const TERMINAL_TRANSLATIONS = TERMINAL_CODES.map(
  (code) => PHRASES.find((p) => p.code === code)!,
).filter(Boolean);

/* ------------------------------------------------------------------ */
/* hero                                                                */
/* ------------------------------------------------------------------ */

const MemoRoseExperience = memo(RoseExperience);

function Hero({
  ready,
  webgl,
  phaseInfo,
  onPhase,
}: {
  ready: boolean;
  webgl: boolean;
  phaseInfo: PhasePayload;
  onPhase: (info: PhasePayload) => void;
}) {
  const heroRef = useRef<HTMLElement>(null);
  const phrases = useCountUp(PHRASE_COUNT, ready, 2600);
  const languages = useCountUp(LANGUAGE_COUNT, ready, 1800);
  const finalVisible = phaseInfo.final;

  useEffect(() => {
    if (!ready) return;
    if (prefersReducedMotion()) {
      gsap.set(['.hero-top', '.counters', '.phase-indicator', '.hero-cue'], {
        autoAlpha: 1,
        y: 0,
      });
      return;
    }
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.hero-top',
        { autoAlpha: 0, y: -14 },
        { autoAlpha: 1, y: 0, duration: 1.5, ease: 'power2.out', delay: 0.35 },
      );
      gsap.fromTo(
        '.counters',
        { autoAlpha: 0, y: 22 },
        { autoAlpha: 1, y: 0, duration: 1.6, ease: 'power3.out', delay: 0.65 },
      );
      gsap.fromTo(
        '.phase-indicator',
        { autoAlpha: 0 },
        { autoAlpha: 1, duration: 1.3, ease: 'power2.out', delay: 0.9 },
      );
      gsap.fromTo(
        '.hero-cue',
        { autoAlpha: 0, y: 12 },
        { autoAlpha: 1, y: 0, duration: 1.3, ease: 'power2.out', delay: 1.05 },
      );
    }, heroRef);
    return () => ctx.revert();
  }, [ready]);

  const scrollToStory = () => {
    document.getElementById('ways')?.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'start',
    });
  };

  return (
    <section ref={heroRef} className={`hero ${ready ? 'is-ready' : ''}`} id="top">
      <div className="hero-experience">
        {webgl && ready ? (
          <SceneBoundary fallback={<WebGLFallback />}>
            <MemoRoseExperience onPhase={onPhase} />
          </SceneBoundary>
        ) : null}
      </div>

      <div className={`loader ${ready ? 'is-hidden' : ''}`} aria-hidden={ready}>
        <span className="loader-title">rosé</span>
        <span className="loader-rule" />
        <span className="loader-text">waking 22,186 phrases</span>
      </div>

      <header className="hero-top hero-fade">
        <a className="brand" href="#top" aria-label="Rosé, back to top">
          rosé
          <span className="brand-dot" aria-hidden="true" />
          <span className="brand-sub">a love poem in code</span>
        </a>
        <div className="hero-meta">
          <span>generative poem</span>
          <span className="hero-meta-sep" aria-hidden="true" />
          <span>no. 22,186</span>
        </div>
      </header>

      <div className="phase-indicator hero-fade" aria-hidden="true">
        <span className="phase-pulse" />
        <span className="phase-num">
          {String(phaseInfo.index + 1).padStart(2, '0')}
        </span>
        <span className="phase-slash">/</span>
        <span className="phase-word">{phaseInfo.label}</span>
      </div>

      <div className="counters hero-fade">
        <div className="counter-row">
          <div className="counter">
            <div className="counter-num">{phrases.toLocaleString('en-US')}</div>
            <div className="counter-label">Phrases woven</div>
          </div>
          <div className="counter">
            <div className="counter-num">{languages}</div>
            <div className="counter-label">Languages</div>
          </div>
        </div>
        <div className="counter-progress" aria-hidden="true">
          <span />
        </div>
      </div>

      <div className={`final-quote ${finalVisible ? 'is-visible' : ''}`}>
        <span className="final-kicker">after the bloom</span>
        <p>
          Love has no language,
          <br />
          yet every language knows how to express it.
        </p>
      </div>

      <div className="hero-cue hero-fade">
        <button
          className="scroll-btn"
          type="button"
          onClick={scrollToStory}
          aria-label="Scroll to unfold the story"
        >
          <span className="scroll-label">scroll to unfold</span>
          <span className="scroll-rule" aria-hidden="true" />
        </button>
      </div>

      <div className="hero-interaction-hint" aria-hidden="true">
        drag to orbit · scroll to zoom · click to scatter · double-tap to bloom
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* story sections                                                      */
/* ------------------------------------------------------------------ */

function TitleSection() {
  return (
    <section className="title-section" id="ways">
      <div className="section-head" data-reveal>
        <span className="eyebrow">
          <i aria-hidden="true" />
          the premise
        </span>
        <span className="eyebrow eyebrow-end">no. 01 / 03</span>
      </div>

      <h1 className="main-title">
        <span className="title-line" data-reveal>
          22,186 ways
        </span>
        <span className="title-line" data-reveal>
          to say <em>“i love you”</em>
        </span>
      </h1>

      <p className="main-subtitle" data-reveal>
        one rose <span aria-hidden="true">·</span> 117 languages{' '}
        <span aria-hidden="true">·</span> pure code
      </p>

      <div className="title-foot">
        <p className="title-copy" data-reveal>
          Not a photograph. Not an image file. A rose grown from{' '}
          {PHRASE_COUNT.toLocaleString('en-US')} translations of one sentence —
          every petal, every leaf, every thorn of green light woven from
          language and set in motion by pure code.
        </p>
        <dl className="title-specs" data-reveal>
          <div>
            <dt>medium</dt>
            <dd>text particles · WebGL</dd>
          </div>
          <div>
            <dt>languages</dt>
            <dd>117 · one sentence</dd>
          </div>
          <div>
            <dt>instances</dt>
            <dd>22,186 · woven from 117</dd>
          </div>
          <div>
            <dt>images</dt>
            <dd>0</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}

function TerminalSection() {
  return (
    <section className="terminal-section" id="process">
      <div className="section-head" data-reveal>
        <span className="eyebrow">
          <i aria-hidden="true" />
          the weaving
        </span>
        <span className="eyebrow eyebrow-end">no. 02 / 03</span>
      </div>

      <div className="terminal" data-terminal>
        <div className="t-bar">
          <div className="t-dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
          <div className="t-title">~/rose — npm run bloom</div>
          <div className="t-live">
            <i aria-hidden="true" />
            live
          </div>
        </div>

        <div className="t-body">
          <div className="t-line t-cmd">
            <span className="t-prompt">~/rose $</span>{' '}
            <span className="cmd-text">npm run bloom</span>
          </div>

          {TERMINAL_OUTPUT.map((line, i) => (
            <div className="t-line t-out" key={line.label + i}>
              <span className="t-plus">+</span>{' '}
              <span className="t-action">{line.label}</span>{' '}
              <span className="t-val">{line.value}</span>
            </div>
          ))}

          <div className="t-line t-gap" aria-hidden="true" />

          <div className="t-line t-note"># weaving translations into petals</div>

          {TERMINAL_TRANSLATIONS.map((p, i) => (
            <div className="t-line t-tr" key={p.code}>
              <span className="t-idx">{String(i + 1).padStart(3, '0')}</span>
              <span className="t-code">{p.code}</span>
              <span className="t-lang">{p.language}</span>
              <span className="t-text" dir={p.rtl ? 'rtl' : undefined}>
                {p.text}
              </span>
            </div>
          ))}

          <div className="t-line t-cursor">
            <span className="t-prompt">~/rose $</span>{' '}
            <span className="t-blink" aria-hidden="true" />
          </div>
        </div>

        <div className="t-foot">
          <span className="t-status">
            <i aria-hidden="true" />
            bloom ready
          </span>
          <span>22,186 / 22,186 phrases</span>
          <span>117 / 117 languages</span>
          <span>0 images</span>
        </div>
      </div>
    </section>
  );
}

function ClosingSection() {
  return (
    <>
      <section className="closing" id="closing">
        <div className="section-head" data-reveal>
          <span className="eyebrow">
            <i aria-hidden="true" />
            the last word
          </span>
          <span className="eyebrow eyebrow-end">no. 03 / 03</span>
        </div>
        <blockquote className="closing-quote">
          <p data-reveal>
            <span className="quote-em">Love</span> has no language,
          </p>
          <p data-reveal>
            yet every language knows how to express it.
          </p>
        </blockquote>
        <div className="closing-meta" data-reveal>
          <span>22,186 ways to say it</span>
          <span className="closing-dot" aria-hidden="true" />
          <span>117 languages to feel it</span>
          <span className="closing-dot" aria-hidden="true" />
          <span>one rose</span>
        </div>
      </section>

      <footer className="site-footer">
        <div className="footer-brand">
          rosé
          <span className="brand-dot" aria-hidden="true" />
          <span>a generative love poem</span>
        </div>
        <div className="footer-note">
          woven with text, light &amp; glsl · no images were used
        </div>
        <div className="footer-year">mmxxvi</div>
      </footer>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* app                                                                 */
/* ------------------------------------------------------------------ */

export default function App() {
  const [ready, setReady] = useState(false);
  const [webgl] = useState(hasWebGL2);
  const [phaseInfo, setPhaseInfo] = useState<PhasePayload>({
    index: 0,
    label: 'FORMATION',
    progress: 0,
    final: false,
  });
  const mainRef = useRef<HTMLDivElement>(null);

  /* wait for the fonts that the text atlas and UI depend on */
  useEffect(() => {
    let cancelled = false;
    const wait = async () => {
      try {
        if (document.readyState !== 'complete') {
          await new Promise<void>((resolve) => {
            const done = () => resolve();
            window.addEventListener('load', done, { once: true });
            window.setTimeout(done, 3200);
          });
        }
        if (document.fonts) {
          await Promise.race([
            Promise.all([
              document.fonts.load('300 40px "Cormorant Garamond"'),
              document.fonts.load('italic 400 40px "Cormorant Garamond"'),
              document.fonts.load('400 16px "Inter"'),
              document.fonts.load('400 14px "JetBrains Mono"'),
            ]),
            new Promise((resolve) => window.setTimeout(resolve, 2600)),
          ]);
          await Promise.race([
            document.fonts.ready,
            new Promise((resolve) => window.setTimeout(resolve, 1200)),
          ]);
        }
      } catch {
        /* fall back to system fonts */
      }
      if (!cancelled) setReady(true);
    };
    wait();
    return () => {
      cancelled = true;
    };
  }, []);

  const handlePhase = useCallback((info: PhasePayload) => {
    setPhaseInfo(info);
  }, []);

  /* scroll-driven reveals */
  useLayoutEffect(() => {
    if (!ready) return;
    if (prefersReducedMotion()) return;
    const root = mainRef.current;
    if (!root) return;

    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
        gsap.fromTo(
          el,
          { autoAlpha: 0, y: 42 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 1.15,
            ease: 'power3.out',
            scrollTrigger: { trigger: el, start: 'top 88%', once: true },
          },
        );
      });

      const terminal = root.querySelector<HTMLElement>('.terminal');
      if (terminal) {
        ScrollTrigger.create({
          trigger: terminal,
          start: 'top 78%',
          once: true,
          onEnter: () => terminal.classList.add('is-live'),
        });

        gsap.set(terminal.querySelectorAll('.t-line'), { autoAlpha: 0, y: 8 });
        const tl = gsap.timeline({
          scrollTrigger: { trigger: terminal, start: 'top 76%', once: true },
        });
        tl.to(terminal.querySelector('.t-cmd'), {
          autoAlpha: 1,
          y: 0,
          duration: 0.35,
          ease: 'power2.out',
        })
          .fromTo(
            terminal.querySelector('.cmd-text'),
            { clipPath: 'inset(0 100% 0 0)' },
            { clipPath: 'inset(0 0% 0 0)', duration: 1.05, ease: 'steps(15)' },
            0.2,
          )
          .to(
            terminal.querySelectorAll('.t-out, .t-gap, .t-note'),
            {
              autoAlpha: 1,
              y: 0,
              duration: 0.42,
              stagger: 0.15,
              ease: 'power2.out',
            },
            0.85,
          )
          .to(
            terminal.querySelectorAll('.t-tr'),
            {
              autoAlpha: 1,
              y: 0,
              duration: 0.34,
              stagger: 0.115,
              ease: 'power1.out',
            },
            2.0,
          )
          .to(
            terminal.querySelector('.t-cursor'),
            { autoAlpha: 1, y: 0, duration: 0.3 },
            '>-0.1',
          );
      }
      ScrollTrigger.refresh();
    }, root);

    return () => ctx.revert();
  }, [ready]);

  return (
    <div className="app">
      <Hero
        ready={ready}
        webgl={webgl}
        phaseInfo={phaseInfo}
        onPhase={handlePhase}
      />
      <div ref={mainRef} className="story">
        <TitleSection />
        <TerminalSection />
        <ClosingSection />
      </div>
    </div>
  );
}
