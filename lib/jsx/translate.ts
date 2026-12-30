import { createElement, type ElementType, type ReactNode } from "react";
import { Say } from "@/components/language";
import { HINDI } from "@/lib/hindi";

// Elements that can only hold plain text.
const PLAIN = new Set<unknown>(["option", "title", "style", "script", "textarea", Say]);

function label(child: unknown): unknown {
  if (typeof child !== "string") return child;
  const text = child.trim();
  if (!text || !Object.hasOwn(HINDI, text)) return child;
  const at = child.indexOf(text);
  const say = createElement(Say, { text, key: `say-${text}` });
  return at || text.length < child.length ? [child.slice(0, at), say, child.slice(at + text.length)] : say;
}

/** Props with every label that has a translation wrapped, so components can be written in plain English. */
export function translated<P>(type: ElementType, props: P): P {
  const children = (props as { children?: ReactNode } | null)?.children;
  if (children === undefined || PLAIN.has(type)) return props;
  const next = Array.isArray(children) ? children.map(label) : label(children);
  return Array.isArray(children) && (next as unknown[]).every((item, i) => item === children[i]) ? props : { ...props, children: next };
}
