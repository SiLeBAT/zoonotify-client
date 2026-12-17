import React, { ReactElement } from "react";
import { ContentPage } from "./ContentPage";
import { fetchMicrobialCounts } from "./cmsText";

export function MicrobialCounts(): ReactElement {
    return <ContentPage name="microbialCounts" load={fetchMicrobialCounts} />;
}
