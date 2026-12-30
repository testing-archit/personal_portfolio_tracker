import type { ElementType, Key } from "react";
import { Fragment, jsx as one, jsxs as many } from "react/jsx-runtime";
import { translated } from "./translate";

export type { JSX } from "react/jsx-runtime";
export { Fragment };
export const jsx = (type: ElementType, props: unknown, key?: Key) => one(type, translated(type, props), key);
export const jsxs = (type: ElementType, props: unknown, key?: Key) => many(type, translated(type, props), key);
