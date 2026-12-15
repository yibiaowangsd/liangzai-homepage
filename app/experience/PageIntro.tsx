import type { ReactNode } from "react";
import "./page-intro.css";

type Props = {
  title: string;
  back?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
};

export default function PageIntro({ title, back, meta, actions, children }: Props) {
  return (
    <header className="reading-intro">
      {back && <div className="reading-back">{back}</div>}
      <div className="reading-title">
        <h1>{title}</h1>
        {actions && <div className="reading-actions">{actions}</div>}
      </div>
      {children}
      {meta && <div className="reading-meta">{meta}</div>}
    </header>
  );
}
