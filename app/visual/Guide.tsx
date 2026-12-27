"use client";

import { useEffect, useRef, useState } from "react";
import { chapterFor, type ChapterId } from "./chapters";
import { Scytale, Vigenere, Rotor } from "./Classical";
import { Caesar, Curve, Signature } from "./Foundations";
import { Xor, Aes, Hash } from "./Blocks";
import { Exchange, Rsa, Kem } from "./PublicKey";

const scenes = {
  scytale: Scytale, caesar: Caesar, vigenere: Vigenere, rotor: Rotor,
  xor: Xor, dh: Exchange, rsa: Rsa, curve: Curve,
  aes: Aes, hash: Hash, signature: Signature, kem: Kem,
};

export default function Guide({ id, back }: { id: ChapterId; back: () => void }) {
  const [step, setStep] = useState(0);
  const steps = chapterFor(id).steps;
  const last = steps.length - 1;
  const Scene = scenes[id];
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const rail = strip.current;
    const item = rail?.querySelector<HTMLElement>("[aria-current]");
    if (item && rail) rail.scrollLeft = item.offsetLeft + (item.clientWidth - rail.clientWidth) / 2;
  }, [step]);

  return <div className="visual-guide" data-step={step}>
    <div className="visual-steps" ref={strip} role="group" aria-label="选择讲解步骤">
      {steps.map((label,i) => <button key={label} aria-current={i === step ? "step" : undefined}
        onClick={() => setStep(i)}><span>{i + 1}</span>{label}</button>)}
    </div>
    <div className="visual-drawing">
      <Scene step={step} />
    </div>
    <div className="visual-guide-controls">
      <button className="hands-quiet" onClick={() => setStep(step - 1)} disabled={!step}>上一步</button>
      <span aria-live="polite">{step + 1} / {steps.length}　{steps[step]}</span>
      {step === last
        ? <button className="hands-action" onClick={back}>动手试试</button>
        : <button className="hands-action" onClick={() => setStep(step + 1)}>下一步</button>}
    </div>
  </div>;
}
