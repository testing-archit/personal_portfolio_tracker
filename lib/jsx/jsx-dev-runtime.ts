import type { ElementType, Key } from "react";
import { Fragment, jsxDEV as dev, type JSXSource } from "react/jsx-dev-runtime";
import { translated } from "./translate";

export type { JSX } from "react/jsx-dev-runtime";
export { Fragment };
export const jsxDEV = (type: ElementType, props: unknown, key: Key | undefined, isStatic: boolean, source?: JSXSource, self?: unknown) => dev(type, translated(type, props), key, isStatic, source, self);
