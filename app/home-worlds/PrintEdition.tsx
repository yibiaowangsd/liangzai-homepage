"use client";

export default function PrintEdition() {
  return <button type="button" className="paper-print" onClick={() => window.print()}>打印本期小报</button>;
}
