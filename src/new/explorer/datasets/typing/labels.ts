import { OTHER_SUBTYPES } from "./chartData";
import { kindSlug } from "./palette";

type Translate = (
    key: string,
    options?: Record<string, string | number>
) => string;

/** A legend entry's name: the subtype itself, or "Andere Serovare" etc. for the lumped ones. */
export const subtypeName =
    (t: Translate, kind: string) =>
    (subtype: string): string =>
        subtype === OTHER_SUBTYPES
            ? t(`typing.other.${kindSlug(kind)}`)
            : subtype;
