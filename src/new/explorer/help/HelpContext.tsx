import React, {
    createContext,
    ReactElement,
    ReactNode,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import { Dataset, View } from "../urlState";

export interface HelpState {
    dataset: Dataset;
    view: View;
    open: boolean;
    /** Opens the panel; `trigger` is where focus returns to on close. */
    show: (trigger: HTMLElement | null) => void;
    /** Closes the panel and puts focus back on the element that opened it. */
    hide: () => void;
    toggle: (trigger: HTMLElement | null) => void;
}

const HelpContext = createContext<HelpState | null>(null);

/** The "?" panel's open state, shared by the toolbar button, the phone menu item and the panel. */
export function HelpProvider({
    dataset,
    view,
    children,
}: {
    dataset: Dataset;
    view: View;
    children: ReactNode;
}): ReactElement {
    const [open, setOpen] = useState(false);
    const trigger = useRef<HTMLElement | null>(null);
    // Another view has another text: the panel closes (focus stays where the visitor is).
    useEffect(() => setOpen(false), [dataset, view]);
    const show = useCallback((from: HTMLElement | null) => {
        trigger.current = from;
        setOpen(true);
    }, []);
    const hide = useCallback(() => {
        setOpen(false);
        const target = trigger.current;
        if (target?.isConnected) target.focus();
    }, []);
    const value = useMemo<HelpState>(
        () => ({
            dataset,
            view,
            open,
            show,
            hide,
            toggle: (from) => (open ? hide() : show(from)),
        }),
        [dataset, view, open, show, hide]
    );
    return (
        <HelpContext.Provider value={value}>{children}</HelpContext.Provider>
    );
}

/** Without a provider (a view rendered alone) help is simply closed and does nothing. */
export function useHelp(): HelpState | null {
    return useContext(HelpContext);
}

export const HELP_PANEL_ID = "zn-view-help";
