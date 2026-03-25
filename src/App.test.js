import { act, render, screen } from "@testing-library/react";
import App from "./App";

jest.mock("@react-three/fiber", () => ({
  Canvas: () => <div data-testid="mock-canvas" />,
  useFrame: jest.fn(),
}));

jest.mock("@react-three/drei", () => {
  return {
    ContactShadows: () => null,
    Environment: () => null,
    Html: ({ children }) => <div>{children}</div>,
    OrbitControls: () => null,
    Sparkles: () => null,
    Text: ({ children }) => <div>{children}</div>,
  };
});

beforeEach(() => {
  jest.useFakeTimers();

  class MockAudioContext {
    constructor() {
      this.currentTime = 0;
      this.state = "running";
      this.destination = {};
    }

    resume() {
      return Promise.resolve();
    }

    createOscillator() {
      return {
        type: "sine",
        frequency: {
          setValueAtTime: jest.fn(),
        },
        connect: jest.fn(),
        start: jest.fn(),
        stop: jest.fn(),
      };
    }

    createGain() {
      return {
        gain: {
          setValueAtTime: jest.fn(),
          exponentialRampToValueAtTime: jest.fn(),
        },
        connect: jest.fn(),
      };
    }
  }

  window.AudioContext = MockAudioContext;
});

afterEach(() => {
  jest.runOnlyPendingTimers();
  jest.useRealTimers();
});

test("renders the bomb diffuser instructions", () => {
  render(<App />);

  expect(screen.getByText(/login bomb diffuser/i)).toBeInTheDocument();
  expect(screen.getByText(/set the switch bank/i)).toBeInTheDocument();
  expect(screen.getByText(/type the code/i)).toBeInTheDocument();
  expect(screen.getByLabelText(/3d bomb login scene/i)).toBeInTheDocument();
});

test("shows the explosion overlay when the timer runs out", () => {
  render(<App />);

  act(() => {
    jest.advanceTimersByTime(86000);
  });

  expect(screen.getByText(/the bomb exploded into office confetti/i)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
});
