import { CMS_API_ENDPOINT } from "../../app/shared/infrastructure/router/routes";
import {
    cmsDataIndex,
    cmsOfficialNames,
    createLinkFinder,
} from "../../app/link_finder";

/** One finder per page load: its official names are fetched on the first search, then kept. */
export const siteFinder = createLinkFinder(cmsOfficialNames(CMS_API_ENDPOINT));
export const siteIndex = cmsDataIndex(CMS_API_ENDPOINT);
