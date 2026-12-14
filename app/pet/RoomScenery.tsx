import type { RoomId } from "./state";
import styles from "./pet.module.css";

// Keep the centre clear for Puff. The two edges are small paper cutouts that
// scale with the stage instead of stretching across a wide or narrow screen.
export default function RoomScenery({ room }: { room: RoomId }) {
  return (
    <div className={styles.scenery} aria-hidden="true">
      <svg viewBox="0 0 120 150" focusable="false">
        {room === "meadow" && <>
          <path d="M26 125Q45 64 26 27M36 110Q49 72 79 66M32 108Q14 107 10 89Q32 88 32 108M38 84Q39 55 62 45Q66 64 38 84" stroke="#518779" fill="#74ab89" strokeWidth="3" />
          {[[26, 27], [79, 66]].map(([x, y]) => (
            <g key={x} transform={`translate(${x} ${y})`}>
              {[0, 72, 144, 216, 288].map(angle => <ellipse key={angle} cy="-12" rx="8" ry="12" fill="#fff9e9" transform={`rotate(${angle})`} />)}
              <circle r="9" fill="#f2b562" />
            </g>
          ))}
        </>}
        {room === "tide" && <>
          <path d="M9 106q18-10 34 0t48 0m-64 17q13-5 26 0t23 0" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
          <g transform="rotate(-15 53 73)" stroke="#b37385" strokeWidth="2" strokeLinejoin="round">
            <path d="M44 98Q-17 56 17 53Q13 38 29 41Q31 23 45 30Q55 17 65 31Q83 29 81 48Q103 57 59 98Z" fill="#ffcfbb" />
            <path d="M17 53L50 96L29 41M45 30L52 96L65 31M81 48L55 97" fill="none" opacity=".65"/>
            <circle cx="48" cy="79" r="11" fill="#fffcf2" stroke="#e7b6b0" />
          </g>
        </>}
        {room === "ember" && <>
          <path d="M-7 38Q17 13 34 37C44 35 54 42 55 49H-7Z" fill="#fff1e4" />
          <path d="M-3 100Q8 68 27 78C32 34 90 44 87 82Q107 79 111 100Z" fill="#fff6e7" />
          <path d="M11 107h53M42 117h55" fill="none" stroke="#ec885a" strokeWidth="3" strokeLinecap="round" />
        </>}
        {room === "night" && <>
          <circle cx="49" cy="70" r="46" fill="#ffdf91" opacity=".16"/>
          <path d="M49 43V25m0 68v21m-9 0h18M30 44h38l-5 47H36Z" fill="#ffe799" stroke="#3f345c" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round"/>
          <path d="M22 45L49 21l27 24Z" fill="#aa98cb" stroke="#3f345c" strokeWidth="3" strokeLinejoin="round"/>
          <path d="M49 53l3 10 10 3-10 3-3 10-3-10-10-3 10-3Z" fill="white"/>
        </>}
      </svg>
    </div>
  );
}
