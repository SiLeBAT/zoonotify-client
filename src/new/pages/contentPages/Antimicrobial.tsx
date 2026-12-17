import React, { ReactElement } from "react";
import { ContentPage } from "./ContentPage";
import { fetchAmuPage } from "./cmsText";

export function Antimicrobial(): ReactElement {
    return <ContentPage name="antimicrobial" load={fetchAmuPage} />;
}
