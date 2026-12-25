import { useEffect, useId, useRef, useState, type Ref } from "react";
import "./RowMenu.css";

export interface RowMenuItem {
  id: string;
  label: string;
  onSelect: () => void;
  disabled?: boolean;
  reason?: string;
}

export default function RowMenu({ label, items, buttonRef, disabled }: {
  label: string;
  items: readonly RowMenuItem[];
  buttonRef?: Ref<HTMLButtonElement>;
  disabled?: boolean;
}) {
  const [active, setActive] = useState<number | null>(null);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLUListElement>(null);
  const close = () => setActive(null);
  const focusButton = () => root.current?.querySelector("button")?.focus();

  useEffect(() => {
    if (active !== null) menu.current?.querySelectorAll<HTMLButtonElement>("button")[active]?.focus();
  }, [active]);

  return (
    <div className="row-menu" ref={root} onBlur={(e) => {
      if (!e.currentTarget.contains(e.relatedTarget)) close();
    }}>
      <button type="button" ref={buttonRef} className="btn-ghost" id={`${id}-button`}
        aria-label={label} aria-haspopup="menu" aria-expanded={active !== null}
        aria-controls={active !== null ? id : undefined} disabled={disabled || items.length === 0}
        onClick={() => setActive(active === null ? 0 : null)} onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setActive(e.key === "ArrowDown" ? 0 : items.length - 1);
          }
        }}>⋯</button>
      {active !== null && (
        <ul role="menu" ref={menu} className="row-menu-items" id={id} aria-labelledby={`${id}-button`}
          onKeyDown={(e) => {
            switch (e.key) {
              case "Escape": e.stopPropagation(); close(); focusButton(); break;
              case "ArrowUp": e.preventDefault(); setActive((active + items.length - 1) % items.length); break;
              case "ArrowDown": e.preventDefault(); setActive((active + 1) % items.length); break;
              case "Home": e.preventDefault(); setActive(0); break;
              case "End": e.preventDefault(); setActive(items.length - 1); break;
            }
          }}>
          {items.map((item, index) => (
            <li role="none" key={item.id}>
              <button type="button" role="menuitem" tabIndex={-1} aria-disabled={item.disabled || undefined}
                aria-describedby={item.reason ? `${id}-reason-${index}` : undefined}
                onClick={() => {
                  if (item.disabled) return;
                  close();
                  focusButton();
                  item.onSelect();
                }}>{item.label}</button>
              {item.reason && <span className="row-menu-reason" id={`${id}-reason-${index}`}>{item.reason}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
