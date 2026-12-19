// Responsibility: the yearlyy wordmark. Drawn as shapes, so it needs no font. The dark letters
// use the current text colour, so it also works on dark surfaces. Set the height via className.
import { APP_NAME } from "@/lib/constants";

function LetterY({ x }: { x: number }) {
  return (
    <g transform={`translate(${x})`}>
      <path fill="currentColor" d="M0 32h14.3L37.5 82H23.2zM44.4 32h14.1L37.7 82H23.6z" />
      <path stroke="currentColor" strokeWidth={13} d="M35 71.5 24 98Q21 105 14 105H6" />
    </g>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <svg role="img" aria-label={APP_NAME} viewBox="0 0 392 112" fill="none" className={className}>
      <LetterY x={0} />
      <path stroke="currentColor" strokeWidth={13} d="M65.5 59.5H105A20.5 20.5 0 1 0 99 73" />
      <path
        stroke="rgb(var(--color-primary))"
        strokeWidth={12}
        d="M166 50C157 34 125 34 124 61C123 84 152 85 164 57M170 32 163 66C160 82 174 84 182 70L192 49M199 32 189 70C184 92 190 106 208 104M191 62C196 44 205 36 219 41"
      />
      <path stroke="currentColor" strokeWidth={13} d="M235 8V85" />
      <LetterY x={250} />
      <LetterY x={312} />
      <circle cx={382} cy={78.5} r={6.5} fill="#FF8A1F" />
    </svg>
  );
}
