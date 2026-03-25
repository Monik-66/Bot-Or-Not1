import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Html, OrbitControls, Sparkles, Text } from "@react-three/drei";
import * as THREE from "three";
import "./App.css";

const INITIAL_TIME = 300;
const LIMITS = { username: 12, email: 35, password: 12 };
const BIN_WIDTH = 160;
const BIN_HEIGHT = 150;
const DEMO_CREDENTIALS = [
  { username: "Monik", email: "monik389885@gmail.com", password: "12345678" },
  { username: "Munif", email: "munifparwez@gmail.com", password: "12345678" },
  { username: "Mohan", email: "mohantlmanu06@gmail.com", password: "12345678" },
  { username: "Mithu", email: "mithumohan00@gmail.com", password: "12345678" },
];
const SWITCH_LAYOUT = [
  { key: "vent", label: "SWITCH 1", accent: "#fbbf24", position: [0.02, 1.02, 1.405] },
  { key: "arm", label: "SWITCH 2", accent: "#7ce7ff", position: [0.62, 1.02, 1.405] },
  { key: "relay", label: "SWITCH 3", accent: "#f87171", position: [1.22, 1.02, 1.405] },
];
const WIRE_DEFINITIONS = [
  { id: "w1", slot: 1 },
  { id: "w2", slot: 2 },
  { id: "w3", slot: 3 },
  { id: "w4", slot: 4 },
];
const SWITCH_PATTERNS = [
  {
    requiredSwitches: { arm: true, vent: false, relay: false },
    clues: ["Only Switch 2 points up.", "Switch 2 rises alone."],
  },
  {
    requiredSwitches: { arm: false, vent: true, relay: false },
    clues: ["Only Switch 1 points up.", "Switch 1 rises alone."],
  },
  {
    requiredSwitches: { arm: false, vent: false, relay: true },
    clues: ["Only Switch 3 points up.", "Switch 3 rises alone."],
  },
  {
    requiredSwitches: { arm: true, vent: true, relay: false },
    clues: ["Switches 1 and 2 point up; Switch 3 bows.", "The first two rise. The last one rests."],
  },
  {
    requiredSwitches: { arm: true, vent: false, relay: true },
    clues: ["Switches 2 and 3 point up; Switch 1 bows.", "The last two rise. The first one rests."],
  },
  {
    requiredSwitches: { arm: false, vent: true, relay: true },
    clues: ["Switches 1 and 3 point up; Switch 2 bows.", "The outer switches rise. The middle one rests."],
  },
  {
    requiredSwitches: { arm: true, vent: true, relay: true },
    clues: ["Every switch salutes.", "No lever bows today."],
  },
  {
    requiredSwitches: { arm: false, vent: false, relay: false },
    clues: ["Every switch bows.", "All levers rest low."],
  },
];
const WIRE_CLUES = {
  1: ["Cut the topmost line.", "The wire nearest the ceiling is kind."],
  2: ["The second wire keeps the peace.", "Count one from the top, then one more."],
  3: ["The third wire waits quietly.", "The wire just above the floorward one is safe."],
  4: ["The bottom wire is gentle.", "Cut the line nearest the floor."],
};
const KEYPAD_GENERATORS = [
  ({ switchesUp, safeWireSlot }) => ({
    clue: "Enter raised switches, then the safe wire's slot.",
    code: `${switchesUp}${safeWireSlot}`,
  }),
  ({ switchesDown, safeWireSlot }) => ({
    clue: "Type the safe wire's slot, then the sleeping switches.",
    code: `${safeWireSlot}${switchesDown}`,
  }),
  ({ switchesUp, wireCount }) => ({
    clue: "Add the raised switches to the wire count.",
    code: String(switchesUp + wireCount),
  }),
  ({ switchesUp, safeWireSlot }) => ({
    clue: "Multiply raised switches by the safe wire's slot.",
    code: String(switchesUp * safeWireSlot),
  }),
  ({ switchesDown, wireCount }) => ({
    clue: "Subtract the sleeping switches from all four wires.",
    code: String(wireCount - switchesDown),
  }),
  ({ switchesUp, wireCount }) => ({
    clue: "Enter raised switches, then all four wires.",
    code: `${switchesUp}${wireCount}`,
  }),
];
const HOME_STATS = [
  { value: "3", label: "Switch Checks" },
  { value: "4", label: "Live Wires" },
  { value: "1", label: "Human Verdict" },
  { value: "300s", label: "Diffusal Window" },
];
const TEAM_MEMBERS = [
  { initials: "MG", name: "Mohan G", role: "Developer" },
  { initials: "MT", name: "Mohan T L", role: "Developer" },
  { initials: "MW", name: "Monik Gowda", role: "Developer" },
  { initials: "MP", name: "Munif Parwej", role: "Developer" },
];

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function createPuzzleClues() {
  const switchPattern = pickRandom(SWITCH_PATTERNS);
  const safeWire = pickRandom(WIRE_DEFINITIONS);
  const switchesUp = Object.values(switchPattern.requiredSwitches).filter(Boolean).length;
  const switchesDown = SWITCH_LAYOUT.length - switchesUp;
  const wireCount = WIRE_DEFINITIONS.length;
  const keypad = pickRandom(KEYPAD_GENERATORS)({
    safeWireSlot: safeWire.slot,
    switchesUp,
    switchesDown,
    wireCount,
  });

  return {
    switchClue: pickRandom(switchPattern.clues),
    keypadClue: keypad.clue,
    wireClue: pickRandom(WIRE_CLUES[safeWire.slot]),
    requiredSwitches: switchPattern.requiredSwitches,
    correctCode: keypad.code,
    safeWire: safeWire.id,
    safeWireSlot: safeWire.slot,
  };
}

function getPuzzleSignature(puzzle) {
  return JSON.stringify({
    switches: puzzle.requiredSwitches,
    code: puzzle.correctCode,
    safeWire: puzzle.safeWire,
    switchClue: puzzle.switchClue,
    keypadClue: puzzle.keypadClue,
    wireClue: puzzle.wireClue,
  });
}

function createNextPuzzle(previousPuzzle) {
  const previousSignature = previousPuzzle ? getPuzzleSignature(previousPuzzle) : null;
  let nextPuzzle = createPuzzleClues();

  if (!previousSignature) {
    return nextPuzzle;
  }

  for (let attempt = 0; attempt < 24; attempt += 1) {
    if (getPuzzleSignature(nextPuzzle) !== previousSignature) {
      return nextPuzzle;
    }
    nextPuzzle = createPuzzleClues();
  }

  return nextPuzzle;
}

function formatCountdown(seconds) {
  const clamped = Math.max(0, seconds);
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function createAudioEngine() {
  let context = null;
  let failClip = null;

  const ensure = () => {
    if (typeof window === "undefined") {
      return null;
    }

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      return null;
    }

    if (!context) {
      context = new AudioContextClass();
    }

    if (context.state === "suspended") {
      void context.resume();
    }

    return context;
  };

  const ping = (frequency, duration, type = "sine", gainValue = 0.03) => {
    const ctx = ensure();
    if (!ctx) {
      return;
    }

    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    const startAt = ctx.currentTime;

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, startAt);
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(gainValue, startAt + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(startAt);
    oscillator.stop(startAt + duration + 0.02);
  };

  return {
    unlock() {
      ensure();
      if (typeof window !== "undefined" && !failClip) {
        failClip = new Audio("/fahhhhh.mp3.mpeg");
        failClip.preload = "auto";
      }
    },
    tick() {
      ping(1800, 0.018, "square", 0.022);
      window.setTimeout(() => ping(1200, 0.024, "square", 0.014), 110);
    },
    click() {
      ping(420, 0.12, "triangle", 0.03);
    },
    keypad() {
      ping(740, 0.08, "square", 0.02);
    },
    success() {
      ping(640, 0.14, "triangle", 0.03);
      window.setTimeout(() => ping(880, 0.18, "triangle", 0.025), 90);
    },
    spark() {
      ping(180, 0.2, "sawtooth", 0.025);
    },
    fail() {
      ping(110, 0.45, "sawtooth", 0.05);
      if (typeof window !== "undefined") {
        if (!failClip) {
          failClip = new Audio("/fahhhhh.mp3.mpeg");
          failClip.preload = "auto";
        }
        failClip.currentTime = 0;
        void failClip.play().catch(() => {});
      }
    },
  };
}

