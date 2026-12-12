import Link from 'next/link'

export default function ProgressLink() {
  return (
    <Link className="fl-progress-link" href="/progress">
      <svg width="32" height="28" viewBox="0 0 36 30" fill="none" aria-hidden="true"
        stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3.7 3.8Q3.1 15 3.8 26.3Q19 25.7 33 26.1" strokeWidth="1.65"/>
        <path d="M7 22.7Q14 22 18.5 15.3T29 4.6" stroke="#ffce37" strokeWidth="5" opacity=".65"/>
        <path d="M4 23.4l4.2-.3.1-1.6 3.7-.2.1-2 2.9-.2.1-2.7 2.6-.2.1-3.1 2.1-.1.1-3.3 2.2-.2.2-3.7 2-.3.1-2.9L25 23l2.4-.2.2-3.9 2.1-.1.1-4.6 2-.2.2-5.4"
          strokeWidth="1.7"/>
      </svg>
      <span>My progress</span>
    </Link>
  )
}
