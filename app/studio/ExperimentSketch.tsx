// Small marginal illustrations for the three experiments.
const drawings = {
  "ml-kem": <>
    <path d="M20 25C14 23 12 17 15 12s9-7 14-3c4 3 4 10 1 13s-6 4-10 3Z" />
    <ellipse cx="23" cy="16" rx="5.1" ry="4.8"/>
    <path d="M18 24 4 38l-.5 4 5-.3 2-2-1-2.5 2.5-2.4 2 1.6 2.4-2.3-2-2.2L21 25M5 40l14-15M29 9l2 2M17 17l2 4m7-11 3 5"/>
    <path d="m30 20 7 8-1 2 2 2 1.5-1 3 3-3.5 3.5-12-14M31 24l10 11M27 22l-3-4M25 15c9-5 13-3 12 1-1 2-4 3-6 3"/>
  </>,
  "ml-dsa": <>
    <path d="M7 39 12 20l11-3 8 8-4 10Z M8 38l10-10m0 0a2 2 0 1 1 3-3 2 2 0 1 1-3 3Z"/>
    <path d="m12 21 7-1m-6 3 4-1m-5 3 3-1m10 9-9 2m7-4-4 2M22 16l3-3 10 10-3 3zM26 14 34 4l9 9-9 9M28 16l9-9m-6 12 9-9m-7 10 8-9M6 40l-2 2"/>
    <path d="M11 42c9-1 9-3 14-3 3 0-1 4 1 4 2 0 6-5 7-4s-1 3 8 1" />
  </>,
  "slh-dsa": <>
    <path d="m9 8 24-3 6 5 3 23-29 4zM33 5l1 6 5-1M10 16l-4 1 4 23 27-3 .2-3M7 23l-3 1 3 19 25-3v-2"/>
    <path d="m15 15 9-1m-9 5 19-2m-18 6 16-2m-15 6 7-.8m-7 4.8 4-.5m5-.5 1-3 2 3 2-4 2 3 4-1"/>
  </>,
};
export default function ExperimentSketch({ id }: { id: keyof typeof drawings }) {
  return (
    <svg width="44" height="44" viewBox="0 0 48 48" fill="none" stroke="currentColor"
      strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      {drawings[id]}
    </svg>
  );
}
