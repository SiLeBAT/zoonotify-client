import React from "react";
import { render, screen } from "@testing-library/react";
import { FilterDialog } from "../FilterDialog";

const panel = {} as React.ComponentProps<typeof FilterDialog>["panel"];

function mockWide(matches: boolean): void {
    window.matchMedia = ((query: string) => ({
        matches,
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        addListener: () => undefined,
        removeListener: () => undefined,
        onchange: null,
        dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
}

describe("FilterDialog on a window that is 900 px wide or more", () => {
    it("closes itself: the rail is on the page again", () => {
        mockWide(true);
        const onClose = jest.fn();
        render(
            <FilterDialog
                open
                onClose={onClose}
                resultCount={3}
                panel={panel}
            />
        );
        expect(onClose).toHaveBeenCalled();
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
});