function HomeScreen({ onOpenLogin, onOpenRegister }) {
  return (
    <main className="home-screen">
      <div className="backdrop-grid home-grid" />
      <header className="home-nav">
        <div className="brand-lockup">
          <span className="brand-mark">💣</span>
          <span className="brand-name">Bot or Not</span>
        </div>

        <nav className="home-links" aria-label="Primary">
          <button type="button" onClick={onOpenLogin}>
            About
          </button>
          <button type="button" onClick={onOpenLogin}>
            Team
          </button>
          <button type="button" onClick={onOpenLogin}>
            Badge
          </button>
        </nav>

        <div className="home-actions">
          <button type="button" className="ghost-button" onClick={onOpenLogin}>
            Sign In
          </button>
          <button type="button" className="primary-pill" onClick={onOpenRegister}>
            Register
          </button>
        </div>
      </header>

      <section className="hero-panel">
        <div className="hero-mascot">🧨</div>
        <h1>Bot or Not</h1>
        <p>Bomb Squad authentication. Defuse to prove you are human.</p>
        <div className="hero-cta">
          <button type="button" className="ghost-button hero-button" onClick={onOpenLogin}>
            Sign In
          </button>
          <button type="button" className="primary-pill hero-button" onClick={onOpenLogin}>
            Get Started
          </button>
        </div>
        <span className="scroll-hint">Scroll</span>
      </section>

      <section className="home-section">
        <p className="section-kicker">{"// Bomb Squad Protocol"}</p>
        <h2>Authenticate. Defuse. Prove it.</h2>
        <div className="stats-row">
          {HOME_STATS.map((stat) => (
            <article key={stat.label} className="glass-card stat-card">
              <strong>{stat.value}</strong>
              <span>{stat.label}</span>
            </article>
          ))}
        </div>
      </section>

      <section className="home-section">
        <p className="section-kicker">{"// Human Verification"}</p>
        <h2>Only calm hands get through.</h2>
        <div className="team-row">
          {TEAM_MEMBERS.map((member) => (
            <article key={member.name} className="glass-card team-card">
              <div className="avatar-ring">{member.initials}</div>
              <h3>{member.name}</h3>
              <span>{member.role}</span>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}

function LoginPortal({
  username,
  password,
  authMessage,
  authError,
  authLoading,
  onUsernameChange,
  onPasswordChange,
  onSubmit,
  onBack,
  onCreateAccount,
}) {
  return (
    <main className="portal-screen">
      <div className="backdrop-grid portal-grid" />
      <button type="button" className="back-link" onClick={onBack}>
        Back to Home
      </button>

      <section className="portal-card">
        <p className="portal-title">ACCESS PORTAL</p>
          <p className="portal-copy">
            Enter your credentials. Successful login unlocks the Bomb Squad verification test to decide whether you are bot
            or human.
          </p>
          <p className="portal-demo-list">
            Demo accounts: Monik, Munif, Mohan, Mithu
          </p>
          {authError ? <p className="portal-feedback error">{authError}</p> : null}
          {!authError && authMessage ? <p className="portal-feedback success">{authMessage}</p> : null}

          <form
            className="portal-form"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
        >
          <label>
            <span>Identity</span>
            <input
              type="text"
              value={username}
              onChange={(event) => onUsernameChange(event.target.value)}
              placeholder="Username / Email"
            />
          </label>

          <label>
            <span>Security Key</span>
            <input
              type="password"
              value={password}
              onChange={(event) => onPasswordChange(event.target.value)}
              placeholder="Password"
            />
          </label>

            <button type="submit" className="portal-submit" disabled={authLoading}>
              {authLoading ? "Checking..." : "Login"}
            </button>
          </form>

        <div className="portal-meta">
          <button type="button" onClick={onSubmit}>
            Forgot Password?
          </button>
          <button type="button" onClick={onCreateAccount}>
            Create Account
          </button>
        </div>
      </section>
    </main>
  );
}

function RegistrationPortal({
  registerName,
  registerEmail,
  registerPassword,
  registerPhone,
  advancedTilt,
  registerMessage,
  registerError,
  registerLoading,
  onNameChange,
  onEmailChange,
  onPasswordChange,
  onPhoneChange,
  onAdvancedTiltChange,
  onSubmit,
  onBack,
}) {
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const worldRef = useRef(null);
  const lettersRef = useRef([]);
  const binPosRef = useRef({ x: 0, y: 0 });
  const formRef = useRef(null);
  const rafRef = useRef(null);
  const sliderPhysicsRafRef = useRef(null);
  const currentPhoneRef = useRef(Number(registerPhone));
  const pVelRef = useRef(0);
  const advancedRef = useRef(false);
  const tiltRef = useRef(0);
  const [tiltVal, setTiltVal] = useState(0);
  const [useKeyboard, setUseKeyboard] = useState(false);
  const [matterReady, setMatterReady] = useState(false);

  useEffect(() => {
    if (window.Matter) {
      setMatterReady(true);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/matter-js/0.19.0/matter.min.js";
    script.onload = () => setMatterReady(true);
    document.head.appendChild(script);

    return () => {
      try {
        document.head.removeChild(script);
      } catch (_) {}
    };
  }, []);

  useEffect(() => {
    if (!matterReady) {
      return undefined;
    }

    const { Engine, Bodies, World } = window.Matter;
    const engine = Engine.create({ gravity: { y: 1.5 } });
    engineRef.current = engine;
    worldRef.current = engine.world;

    const canvas = canvasRef.current;
    const width = window.innerWidth;
    const height = window.innerHeight;

    if (!canvas) {
      return undefined;
    }

    canvas.width = width;
    canvas.height = height;

    const initPhysics = () => {
      const formEl = formRef.current;
      if (!formEl) {
        return;
      }

      const formRect = formEl.getBoundingClientRect();
      const bx = formRect.right + 120;
      const by = formRect.bottom - BIN_HEIGHT / 2;
      binPosRef.current = { x: bx, y: by };

      const opts = { isStatic: true, friction: 1, restitution: 0.2 };
      const shelf = Bodies.rectangle(formRect.right + 40, formRect.top + 80, 100, 10, { isStatic: true });
      const floor = Bodies.rectangle(bx, by + BIN_HEIGHT / 2, BIN_WIDTH, 10, opts);
      const leftWall = Bodies.rectangle(bx - BIN_WIDTH / 2, by, 10, BIN_HEIGHT, opts);
      const rightWall = Bodies.rectangle(bx + BIN_WIDTH / 2, by, 10, BIN_HEIGHT, opts);
      const ground = Bodies.rectangle(width / 2, height + 50, width * 2, 100, { isStatic: true });
      World.add(worldRef.current, [shelf, floor, leftWall, rightWall, ground]);
    };

    const timeoutId = window.setTimeout(initPhysics, 100);
    const ctx = canvas.getContext("2d");

    const loop = () => {
      Engine.update(engine, 1000 / 60);
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const { x, y } = binPosRef.current;
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = "#7ce7ff";
      ctx.lineWidth = 3;
      ctx.strokeRect(-BIN_WIDTH / 2, -BIN_HEIGHT / 2, BIN_WIDTH, BIN_HEIGHT);
      ctx.strokeStyle = "rgba(124, 231, 255, 0.15)";
      for (let i = -BIN_WIDTH / 2 + 15; i < BIN_WIDTH / 2; i += 15) {
        ctx.beginPath();
        ctx.moveTo(i, -BIN_HEIGHT / 2);
        ctx.lineTo(i, BIN_HEIGHT / 2);
        ctx.stroke();
      }
      ctx.restore();

      const letters = lettersRef.current;
      for (let i = letters.length - 1; i >= 0; i -= 1) {
        const { body, el } = letters[i];
        el.style.left = `${body.position.x - 9}px`;
        el.style.top = `${body.position.y - 9}px`;
        el.style.transform = `rotate(${body.angle}rad)`;

        if (body.position.y > canvas.height + 50) {
          el.remove();
          window.Matter.World.remove(worldRef.current, body);
          letters.splice(i, 1);
        }
      }

      rafRef.current = window.requestAnimationFrame(loop);
    };

    rafRef.current = window.requestAnimationFrame(loop);

    return () => {
      window.clearTimeout(timeoutId);
      window.cancelAnimationFrame(rafRef.current);
      lettersRef.current.forEach(({ el }) => el.remove());
      lettersRef.current = [];
    };
  }, [matterReady]);

  const spawnLetter = useCallback(
    (char, inputEl) => {
      if (!matterReady || !worldRef.current || !inputEl) {
        return;
      }

      const { Bodies, Body, World } = window.Matter;
      const rect = inputEl.getBoundingClientRect();
      const body = Bodies.rectangle(rect.right - 10, rect.top + rect.height / 2, 18, 18);
      Body.setVelocity(body, { x: 7, y: -2 });
      World.add(worldRef.current, body);

      const el = document.createElement("div");
      el.className = "phy-letter";
      el.textContent = char;
      document.body.appendChild(el);
      lettersRef.current.push({ body, el });
    },
    [matterReady]
  );

  const makeHandler = (setValue, limit, inputId) => (event) => {
    const nextValue = event.target.value;
    if (nextValue.length > limit) {
      const char = nextValue.slice(-1);
      setValue(nextValue.slice(0, limit));
      const inputEl = document.getElementById(inputId);
      if (inputEl) {
        spawnLetter(char, inputEl);
      }
      return;
    }

    setValue(nextValue);
  };

  const handleSlider = (event) => {
    if (advancedRef.current) {
      return;
    }

    const value = parseInt(event.target.value, 10);
    currentPhoneRef.current = value;
    onPhoneChange(String(value).padStart(10, "0"));
  };

  useEffect(() => {
    advancedRef.current = advancedTilt;
    tiltRef.current = tiltVal;

    if (!advancedTilt) {
      window.cancelAnimationFrame(sliderPhysicsRafRef.current);
      return undefined;
    }

    const run = () => {
      const tilt = tiltRef.current;
      pVelRef.current += tilt * 5500000;
      pVelRef.current *= 0.94;
      currentPhoneRef.current += pVelRef.current;

      if (currentPhoneRef.current < 0) {
        currentPhoneRef.current = 0;
        pVelRef.current = 0;
      }

      if (currentPhoneRef.current > 9999999999) {
        currentPhoneRef.current = 9999999999;
        pVelRef.current = 0;
      }

      onPhoneChange(String(Math.floor(currentPhoneRef.current)).padStart(10, "0"));
      sliderPhysicsRafRef.current = window.requestAnimationFrame(run);
    };

    sliderPhysicsRafRef.current = window.requestAnimationFrame(run);
    return () => window.cancelAnimationFrame(sliderPhysicsRafRef.current);
  }, [advancedTilt, onPhoneChange, tiltVal]);

  useEffect(() => {
    tiltRef.current = tiltVal;
  }, [tiltVal]);

  const handlePhoneKbd = (event) => {
    const value = event.target.value.replace(/\D/g, "").slice(0, 10);
    onPhoneChange(value.padStart(10, "0"));
  };

  return (
    <>
      <style>{`
        .registration-react-screen {
          min-height: 100vh;
          overflow: hidden;
          display: flex;
          justify-content: center;
          align-items: center;
          position: relative;
        }
        .registration-react-screen::before {
          content: "";
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background-image: url('https://storage.googleapis.com/stateless-vignette-storyboard/2019/12/7ae7e3.jpg');
          background-size: cover;
          background-position: center;
          filter: blur(10px) brightness(0.35);
          z-index: 0;
          transform: scale(1.1);
        }
        .registration-panel-wrap {
          position: relative;
          z-index: 100;
          margin-right: 220px;
        }
        .registration-panel {
          display: flex;
          flex-direction: column;
          gap: 20px;
          background: rgba(15, 23, 42, 0.8);
          padding: 35px;
          border-radius: 15px;
          box-shadow: 0 20px 50px rgba(0,0,0,0.9);
          border: 1px solid rgba(124, 231, 255, 0.2);
          width: 600px;
          backdrop-filter: blur(12px);
        }
        .registration-title {
          color: #7ce7ff;
          text-align: center;
          font-size: 1.8rem;
          margin-bottom: 5px;
          text-transform: uppercase;
          letter-spacing: 2px;
        }
        .registration-input {
          width: 100%;
          padding: 12px 15px;
          border: 1px solid rgba(255,255,255,0.1);
          border-right: 4px solid #7ce7ff;
          border-radius: 8px;
          background: rgba(2, 6, 23, 0.7);
          color: #e2e8f0;
          font-size: 16px;
          outline: none;
        }
        .registration-phone {
          background: rgba(2, 6, 23, 0.6);
          padding: 15px;
          border-radius: 10px;
          border: 1px solid rgba(124, 231, 255, 0.2);
        }
        .registration-phone-display {
          font-family: 'Courier New', monospace;
          font-size: 1.3rem;
          color: #4ade80;
          text-align: center;
          margin-bottom: 10px;
        }
        .registration-slider-box {
          height: 35px;
          display: flex;
          align-items: center;
          transition: transform 0.2s;
        }
        .registration-main-slider {
          -webkit-appearance: none;
          width: 100%;
          height: 6px;
          background: #1e293b;
          border-radius: 5px;
          outline: none;
        }
        .registration-main-slider.wide {
          width: 200%;
        }
        .registration-main-slider::-webkit-slider-thumb {
          -webkit-appearance: none;
          width: 22px;
          height: 22px;
          background: #7ce7ff;
          border-radius: 50%;
          cursor: pointer;
          box-shadow: 0 0 10px #7ce7ff;
        }
        .registration-submit {
          padding: 14px;
          background: #7ce7ff;
          color: #05111d;
          border: none;
          border-radius: 8px;
          font-weight: bold;
          cursor: pointer;
          font-size: 16px;
          margin-top: 10px;
        }
        .registration-toggle-link {
          font-size: 11px;
          color: #7ce7ff;
          text-decoration: underline;
          cursor: pointer;
          opacity: 0.8;
          background: transparent;
          border: 0;
          padding: 0;
        }
        @media (max-width: 900px) {
          .registration-panel-wrap {
            margin-right: 0;
          }
          .registration-panel {
            width: min(600px, calc(100vw - 32px));
          }
        }
      `}</style>

      <main className="portal-screen registration-react-screen">
        <div className="backdrop-grid portal-grid" />
        <canvas id="physics-canvas" ref={canvasRef} className="physics-canvas" />
        <button type="button" className="back-link" onClick={onBack}>
          Back
        </button>

        <div className="registration-panel-wrap">
          <form
            ref={formRef}
            className="registration-panel"
            onSubmit={(event) => {
              event.preventDefault();
              onSubmit();
            }}
          >
            <h2 className="registration-title">Access Portal</h2>
            {registerError ? <p className="portal-feedback error">{registerError}</p> : null}
            {!registerError && registerMessage ? <p className="portal-feedback success">{registerMessage}</p> : null}

            <input
              id="username"
              type="text"
              placeholder="Username"
              autoComplete="off"
              value={registerName}
              onChange={makeHandler(onNameChange, LIMITS.username, "username")}
              className="registration-input"
            />
            <input
              id="email"
              type="email"
              placeholder="Email"
              autoComplete="off"
              value={registerEmail}
              onChange={makeHandler(onEmailChange, LIMITS.email, "email")}
              className="registration-input"
            />
            <input
              id="password"
              type="password"
              placeholder="Password"
              autoComplete="off"
              value={registerPassword}
              onChange={makeHandler(onPasswordChange, LIMITS.password, "password")}
              className="registration-input"
            />

            <div className="registration-phone">
              <div className="registration-phone-display">+91 {registerPhone}</div>

              {useKeyboard ? (
                <div style={{ marginBottom: "10px" }}>
                  <input
                    type="text"
                    maxLength={10}
                    placeholder="Type 10 digits"
                    value={registerPhone.replace(/^0+/, "")}
                    onChange={handlePhoneKbd}
                    className="registration-input"
                  />
                </div>
              ) : (
                <div>
                  <div
                    className="registration-slider-box"
                    style={{ transform: advancedTilt ? `rotate(${tiltVal}deg)` : "none" }}
                  >
                    <input
                      type="range"
                      min="0"
                      max="9999999999"
                      value={Number(registerPhone)}
                      disabled={advancedTilt}
                      onChange={handleSlider}
                      className={`registration-main-slider ${advancedTilt ? "wide" : ""}`}
                    />
                  </div>
                  {advancedTilt ? (
                    <div style={{ marginTop: "10px", textAlign: "center" }}>
                      <input
                        type="range"
                        min="-45"
                        max="45"
                        value={tiltVal}
                        onChange={(event) => setTiltVal(parseInt(event.target.value, 10))}
                        style={{ width: "180px", accentColor: "#ff4d4d" }}
                      />
                    </div>
                  ) : null}
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "5px" }}>
                <button type="button" className="registration-toggle-link" onClick={() => setUseKeyboard((value) => !value)}>
                  {useKeyboard ? "Use Slider" : "Use Keyboard"}
                </button>
                <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                  <span style={{ fontSize: "9px", color: "#ff4d4d", fontWeight: "bold" }}>ADVANCED TILT</span>
                  <input
                    type="checkbox"
                    checked={advancedTilt}
                    onChange={(event) => {
                      onAdvancedTiltChange(event.target.checked);
                      if (!event.target.checked) {
                        setTiltVal(0);
                      }
                    }}
                  />
                </div>
              </div>
            </div>

            <button type="submit" className="registration-submit" disabled={registerLoading}>
              {registerLoading ? "Registering..." : "Register"}
            </button>
          </form>
        </div>
      </main>
    </>
  );
}

function StatusPanel({
  secondsLeft,
  switchStates,
  enteredCode,
  codeSolved,
  removedWires,
  timerRate,
  defused,
  exploded,
  clues,
}) {
  const switchSolved = Object.entries(clues.requiredSwitches).every(([key, value]) => switchStates[key] === value);

  return (
    <section className="hud-panel">
      <p className="hud-kicker">Bot or Not: Bomb Squad</p>
      <h1>Defuse the device to prove a human made it past login.</h1>
      <p className="hud-copy">
        Authentication is only step one. Complete the switch, keypad, and wire challenge before time runs out to pass
        the human verification test.
      </p>

      <div className="task-list" aria-label="Defusal tasks">
        <div className={`task-card ${switchSolved ? "done" : ""}`}>
          <span>1</span>
          <strong>Set the switch bank</strong>
          <small>{switchSolved ? "Switch pattern matched." : clues.switchClue}</small>
        </div>
        <div className={`task-card ${codeSolved ? "done" : ""}`}>
          <span>2</span>
          <strong>Type the code</strong>
          <small>{codeSolved ? `Code ${clues.correctCode} accepted.` : clues.keypadClue}</small>
        </div>
        <div className={`task-card ${removedWires.includes(clues.safeWire) ? "done" : ""}`}>
          <span>3</span>
          <strong>Cut the safe wire</strong>
          <small>{removedWires.includes(clues.safeWire) ? `Wire ${clues.safeWireSlot} severed safely.` : clues.wireClue}</small>
        </div>
      </div>

      <div className="status-grid">
        <div className="status-pill">
          <span>Timer</span>
          <strong className={secondsLeft <= 10 && !defused ? "danger" : ""}>{formatCountdown(secondsLeft)}</strong>
        </div>
        <div className="status-pill">
          <span>Keypad</span>
          <strong>{enteredCode || "--"}</strong>
        </div>
        <div className="status-pill">
          <span>Pressure</span>
          <strong>{defused ? "Safe" : exploded ? "Boom" : `${timerRate.toFixed(1)}x`}</strong>
        </div>
      </div>
    </section>
  );
}

function OverlayScreen({ defused, exploded, onReset, onContinue }) {
  if (!defused && !exploded) {
    return null;
  }

  return (
    <div className={`result-overlay ${defused ? "success" : "failure"}`}>
      <div className="result-card">
        <p className="hud-kicker">{defused ? "Human Verified" : "Verification Failed"}</p>
        <h2>{defused ? "Access granted. Bomb Squad marked you as human." : "The verification bomb beat you to the answer."}</h2>
        {!defused ? <img className="failure-image" src="/diffused-failed2.jpeg" alt="Failure reaction" /> : null}
        <p>
          {defused
            ? "The system saw enough calm reasoning, correct inputs, and safe cuts to trust this login."
            : "Bots do not usually panic well, but humans can miss under pressure too. Reset and try again."}
        </p>
          <button className="action-button" onClick={defused ? onContinue : onReset}>
            {defused ? "Open Command Center" : "Try Again"}
          </button>
        </div>
      </div>
    );
}

function BotOrNotDashboard() {
  useEffect(() => {
    if (!document.getElementById("bon-fonts")) {
      const fontLink = document.createElement("link");
      fontLink.id = "bon-fonts";
      fontLink.rel = "stylesheet";
      fontLink.href =
        "https://fonts.googleapis.com/css2?family=Share+Tech+Mono&family=Orbitron:wght@700;900&family=Exo+2:wght@300;400;500&display=swap";
      document.head.appendChild(fontLink);
    }

    if (!document.getElementById("bon-styles")) {
      const style = document.createElement("style");
      style.id = "bon-styles";
      style.textContent = `
        *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
        html{scroll-behavior:smooth}
        body{background:#050d1a;color:#e0f4ff;font-family:'Exo 2',sans-serif;cursor:none;overflow-x:hidden}
        ::-webkit-scrollbar{width:4px}::-webkit-scrollbar-thumb{background:rgba(0,245,255,.3)}
        @keyframes kPulse{0%,100%{text-shadow:0 0 30px rgba(0,245,255,.3),0 0 60px rgba(0,128,255,.15)}50%{text-shadow:0 0 60px rgba(0,245,255,.5),0 0 120px rgba(0,128,255,.25)}}
        @keyframes kLoad{to{width:100%}}
        @keyframes kBlink{0%,100%{opacity:1}50%{opacity:.3}}
        @keyframes kFadeUp{from{opacity:0;transform:translateY(28px)}to{opacity:1;transform:translateY(0)}}
        @keyframes kScroll{0%{transform:scaleY(0);transform-origin:top}50%{transform:scaleY(1);transform-origin:top}51%{transform:scaleY(1);transform-origin:bottom}100%{transform:scaleY(0);transform-origin:bottom}}
        @keyframes kCursorPop{0%{width:12px;height:12px}35%{width:36px;height:36px;background:#fff;box-shadow:0 0 50px rgba(0,245,255,1)}100%{width:12px;height:12px}}
        @keyframes kRingBurst{0%{width:36px;height:36px;opacity:.5}40%{width:80px;height:80px;opacity:1;border-width:2px}100%{width:36px;height:36px;opacity:.5;border-width:1px}}
        @keyframes kRipple{0%{width:8px;height:8px;opacity:1}100%{width:100px;height:100px;opacity:0}}
        @keyframes kCaret{0%,49%{opacity:1}50%,100%{opacity:0}}
        .nx-loader{position:fixed;inset:0;z-index:1000;background:#050d1a;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px;transition:opacity .6s,visibility .6s}
        .nx-loader.hide{opacity:0;visibility:hidden}
        .nx-reveal{opacity:0;transform:translateY(38px);transition:opacity .7s ease,transform .7s ease}
        .nx-rleft{opacity:0;transform:translateX(-38px);transition:opacity .7s ease,transform .7s ease}
        .nx-reveal.on,.nx-rleft.on{opacity:1;transform:none}
        .d1{transition-delay:.1s}.d2{transition-delay:.2s}.d3{transition-delay:.3s}.d4{transition-delay:.4s}
        .fcard{background:rgba(0,245,255,.05);border:1px solid rgba(0,245,255,.15);backdrop-filter:blur(20px);padding:34px 26px;position:relative;overflow:hidden;transition:transform .3s,border-color .3s,box-shadow .3s;clip-path:polygon(0 0,calc(100% - 20px) 0,100% 20px,100% 100%,20px 100%,0 calc(100% - 20px))}
        .fcard::before{content:'';position:absolute;top:0;left:0;right:0;height:1px;background:linear-gradient(90deg,transparent,#00f5ff,transparent);opacity:0;transition:opacity .3s}
        .fcard:hover{transform:translateY(-6px);border-color:rgba(0,245,255,.45);box-shadow:0 0 30px rgba(0,245,255,.3),0 0 60px rgba(0,128,255,.15)}
        .fcard:hover::before{opacity:1}
        .mcard{background:rgba(0,245,255,.05);border:1px solid rgba(0,245,255,.15);backdrop-filter:blur(20px);padding:26px;clip-path:polygon(0 0,calc(100% - 16px) 0,100% 16px,100% 100%,16px 100%,0 calc(100% - 16px));transition:border-color .3s,box-shadow .3s}
        .mcard:hover{border-color:rgba(0,245,255,.4);box-shadow:0 0 12px rgba(0,245,255,.35)}
        .panel{background:rgba(0,245,255,.05);border:1px solid rgba(0,245,255,.15);backdrop-filter:blur(20px);padding:26px}
        .ph{display:flex;align-items:center;justify-content:space-between;margin-bottom:22px;padding-bottom:14px;border-bottom:1px solid rgba(0,245,255,.15)}
        .btn-p{font-family:'Orbitron',sans-serif;font-size:.75rem;font-weight:700;letter-spacing:.2em;text-transform:uppercase;padding:15px 38px;border:none;cursor:none;background:linear-gradient(135deg,#00f5ff,#0080ff);color:#050d1a;transition:transform .2s,box-shadow .2s;clip-path:polygon(8px 0,100% 0,calc(100% - 8px) 100%,0 100%)}
        .btn-p:hover{transform:translateY(-2px);box-shadow:0 0 30px rgba(0,245,255,.4)}
        .btn-s{font-family:'Share Tech Mono',monospace;font-size:.75rem;letter-spacing:.2em;text-transform:uppercase;padding:15px 30px;border:1px solid rgba(0,245,255,.2);background:rgba(0,245,255,.04);color:rgba(200,230,255,.5);cursor:none;transition:all .2s;clip-path:polygon(8px 0,100% 0,calc(100% - 8px) 100%,0 100%)}
        .btn-s:hover{border-color:#00f5ff;color:#00f5ff;box-shadow:0 0 10px rgba(0,245,255,.3)}
        .btn-lo{font-family:'Share Tech Mono',monospace;font-size:.7rem;letter-spacing:.15em;padding:7px 15px;border:1px solid rgba(0,245,255,.3);background:transparent;color:rgba(200,230,255,.5);cursor:none;text-transform:uppercase;transition:all .2s}
        .btn-lo:hover{border-color:#00f5ff;color:#00f5ff;background:rgba(0,245,255,.05);box-shadow:0 0 8px rgba(0,245,255,.3)}
        .nx-cursor-click{animation:kCursorPop .35s ease forwards!important}
        .nx-ring-click{animation:kRingBurst .4s ease forwards!important}
        .grid-bg{position:fixed;inset:0;z-index:0;pointer-events:none;background-image:linear-gradient(rgba(0,245,255,.03) 1px,transparent 1px),linear-gradient(90deg,rgba(0,245,255,.03) 1px,transparent 1px);background-size:60px 60px}
        .scanline{position:fixed;inset:0;z-index:5000;pointer-events:none;background:repeating-linear-gradient(0deg,transparent 0,transparent 2px,rgba(0,0,0,.03) 2px,rgba(0,0,0,.03) 4px)}
        @media(max-width:768px){.nx-nav-links{display:none!important}#hero{padding:120px 20px 60px!important}.hero-cta{flex-direction:column;align-items:center}.bottom-grid{grid-template-columns:1fr!important;padding:0 20px 80px!important}}
      `;
      document.head.appendChild(style);
    }
  }, []);

  const C = { cyan: "#00f5ff", blue: "#0080ff", dark: "#050d1a", text: "#e0f4ff", dim: "rgba(200,230,255,.5)", green: "#00ff88", yellow: "#ffd700" };
  const mono = "'Share Tech Mono',monospace";
  const disp = "'Orbitron',sans-serif";
  const [loaded, setLoaded] = useState(false);
  const scrolled = false;
  const load = 34;
  const users = "4,829";
  const acts = [
    { c: "green", t: "New user registered — Priya Sharma", m: "2 min ago · signup" },
    { c: "cyan", t: "Order #4821 placed — $1,240.00", m: "5 min ago · commerce" },
    { c: "yellow", t: "Revenue milestone reached — $2.8M", m: "18 min ago · finance" },
    { c: "blue", t: "Security scan completed — no threats", m: "34 min ago · security" },
    { c: "green", t: "Automation pipeline — Batch #77", m: "1 hr ago · automation" },
  ];
  const cnt = 12;

  useEffect(() => {
    const t = window.setTimeout(() => setLoaded(true), 2200);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && e.target.classList.add("on")),
      { threshold: 0.15 }
    );
    document.querySelectorAll(".nx-reveal,.nx-rleft").forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, []);

  const useRevealRef = () => {
    const r = useRef(null);
    useEffect(() => {
      const el = r.current;
      if (!el) {
        return undefined;
      }
      const obs = new IntersectionObserver(([e]) => e.isIntersecting && el.classList.add("on"), { threshold: 0.15 });
      obs.observe(el);
      return () => obs.disconnect();
    }, []);
    return r;
  };

  const useCounterValue = (target, prefix = "", suffix = "", go = false) => {
    const [v, set] = useState(prefix + "0" + suffix);
    useEffect(() => {
      if (!go) {
        return undefined;
      }
      const t0 = performance.now();
      const tick = (now) => {
        const p = Math.min((now - t0) / 1800, 1);
        const e = 1 - Math.pow(1 - p, 3);
        set(prefix + Math.floor(e * target).toLocaleString() + suffix);
        if (p < 1) {
          requestAnimationFrame(tick);
        }
      };
      requestAnimationFrame(tick);
      return undefined;
    }, [go, prefix, suffix, target]);
    return v;
  };

  const Cursor = () => {
    const dot = useRef(null);
    const ring = useRef(null);
    const spot = useRef(null);
    const p = useRef({ mx: 0, my: 0, rx: 0, ry: 0 });
    useEffect(() => {
      const mv = (e) => {
        if (!dot.current || !spot.current) {
          return;
        }
        p.current.mx = e.clientX;
        p.current.my = e.clientY;
        dot.current.style.left = `${e.clientX}px`;
        dot.current.style.top = `${e.clientY}px`;
        spot.current.style.left = `${e.clientX}px`;
        spot.current.style.top = `${e.clientY}px`;
      };
      const dn = (e) => {
        [dot.current, ring.current].filter(Boolean).forEach((el, i) => {
          const cls = i ? "nx-ring-click" : "nx-cursor-click";
          el.classList.remove(cls);
          void el.offsetWidth;
          el.classList.add(cls);
        });
        const r = document.createElement("div");
        Object.assign(r.style, {
          position: "fixed",
          borderRadius: "50%",
          pointerEvents: "none",
          zIndex: "9997",
          width: "8px",
          height: "8px",
          border: "1.5px solid #00f5ff",
          left: `${e.clientX}px`,
          top: `${e.clientY}px`,
          transform: "translate(-50%,-50%)",
          animation: "kRipple .6s ease forwards",
        });
        document.body.appendChild(r);
        r.addEventListener("animationend", () => r.remove());
      };
      const ae = (e) => {
        if (dot.current && e.target === dot.current) {
          dot.current.classList.remove("nx-cursor-click");
        }
        if (ring.current && e.target === ring.current) {
          ring.current.classList.remove("nx-ring-click");
        }
      };
      document.addEventListener("mousemove", mv);
      document.addEventListener("mousedown", dn);
      document.addEventListener("animationend", ae);
      let raf;
      const loop = () => {
        if (!ring.current) {
          raf = requestAnimationFrame(loop);
          return;
        }
        const q = p.current;
        q.rx += (q.mx - q.rx) * 0.12;
        q.ry += (q.my - q.ry) * 0.12;
        ring.current.style.left = `${q.rx}px`;
        ring.current.style.top = `${q.ry}px`;
        raf = requestAnimationFrame(loop);
      };
      loop();
      return () => {
        document.removeEventListener("mousemove", mv);
        document.removeEventListener("mousedown", dn);
        document.removeEventListener("animationend", ae);
        cancelAnimationFrame(raf);
      };
    }, []);
    const base = { position: "fixed", borderRadius: "50%", pointerEvents: "none", transform: "translate(-50%,-50%)" };
    return (
      <>
        <div ref={dot} style={{ ...base, width: 12, height: 12, background: C.cyan, zIndex: 9999, boxShadow: "0 0 10px rgba(0,245,255,.4)", transition: "width .2s,height .2s" }} />
        <div ref={ring} style={{ ...base, width: 36, height: 36, border: "1px solid rgba(0,245,255,.5)", zIndex: 9998, transition: "width .3s,height .3s" }} />
        <div ref={spot} style={{ ...base, width: 600, height: 600, background: "radial-gradient(circle,rgba(0,245,255,.04) 0%,transparent 70%)", zIndex: 1 }} />
      </>
    );
  };

  const Divider = () => (
    <div style={{ maxWidth: 1200, margin: "0 auto", height: 1, background: "linear-gradient(90deg,transparent,rgba(0,245,255,.15),transparent)" }} />
  );

  const Navbar = () => (
    <nav style={{ position: "fixed", top: 0, left: 0, right: 0, zIndex: 100, padding: scrolled ? "12px 40px" : "18px 40px", display: "flex", alignItems: "center", justifyContent: "space-between", background: scrolled ? "rgba(5,13,26,.95)" : "rgba(5,13,26,.7)", backdropFilter: "blur(20px)", borderBottom: "1px solid rgba(0,245,255,.15)", transition: "all .3s" }}>
      <div style={{ fontFamily: disp, fontSize: "1.2rem", fontWeight: 900, letterSpacing: ".2em", color: C.cyan, textShadow: "0 0 10px rgba(0,245,255,.4)" }}>
        BOT or NOT
        <span style={{ color: C.dim, fontWeight: 400, fontSize: ".62rem", display: "block", letterSpacing: ".3em" }}>DIGITAL COMMAND CENTER</span>
      </div>
      <div className="nx-nav-links" style={{ display: "flex", gap: 28 }}>
        {[["Overview", "#hero"], ["Features", "#features"], ["Dashboard", "#dashboard"], ["Activity", "#activity"]].map(([l, h]) => (
          <a key={l} href={h} style={{ fontFamily: mono, fontSize: ".7rem", letterSpacing: ".15em", color: C.dim, textDecoration: "none", textTransform: "uppercase" }}>
            {l}
          </a>
        ))}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <div style={{ width: 8, height: 8, background: C.green, borderRadius: "50%", animation: "kBlink 2s ease infinite", boxShadow: `0 0 8px ${C.green}` }} />
        <button className="btn-lo">Logout</button>
      </div>
    </nav>
  );

  const Hero = () => {
    const go = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    const a = (d) => ({ opacity: 0, transform: "translateY(20px)", animation: `kFadeUp .8s ${d}s ease forwards` });
    return (
      <section id="hero" style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", padding: "120px 40px 60px", position: "relative", zIndex: 2, overflow: "hidden" }}>
        <div style={{ position: "absolute", width: 600, height: 600, borderRadius: "50%", filter: "blur(100px)", background: "rgba(0,128,255,.08)", top: -100, right: -200, pointerEvents: "none" }} />
        <div style={{ position: "absolute", width: 400, height: 400, borderRadius: "50%", filter: "blur(100px)", background: "rgba(0,245,255,.06)", bottom: -50, left: -100, pointerEvents: "none" }} />
        <div style={{ fontFamily: mono, fontSize: ".75rem", letterSpacing: ".4em", color: C.cyan, textTransform: "uppercase", marginBottom: 22, ...a(0.3) }}>// System Online — All Systems Operational</div>
        <h1 style={{ fontFamily: disp, fontSize: "clamp(3rem,8vw,7rem)", fontWeight: 900, lineHeight: 0.95, textTransform: "uppercase", ...a(0.5) }}>
          <span style={{ display: "block" }}>Control Your</span>
          <span style={{ display: "block", background: "linear-gradient(90deg,#00f5ff,#0080ff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", filter: "drop-shadow(0 0 28px rgba(0,245,255,.5))" }}>Business</span>
        </h1>
        <p style={{ fontSize: "1rem", letterSpacing: ".3em", color: C.dim, textTransform: "uppercase", marginTop: 22, ...a(0.7) }}>Smart · Secure · Scalable</p>
        <div className="hero-cta" style={{ display: "flex", gap: 14, marginTop: 44, ...a(0.9) }}>
          <button className="btn-p" onClick={() => go("dashboard")}>Get Started</button>
          <button className="btn-s" onClick={() => go("features")}>Explore Features</button>
        </div>
      </section>
    );
  };

  const Features = () => {
    const hr = useRevealRef();
    const items = [
      { icon: "📊", title: "Analytics Dashboard", desc: "Real-time data visualization with predictive insights.", tag: "LIVE DATA" },
      { icon: "🛡️", title: "Security System", desc: "Military-grade encryption with AI-powered threat detection.", tag: "ENCRYPTED" },
      { icon: "⚡", title: "Automation Tools", desc: "Automate workflows and let your business run itself.", tag: "AI-DRIVEN" },
      { icon: "👥", title: "User Management", desc: "Granular role-based access control for teams and sessions.", tag: "RBAC" },
    ];
    return (
      <section id="features" style={{ padding: "110px 40px", position: "relative", zIndex: 2 }}>
        <Divider />
        <div ref={hr} className="nx-reveal" style={{ textAlign: "center", margin: "60px 0 50px" }}>
          <div style={{ fontFamily: mono, fontSize: ".62rem", letterSpacing: ".4em", color: C.cyan, textTransform: "uppercase", marginBottom: 12 }}>// Capabilities</div>
          <h2 style={{ fontFamily: disp, fontSize: "clamp(1.8rem,4vw,2.6rem)", fontWeight: 700, textTransform: "uppercase", marginBottom: 10 }}>Built for <span style={{ color: C.cyan }}>Scale</span></h2>
          <p style={{ color: C.dim, fontSize: ".9rem", lineHeight: 1.7, maxWidth: 500, margin: "0 auto" }}>Every tool to run, monitor, and grow your business — unified.</p>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(250px,1fr))", gap: 18, maxWidth: 1200, margin: "0 auto" }}>
          {items.map((f, i) => (
            <div key={f.title} className={`fcard nx-reveal d${i + 1}`}>
              <div style={{ width: 46, height: 46, marginBottom: 18, display: "flex", alignItems: "center", justifyContent: "center", border: "1px solid rgba(0,245,255,.15)", background: "rgba(0,245,255,.08)", fontSize: "1.3rem", clipPath: "polygon(0 0,calc(100% - 10px) 0,100% 10px,100% 100%,10px 100%,0 calc(100% - 10px))" }}>{f.icon}</div>
              <h3 style={{ fontFamily: disp, fontSize: ".83rem", fontWeight: 700, letterSpacing: ".1em", marginBottom: 8, textTransform: "uppercase" }}>{f.title}</h3>
              <p style={{ fontSize: ".82rem", color: C.dim, lineHeight: 1.7 }}>{f.desc}</p>
              <span style={{ display: "inline-block", marginTop: 13, fontFamily: mono, fontSize: ".6rem", letterSpacing: ".2em", padding: "4px 9px", border: "1px solid rgba(0,245,255,.2)", color: C.cyan, background: "rgba(0,245,255,.05)" }}>{f.tag}</span>
            </div>
          ))}
        </div>
      </section>
    );
  };

  const MetricCard = ({ label, target, prefix = "", suffix = "", change, bar, delay }) => {
    const ref = useRef(null);
    const barRef = useRef(null);
    const [go, setGo] = useState(false);
    const val = useCounterValue(target, prefix, suffix, go);
    useEffect(() => {
      const obs = new IntersectionObserver(([e]) => {
        if (e.isIntersecting) {
          ref.current.classList.add("on");
          setGo(true);
          setTimeout(() => {
            if (barRef.current) {
              barRef.current.style.width = bar;
            }
          }, 100);
        }
      }, { threshold: 0.15 });
      obs.observe(ref.current);
      return () => obs.disconnect();
    }, [bar]);
    return (
      <div ref={ref} className={`mcard nx-reveal d${delay}`}>
        <div style={{ fontFamily: mono, fontSize: ".6rem", letterSpacing: ".2em", color: C.dim, textTransform: "uppercase", marginBottom: 10 }}>{label}</div>
        <div style={{ fontFamily: disp, fontSize: "2.2rem", fontWeight: 700, color: C.cyan, lineHeight: 1, marginBottom: 7, textShadow: "0 0 10px rgba(0,245,255,.4)" }}>{val}</div>
        <div style={{ fontFamily: mono, fontSize: ".66rem", color: C.green }}>{change}</div>
        <div style={{ marginTop: 13, height: 2, background: "rgba(255,255,255,.06)", borderRadius: 2, overflow: "hidden" }}>
          <div ref={barRef} style={{ height: "100%", background: "linear-gradient(90deg,#00f5ff,#0080ff)", width: 0, transition: "width 1.5s ease" }} />
        </div>
      </div>
    );
  };

  const Dashboard = () => {
    const metrics = [
      { label: "Total Revenue", target: 2847392, prefix: "$", suffix: "", change: "↑ +18.4% this month", bar: "78%", delay: 1 },
      { label: "Active Users", target: 48291, prefix: "", suffix: "", change: "↑ +3,201 this week", bar: "65%", delay: 2 },
      { label: "Orders Processed", target: 12048, prefix: "", suffix: "", change: "↑ +7.2% vs last period", bar: "54%", delay: 3 },
      { label: "Growth Rate", target: 34, prefix: "", suffix: "%", change: "↑ Exceeding targets", bar: "34%", delay: 4 },
    ];
    return (
      <section id="dashboard" style={{ padding: "80px 40px 100px", position: "relative", zIndex: 2 }}>
        <Divider />
        <div style={{ maxWidth: 1200, margin: "0 auto" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", margin: "50px 0 40px", flexWrap: "wrap", gap: 16 }}>
            <div>
              <div style={{ fontFamily: mono, fontSize: ".6rem", letterSpacing: ".4em", color: C.cyan, textTransform: "uppercase", marginBottom: 10 }}>// Live Metrics</div>
              <h2 style={{ fontFamily: disp, fontSize: "clamp(1.8rem,4vw,2.6rem)", fontWeight: 700, textTransform: "uppercase" }}>Business <span style={{ color: C.cyan }}>Pulse</span></h2>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontFamily: mono, fontSize: ".66rem", letterSpacing: ".15em", padding: "7px 14px", border: "1px solid rgba(0,255,136,.3)", background: "rgba(0,255,136,.05)", color: C.green }}>
              <div style={{ width: 7, height: 7, background: C.green, borderRadius: "50%", animation: "kBlink 2s ease infinite" }} /> LIVE FEED
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 14 }}>
            {metrics.map((m) => <MetricCard key={m.label} {...m} />)}
          </div>
        </div>
      </section>
    );
  };

  const ActivityPanel = () => {
    const r = useRevealRef();
    const dcol = { green: C.green, cyan: C.cyan, blue: "#0080ff", yellow: C.yellow };
    return (
      <div ref={r} className="panel nx-rleft">
        <div className="ph">
          <span style={{ fontFamily: disp, fontSize: ".7rem", fontWeight: 700, letterSpacing: ".15em", textTransform: "uppercase" }}>Activity Feed</span>
          <span style={{ fontFamily: mono, fontSize: ".6rem", color: C.dim }}>{cnt} events today</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {acts.map((a, i) => (
            <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 11 }}>
              <div style={{ width: 6, height: 6, borderRadius: "50%", marginTop: 6, flexShrink: 0, background: dcol[a.c], boxShadow: `0 0 8px ${dcol[a.c]}` }} />
              <div>
                <div style={{ fontSize: ".8rem", lineHeight: 1.4 }}>{a.t}</div>
                <span style={{ fontFamily: mono, fontSize: ".6rem", color: C.dim }}>{a.m}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const SystemPanel = () => {
    const r = useRevealRef();
    const vc = { green: C.green, cyan: C.cyan, yellow: C.yellow, "": C.cyan };
    const rows = [
      ["platform:", "running", "green"], ["security:", "high", "green"], ["encryption:", "AES-256-GCM", "green"],
      ["server_load:", `${load}%`, load > 40 ? "yellow" : "green"], ["response_time:", "12ms", "green"],
      ["uptime:", "99.97%", "green"], ["users_online:", users, "cyan"], ["region:", "ap-south-1", ""], ["mode:", "production", "green"],
    ];
    return (
      <div ref={r} className="panel nx-reveal">
        <div className="ph">
          <span style={{ fontFamily: disp, fontSize: ".7rem", fontWeight: 700, letterSpacing: ".15em", textTransform: "uppercase" }}>System Status</span>
          <span style={{ fontFamily: mono, fontSize: ".6rem", color: C.green }}>ALL SYSTEMS GO</span>
        </div>
        <div style={{ fontFamily: mono, fontSize: ".76rem", lineHeight: 2.1, color: C.cyan }}>
          {rows.map(([k, v, c]) => (
            <div key={k} style={{ display: "flex", gap: 14, borderBottom: "1px solid rgba(255,255,255,.03)", padding: "1px 0" }}>
              <span style={{ color: C.dim, minWidth: 148 }}>{k}</span>
              <span style={{ color: vc[c] }}>{v}</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div style={{ background: C.dark, color: C.text, overflowX: "hidden" }}>
      <Cursor />
      <div className="grid-bg"><div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 50% 50%,transparent 40%,#050d1a 100%)" }} /></div>
      <div className="scanline" />
      <div className={`nx-loader${loaded ? " hide" : ""}`}>
        <div style={{ fontFamily: disp, fontSize: "2.4rem", fontWeight: 900, letterSpacing: ".3em", color: C.cyan, animation: "kPulse 1.5s ease infinite" }}>BOT or NOT</div>
        <div style={{ width: 270, height: 2, background: "rgba(0,245,255,.1)", borderRadius: 2, overflow: "hidden" }}><div style={{ height: "100%", width: 0, background: C.cyan, animation: "kLoad 2s ease forwards" }} /></div>
        <div style={{ fontFamily: mono, fontSize: ".7rem", color: C.dim, letterSpacing: ".2em" }}>INITIALIZING BOT OR NOT...</div>
      </div>
      <Navbar />
      <Hero />
      <Features />
      <Dashboard />
      <Divider />
      <div id="activity" className="bottom-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18, maxWidth: 1200, margin: "0 auto", padding: "56px 40px 110px", position: "relative", zIndex: 2 }}>
        <ActivityPanel />
        <SystemPanel />
      </div>
    </div>
  );
}

function FuseParticles({ exploded }) {
  const ref = useRef();

  useFrame((_, delta) => {
    if (!ref.current) {
      return;
    }

    ref.current.rotation.y += delta * (exploded ? 2.2 : 0.25);
    ref.current.rotation.x += delta * (exploded ? 1.1 : 0.08);
  });

  return (
    <group ref={ref}>
      <Sparkles
        count={exploded ? 140 : 24}
        scale={exploded ? [8, 5, 8] : [2.4, 1.6, 2.4]}
        size={exploded ? 7 : 3}
        speed={exploded ? 1.8 : 0.25}
        position={[0, exploded ? 1.9 : 1.2, 0]}
        color={exploded ? "#ffb703" : "#7ce7ff"}
      />
    </group>
  );
}

function Wire({ config, removed, disabled, onCut }) {
  const ref = useRef();
  const geometry = useMemo(() => {
    const points = config.points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const curve = new THREE.CatmullRomCurve3(points);
    return new THREE.TubeGeometry(curve, 52, config.radius ?? 0.026, 12, false);
  }, [config.points, config.radius]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame((_, delta) => {
    if (!ref.current) {
      return;
    }

    ref.current.position.x = THREE.MathUtils.damp(ref.current.position.x, config.position[0] + (removed ? 0.18 : 0), 8, delta);
    ref.current.position.y = THREE.MathUtils.damp(ref.current.position.y, config.position[1] + (removed ? -0.12 : 0), 8, delta);
    ref.current.rotation.z = THREE.MathUtils.damp(ref.current.rotation.z, removed ? -0.36 : 0, 8, delta);
    ref.current.rotation.y = THREE.MathUtils.damp(ref.current.rotation.y, removed ? 0.3 : 0, 8, delta);
    ref.current.scale.setScalar(THREE.MathUtils.damp(ref.current.scale.x, removed ? 0.96 : 1, 8, delta));
  });

  return (
    <group
      ref={ref}
      position={config.position}
      onPointerDown={(event) => {
        event.stopPropagation();
        if (!disabled && !removed) {
          onCut(config.id);
        }
      }}
    >
      <mesh geometry={geometry} castShadow receiveShadow>
        <meshStandardMaterial
          color={config.color}
          emissive={config.color}
          emissiveIntensity={removed ? 0.08 : 0.34}
          roughness={0.54}
          metalness={0.04}
        />
      </mesh>
      <mesh position={config.leftTerminal} rotation={[0, Math.PI / 2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.03, 0.03, 0.08, 16]} />
        <meshStandardMaterial color="#cbd5e1" metalness={1} roughness={0.12} />
      </mesh>
      <mesh
        position={config.rightTerminal}
        rotation={[0, Math.PI / 2, 0]}
        castShadow
        receiveShadow
        visible={!removed}
      >
        <cylinderGeometry args={[0.03, 0.03, 0.08, 16]} />
        <meshStandardMaterial color="#cbd5e1" metalness={1} roughness={0.12} />
      </mesh>
    </group>
  );
}

function ToggleSwitch({ position, active, disabled, onToggle, accent = "#9be7ff", label }) {
  const ref = useRef();
  const SWITCH_UP_ROTATION = 0;
  const SWITCH_DOWN_ROTATION = Math.PI / 2;

  useFrame((_, delta) => {
    if (!ref.current) {
      return;
    }

    ref.current.rotation.x = THREE.MathUtils.damp(
      ref.current.rotation.x,
      active ? SWITCH_UP_ROTATION : SWITCH_DOWN_ROTATION,
      10,
      delta
    );
  });

  return (
    <group position={position}>
      <mesh position={[0, 0, 0.008]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.09, 0.09, 0.025, 24]} />
        <meshStandardMaterial color="#7b828c" metalness={1} roughness={0.18} />
      </mesh>
      <mesh position={[0, 0, 0.02]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.055, 0.065, 0.035, 24]} />
        <meshStandardMaterial color="#1f2937" metalness={0.18} roughness={0.86} />
      </mesh>
      {[
        [-0.15, 0.12, 0.018],
        [0.15, 0.12, 0.018],
        [-0.15, -0.12, 0.018],
        [0.15, -0.12, 0.018],
      ].map((screwPosition, index) => (
        <mesh key={index} position={screwPosition} rotation={[Math.PI / 2, 0, Math.PI / 4]} castShadow receiveShadow>
          <cylinderGeometry args={[0.026, 0.026, 0.018, 16]} />
          <meshStandardMaterial color="#a8afb8" metalness={1} roughness={0.2} />
        </mesh>
      ))}
        <group
          ref={ref}
          position={[0, -0.01, 0.025]}
          onPointerDown={(event) => {
            event.stopPropagation();
          if (!disabled && onToggle) {
            onToggle();
          }
        }}
        >
          <mesh position={[0, 0.02, -0.002]} castShadow receiveShadow>
            <cylinderGeometry args={[0.046, 0.05, 0.06, 20]} />
            <meshStandardMaterial color="#5b6470" metalness={0.9} roughness={0.18} />
          </mesh>
          <mesh position={[0, 0.16, 0.006]} castShadow receiveShadow>
            <cylinderGeometry args={[0.028, 0.034, 0.24, 18]} />
            <meshPhysicalMaterial color="#d9dde2" metalness={1} roughness={0.12} clearcoat={0.7} />
          </mesh>
          <mesh position={[0, 0.31, 0.012]} castShadow receiveShadow>
            <cylinderGeometry args={[0.04, 0.028, 0.12, 20]} />
            <meshPhysicalMaterial
              color={active ? "#f8fafc" : "#e5e7eb"}
            emissive={active ? accent : "#000000"}
            emissiveIntensity={active ? 0.18 : 0}
            metalness={1}
            roughness={0.14}
            clearcoat={0.85}
          />
        </mesh>
      </group>
      <Text position={[0, -0.24, 0.015]} fontSize={0.042} color={accent} anchorX="center" anchorY="middle">
        {label}
      </Text>
    </group>
  );
}

function KeypadButton({ label, position, onPress, accent = false }) {
  return (
    <group
      position={position}
      onPointerDown={(event) => {
        event.stopPropagation();
        onPress(label);
      }}
    >
      <mesh castShadow receiveShadow>
        <boxGeometry args={[0.22, 0.16, 0.08]} />
        <meshPhysicalMaterial
          color={accent ? "#94a3b8" : "#dce3ea"}
          metalness={0.9}
          roughness={0.18}
          clearcoat={0.6}
        />
      </mesh>
      <Text position={[0, 0, 0.05]} fontSize={0.08} color="#111827" anchorX="center" anchorY="middle">
        {label}
      </Text>
    </group>
  );
}

function BombAssembly({
  secondsLeft,
  switchStates,
  enteredCode,
  codeSolved,
  removedWires,
  defused,
  exploded,
  onInteract,
  onToggleSwitch,
  onKeypadPress,
  onCutWire,
  clues,
}) {
  const wireConfigs = useMemo(
    () => [
      {
        id: "w1",
        color: "#e11d48",
        position: [-1.5, 0.08, 0.68],
        leftTerminal: [-0.22, 0.5, 0.06],
        rightTerminal: [0.22, 0.5, 0.06],
        points: [
          [-0.22, 0.5, 0.02],
          [-0.12, 0.58, 0.05],
          [-0.02, 0.42, 0.07],
          [0.08, 0.58, 0.07],
          [0.16, 0.42, 0.05],
          [0.22, 0.5, 0.02],
        ],
      },
      {
        id: "w2",
        color: "#facc15",
        position: [-1.5, 0.08, 0.68],
        leftTerminal: [-0.22, 0.18, 0.06],
        rightTerminal: [0.22, 0.18, 0.06],
        points: [
          [-0.22, 0.18, 0.02],
          [-0.12, 0.28, 0.05],
          [-0.02, 0.08, 0.07],
          [0.08, 0.28, 0.07],
          [0.16, 0.08, 0.05],
          [0.22, 0.18, 0.02],
        ],
      },
      {
        id: "w3",
        color: "#e5e7eb",
        position: [-1.5, 0.08, 0.68],
        leftTerminal: [-0.22, -0.14, 0.06],
        rightTerminal: [0.22, -0.14, 0.06],
        points: [
          [-0.22, -0.14, 0.02],
          [-0.12, -0.02, 0.05],
          [-0.02, -0.24, 0.07],
          [0.08, -0.02, 0.07],
          [0.16, -0.24, 0.05],
          [0.22, -0.14, 0.02],
        ],
      },
      {
        id: "w4",
        color: "#ef4444",
        position: [-1.5, 0.08, 0.68],
        leftTerminal: [-0.22, -0.46, 0.06],
        rightTerminal: [0.22, -0.46, 0.06],
        points: [
          [-0.22, -0.46, 0.02],
          [-0.12, -0.38, 0.05],
          [-0.02, -0.54, 0.07],
          [0.08, -0.38, 0.07],
          [0.16, -0.54, 0.05],
          [0.22, -0.46, 0.02],
        ],
      },
    ],
    []
  );

  const keypadButtons = useMemo(
    () =>
      [
        ["1", "2", "3"],
        ["4", "5", "6"],
        ["7", "8", "9"],
        ["C", "0", "E"],
      ].flatMap((row, rowIndex) =>
        row.map((label, columnIndex) => ({
          label,
          position: [-0.38 + columnIndex * 0.34, 0.26 - rowIndex * 0.28, 1.47],
        }))
      ),
    []
  );

  const displayPosition = [0.62, 0.44, 1.48];
  return (
    <group position={[0, -0.5, 0]} rotation={[0.02, 0.34, 0]} onPointerDown={onInteract}>
      {[
        [-1.22, 0.78, -0.2],
        [0, 0.78, -0.2],
        [1.22, 0.78, -0.2],
        [-1.22, -0.78, -0.2],
        [0, -0.78, -0.2],
        [1.22, -0.78, -0.2],
      ].map((position, index) => (
        <mesh key={index} position={position} castShadow receiveShadow>
          <boxGeometry args={[1.12, 1.38, 1.72]} />
          <meshPhysicalMaterial color="#2a2e35" metalness={0.48} roughness={0.82} clearcoat={0.08} />
        </mesh>
      ))}
      {[
        [-1.22, 0, -0.18],
        [1.22, 0, -0.18],
      ].map((position, index) => (
        <mesh key={`strap-v-${index}`} position={position} castShadow receiveShadow>
          <boxGeometry args={[0.34, 2.95, 1.84]} />
          <meshStandardMaterial color="#d7c74a" roughness={0.74} metalness={0.12} />
        </mesh>
      ))}
      {[
        [-1.22, 1.54, -0.18],
        [1.22, 1.54, -0.18],
      ].map((position, index) => (
        <mesh key={`strap-top-${index}`} position={position} castShadow receiveShadow>
          <boxGeometry args={[1.12, 0.2, 1.84]} />
          <meshStandardMaterial color="#e0d05a" roughness={0.68} metalness={0.1} />
        </mesh>
      ))}

      <mesh position={[0.18, 0.04, 1.04]} castShadow receiveShadow>
        <boxGeometry args={[3.18, 1.76, 0.74]} />
        <meshPhysicalMaterial color="#545b64" metalness={0.92} roughness={0.32} clearcoat={0.3} />
      </mesh>
      <mesh position={[0.18, 0.04, 1.42]} castShadow receiveShadow>
        <boxGeometry args={[3.0, 1.58, 0.06]} />
        <meshStandardMaterial color="#161b22" roughness={0.88} metalness={0.14} />
      </mesh>
      {[
        [-1.24, 0.72, 1.45],
        [1.6, 0.72, 1.45],
        [-1.24, -0.64, 1.45],
        [1.6, -0.64, 1.45],
      ].map((position, index) => (
        <mesh key={index} position={position} rotation={[0, 0, Math.PI / 4]} castShadow receiveShadow>
          <cylinderGeometry args={[0.055, 0.055, 0.05, 18]} />
          <meshStandardMaterial color="#cdd5df" metalness={1} roughness={0.16} />
        </mesh>
      ))}

      <pointLight position={[0.5, 2.4, 4.1]} intensity={switchStates.arm ? 18 : 5} distance={9} color="#ffd166" />
      <spotLight position={[2.8, 4.8, 5.6]} intensity={46} angle={0.36} penumbra={0.7} distance={18} color="#fff7ed" castShadow />

      <mesh position={[1.06, 0.1, 1.46]} castShadow receiveShadow>
        <boxGeometry args={[0.34, 0.56, 0.08]} />
        <meshStandardMaterial color="#891f1f" emissive="#ef4444" emissiveIntensity={switchStates.arm ? 0.25 : 0.08} />
      </mesh>
      <mesh position={[1.5, 0.1, 1.46]} castShadow receiveShadow>
        <boxGeometry args={[0.34, 0.56, 0.08]} />
        <meshStandardMaterial
          color="#314739"
          emissive={codeSolved ? "#86efac" : "#1f3b2b"}
          emissiveIntensity={codeSolved ? 0.9 : 0.12}
        />
      </mesh>

      <mesh position={[0.62, 1.02, 1.365]} castShadow receiveShadow>
        <boxGeometry args={[1.9, 0.66, 0.12]} />
        <meshPhysicalMaterial color="#c4c8cd" metalness={1} roughness={0.18} clearcoat={0.28} />
      </mesh>
      <mesh position={[0.62, 1.02, 1.33]} castShadow receiveShadow>
        <boxGeometry args={[1.74, 0.5, 0.08]} />
        <meshStandardMaterial color="#3a4047" roughness={0.7} metalness={0.24} />
      </mesh>
      {[
        [-0.14, 1.24, 1.425],
        [1.38, 1.24, 1.425],
        [-0.14, 0.8, 1.425],
        [1.38, 0.8, 1.425],
      ].map((position, index) => (
        <mesh key={`switch-plate-screw-${index}`} position={position} rotation={[0, 0, Math.PI / 4]} castShadow receiveShadow>
          <cylinderGeometry args={[0.042, 0.042, 0.022, 18]} />
          <meshStandardMaterial color="#7c838d" metalness={1} roughness={0.22} />
        </mesh>
      ))}

      <mesh position={displayPosition} castShadow receiveShadow>
        <boxGeometry args={[0.58, 0.56, 0.08]} />
        <meshStandardMaterial color="#11161d" metalness={0.4} roughness={0.6} />
      </mesh>
      <mesh position={[displayPosition[0], displayPosition[1], displayPosition[2] + 0.04]} castShadow receiveShadow>
        <boxGeometry args={[0.48, 0.4, 0.04]} />
        <meshStandardMaterial
          color={defused ? "#0f2f1f" : "#290d12"}
          emissive={defused ? "#86efac" : exploded ? "#fb7185" : "#ff5c5c"}
          emissiveIntensity={switchStates.arm || defused || exploded ? 1.65 : 0.55}
          roughness={0.18}
          metalness={0.08}
        />
      </mesh>
      <Text position={[displayPosition[0], displayPosition[1] + 0.05, displayPosition[2] + 0.08]} fontSize={0.13} color={defused ? "#86efac" : exploded ? "#fda4af" : "#ff6b6b"} anchorX="center" anchorY="middle">
        {defused ? "LOGIN OK" : exploded ? "00:00" : formatCountdown(secondsLeft)}
      </Text>
      <Text position={[displayPosition[0], displayPosition[1] - 0.1, displayPosition[2] + 0.08]} fontSize={0.08} color={codeSolved ? "#86efac" : "#fca5a5"} anchorX="center" anchorY="middle">
        {codeSolved ? `CODE ${clues.correctCode}` : enteredCode || "__"}
      </Text>

      <mesh position={[-0.38, -0.16, 1.46]} castShadow receiveShadow>
        <boxGeometry args={[1.42, 1.34, 0.08]} />
        <meshStandardMaterial color="#141a21" roughness={0.84} metalness={0.18} />
      </mesh>
      {keypadButtons.map((button) => (
        <KeypadButton
          key={button.label}
          label={button.label}
          position={button.position}
          accent={button.label === "C" || button.label === "E"}
          onPress={onKeypadPress}
        />
      ))}

      {SWITCH_LAYOUT.map((item) => (
        <ToggleSwitch
          key={item.key}
          position={item.position}
          active={switchStates[item.key]}
          disabled={defused || exploded}
          onToggle={() => onToggleSwitch(item.key)}
          accent={item.accent}
          label={item.label}
        />
      ))}

      <group position={[-1.5, 0.08, 0.64]} rotation={[0, 0.08, 0]}>
        <mesh position={[0, 0, -0.08]} castShadow receiveShadow>
          <boxGeometry args={[0.72, 1.5, 0.16]} />
          <meshPhysicalMaterial color="#97a3af" metalness={0.9} roughness={0.28} clearcoat={0.25} />
        </mesh>
        <mesh position={[0, 0, 0.02]} castShadow receiveShadow>
          <boxGeometry args={[0.56, 1.3, 0.04]} />
          <meshStandardMaterial color="#8b96a3" roughness={0.7} metalness={0.08} />
        </mesh>
        <mesh position={[-0.3, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.05, 1.18, 0.1]} />
          <meshStandardMaterial color="#111827" roughness={0.84} metalness={0.1} />
        </mesh>
        <mesh position={[0.3, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.05, 1.18, 0.1]} />
          <meshStandardMaterial color="#111827" roughness={0.84} metalness={0.1} />
        </mesh>
        {[-0.5, -0.18, 0.14, 0.46].map((y, index) => (
          <mesh key={`terminal-left-${index}`} position={[-0.22, y, 0.05]} castShadow receiveShadow>
            <boxGeometry args={[0.1, 0.05, 0.08]} />
            <meshStandardMaterial color="#0f172a" roughness={0.82} metalness={0.16} />
          </mesh>
        ))}
        {[-0.5, -0.18, 0.14, 0.46].map((y, index) => (
          <mesh key={`terminal-right-${index}`} position={[0.22, y, 0.05]} castShadow receiveShadow>
            <boxGeometry args={[0.1, 0.05, 0.08]} />
            <meshStandardMaterial color="#0f172a" roughness={0.82} metalness={0.16} />
          </mesh>
        ))}
      </group>

      {wireConfigs.map((wire) => (
        <Wire key={wire.id} config={wire} removed={removedWires.includes(wire.id)} disabled={defused || exploded} onCut={onCutWire} />
      ))}

      <mesh position={[0, -1.57, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[6.5, 6.5]} />
        <shadowMaterial opacity={0.18} />
      </mesh>

      <FuseParticles exploded={exploded} />
      <ContactShadows position={[0, -1.62, 0]} scale={10} blur={2.5} opacity={0.5} />
    </group>
  );
}

function BombScene(props) {
  return (
    <Canvas camera={{ position: [0, 1.8, 8], fov: 34 }} shadows>
      <color attach="background" args={["#07111f"]} />
      <fog attach="fog" args={["#07111f", 9, 18]} />
      <ambientLight intensity={0.7} color="#8fb8ff" />
      <directionalLight position={[5, 7, 4]} intensity={1.6} color="#ffffff" castShadow />
      <Environment preset="warehouse" />
      <Suspense
        fallback={
          <Html center>
            <div className="loading-badge">Arming the training bomb...</div>
          </Html>
        }
      >
        <BombAssembly {...props} />
      </Suspense>
      <OrbitControls enablePan={false} minDistance={6.6} maxDistance={10} minPolarAngle={0.9} maxPolarAngle={1.45} />
    </Canvas>
  );
}

export default function App() {
  const [screen, setScreen] = useState("home");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [registerName, setRegisterName] = useState("");
  const [registerEmail, setRegisterEmail] = useState("");
  const [registerPassword, setRegisterPassword] = useState("");
  const [registerPhone, setRegisterPhone] = useState("0000000000");
  const [advancedTilt, setAdvancedTilt] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [registerLoading, setRegisterLoading] = useState(false);
  const [registerError, setRegisterError] = useState("");
  const [registerMessage, setRegisterMessage] = useState("");
  const [clues, setClues] = useState(() => createNextPuzzle());
  const [switchStates, setSwitchStates] = useState({
    arm: false,
    vent: true,
    relay: false,
  });
  const [removedWires, setRemovedWires] = useState([]);
  const [enteredCode, setEnteredCode] = useState("");
  const [codeSolved, setCodeSolved] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(INITIAL_TIME);
  const [timerRate, setTimerRate] = useState(1);
  const [defused, setDefused] = useState(false);
  const [exploded, setExploded] = useState(false);
  const audioRef = useRef(null);

  if (!audioRef.current) {
    audioRef.current = createAudioEngine();
  }

  const switchSolved = useMemo(
    () => Object.entries(clues.requiredSwitches).every(([key, value]) => switchStates[key] === value),
    [clues.requiredSwitches, switchStates]
  );

  useEffect(() => {
    if (screen !== "bomb" || defused || exploded) {
      return undefined;
    }

    const intervalId = window.setInterval(() => {
      setSecondsLeft((current) => {
        const next = Math.max(0, current - 1);
        if (next === 0) {
          setExploded(true);
        }
        return next;
      });
    }, 1000 / timerRate);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [screen, defused, exploded, timerRate]);

  useEffect(() => {
    if (screen === "bomb" && !defused && !exploded) {
      audioRef.current.tick();
    }
  }, [screen, secondsLeft, defused, exploded]);

  useEffect(() => {
    if (switchSolved && codeSolved && removedWires.includes(clues.safeWire) && !exploded) {
      setDefused(true);
      audioRef.current.success();
    }
  }, [switchSolved, codeSolved, removedWires, exploded, clues.safeWire]);

  useEffect(() => {
    if (exploded) {
      audioRef.current.fail();
    }
  }, [exploded]);

  const handleInteract = () => {
    audioRef.current.unlock();
  };

  const resetBombState = (nextPuzzle = createNextPuzzle(clues)) => {
    setClues(nextPuzzle);
    setSwitchStates({
      arm: false,
      vent: true,
      relay: false,
    });
    setRemovedWires([]);
    setEnteredCode("");
    setCodeSolved(false);
    setSecondsLeft(INITIAL_TIME);
    setTimerRate(1);
    setDefused(false);
    setExploded(false);
  };

  const openBombScreen = () => {
    setAuthError("");
    setAuthMessage("");
    resetBombState(createNextPuzzle(clues));
    setScreen("bomb");
  };

  const completeRegistration = async () => {
    setRegisterError("");
    setRegisterMessage("");

    if (!registerName.trim() || !registerEmail.trim() || !registerPassword.trim()) {
      setRegisterError("Fill username, email, and password before registering.");
      return;
    }

    setRegisterLoading(true);
    await new Promise((resolve) => window.setTimeout(resolve, 350));
    setRegisterLoading(false);

    setRegisterName("");
    setRegisterEmail("");
    setRegisterPassword("");
    setRegisterPhone("0000000000");
    setAdvancedTilt(false);
    setRegisterMessage("Demo mode active. Use one of the built-in accounts on the login screen.");
    setScreen("home");
  };

  const handleLocalLogin = async () => {
    setAuthError("");
    setAuthMessage("");

    const identity = username.trim();
    if (!identity || !password) {
      setAuthError("Enter your username or email and password.");
      return;
    }

    setAuthLoading(true);
    await new Promise((resolve) => window.setTimeout(resolve, 250));
    const matchedUser = DEMO_CREDENTIALS.find(
      (user) =>
        (user.username.toLowerCase() === identity.toLowerCase() || user.email.toLowerCase() === identity.toLowerCase()) &&
        user.password === password
    );
    setAuthLoading(false);

    if (!matchedUser) {
      setAuthError("Invalid credentials. Use one of the built-in demo accounts.");
      return;
    }

    setAuthMessage(`Authenticated as ${matchedUser.username}. Bomb check unlocked.`);
    openBombScreen();
  };

  const handleToggleSwitch = (key) => {
    handleInteract();
    audioRef.current.click();

    setSwitchStates((current) => {
      const next = { ...current, [key]: !current[key] };
      const nextSolved = Object.entries(clues.requiredSwitches).every(([requiredKey, value]) => next[requiredKey] === value);
      setTimerRate((rate) => {
        if (nextSolved) {
          return Math.max(0.7, rate - 0.2);
        }
        return Math.min(2.6, rate + 0.18);
      });
      return next;
    });
  };

  const handleKeypadPress = (label) => {
    if (defused || exploded) {
      return;
    }

    handleInteract();
    audioRef.current.keypad();

    if (label === "C") {
      setEnteredCode("");
      return;
    }

    if (label === "E") {
      if (enteredCode === clues.correctCode && switchSolved) {
        setCodeSolved(true);
        setSecondsLeft((current) => Math.min(INITIAL_TIME, current + 10));
        setTimerRate((current) => Math.max(0.65, current - 0.15));
        audioRef.current.success();
      } else {
        setEnteredCode("");
        setSecondsLeft((current) => Math.max(0, current - 6));
        setTimerRate((current) => Math.min(3, current + 0.35));
        audioRef.current.spark();
      }
      return;
    }

    if (label >= "0" && label <= "9") {
      setEnteredCode((current) => `${current}${label}`.slice(-4));
    }
  };

  const handleCutWire = (wireId) => {
    if (removedWires.includes(wireId)) {
      return;
    }

    handleInteract();
    setRemovedWires((current) => [...current, wireId]);
    audioRef.current.click();

    if (wireId === clues.safeWire) {
      setSecondsLeft((current) => Math.min(INITIAL_TIME, current + 5));
      return;
    }

    setTimerRate((current) => Math.min(3, current + 0.45));
    setSecondsLeft((current) => Math.max(0, current - 8));
    audioRef.current.spark();
  };

  const resetGame = () => {
    resetBombState();
  };

  if (screen === "home") {
    return <HomeScreen onOpenLogin={() => setScreen("login")} onOpenRegister={() => setScreen("register")} />;
  }

  if (screen === "login") {
    return (
      <LoginPortal
        username={username}
        password={password}
        authMessage={authMessage}
        authError={authError}
        authLoading={authLoading}
        onUsernameChange={setUsername}
        onPasswordChange={setPassword}
        onSubmit={handleLocalLogin}
        onBack={() => {
          setAuthError("");
          setAuthMessage("");
          setScreen("home");
        }}
        onCreateAccount={() => {
          setAuthError("");
          setAuthMessage("");
          setScreen("register");
        }}
      />
    );
  }

  if (screen === "register") {
    return (
      <RegistrationPortal
        registerName={registerName}
        registerEmail={registerEmail}
        registerPassword={registerPassword}
        registerPhone={registerPhone}
        advancedTilt={advancedTilt}
        registerMessage={registerMessage}
        registerError={registerError}
        registerLoading={registerLoading}
        onNameChange={setRegisterName}
        onEmailChange={setRegisterEmail}
        onPasswordChange={setRegisterPassword}
        onPhoneChange={setRegisterPhone}
        onAdvancedTiltChange={setAdvancedTilt}
        onSubmit={completeRegistration}
        onBack={() => {
          setRegisterError("");
          setRegisterMessage("");
          setScreen("home");
        }}
      />
    );
  }

  if (screen === "dashboard") {
    return <BotOrNotDashboard />;
  }

  return (
    <main className={`login-bomb-app ${exploded ? "screen-shake" : ""}`}>
      <div className="backdrop-grid" />
      <StatusPanel
        secondsLeft={secondsLeft}
        switchStates={switchStates}
        enteredCode={enteredCode}
        codeSolved={codeSolved}
        removedWires={removedWires}
        timerRate={timerRate}
        defused={defused}
        exploded={exploded}
        clues={clues}
      />

      <section className="scene-shell" aria-label="3D bomb login scene">
        <BombScene
          secondsLeft={secondsLeft}
          switchStates={switchStates}
          enteredCode={enteredCode}
          codeSolved={codeSolved}
          removedWires={removedWires}
          defused={defused}
          exploded={exploded}
          onInteract={handleInteract}
          onToggleSwitch={handleToggleSwitch}
          onKeypadPress={handleKeypadPress}
          onCutWire={handleCutWire}
          clues={clues}
        />
      </section>

      <OverlayScreen defused={defused} exploded={exploded} onReset={resetGame} onContinue={() => setScreen("dashboard")} />
    </main>
  );
}
