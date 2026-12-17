import React, { ReactNode } from "react";

const HEADING = /^h([1-6])$/;

/**
 * New level of each heading, in document order, given the levels the CMS
 * wrote: the first heading lands on `start`, a deeper one is exactly one
 * level below its parent heading (no skipped level), a shallower one returns
 * to its ancestor's level, and nothing goes past h6. With `start` of 2 the
 * result is never an h1 and never skips a level.
 */
export function remapHeadingLevels(
    levels: readonly number[],
    start: number
): number[] {
    const stack: number[] = [];
    return levels.map((level) => {
        while (stack.length > 0 && stack[stack.length - 1] >= level) {
            stack.pop();
        }
        stack.push(level);
        return Math.min(6, start + stack.length - 1);
    });
}

function visit(
    node: ReactNode,
    fn: (element: React.ReactElement) => ReactNode
): ReactNode {
    return React.Children.map(node, (child) => {
        if (!React.isValidElement(child)) return child;
        const element = child as React.ReactElement<{ children?: ReactNode }>;
        const children = element.props.children;
        const inner = children === undefined ? undefined : visit(children, fn);
        return fn(
            inner === undefined
                ? element
                : React.cloneElement(element, undefined, inner)
        );
    });
}

/** Rewrites the `h1`..`h6` elements of a compiled Markdown tree with `remapHeadingLevels`. */
export function shiftHeadings(tree: ReactNode, start: number): ReactNode {
    const levels: number[] = [];
    visit(tree, (element) => {
        const match =
            typeof element.type === "string" && HEADING.exec(element.type);
        if (match) levels.push(Number(match[1]));
        return element;
    });
    const mapped = remapHeadingLevels(levels, start);
    let index = 0;
    return visit(tree, (element) => {
        if (typeof element.type === "string" && HEADING.test(element.type)) {
            const level = mapped[index];
            index += 1;
            return React.createElement(`h${level}`, {
                ...(element.props as object),
                key: element.key,
            });
        }
        return element;
    });
}
