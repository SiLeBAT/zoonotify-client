import { useEffect, useState } from "react";
import { callApiService } from "../../app/shared/infrastructure/api/callApi.service";
import { CONFIGURATION } from "../../app/shared/infrastructure/router/routes";

interface ConfigurationResponse {
    data?: { supportEmail?: string | null };
}

/**
 * The support address in the CMS `configuration` single type (Strapi v5, flat).
 * Undefined when there is none or the CMS cannot be reached; an outage is
 * announced by the notice, not here.
 */
export async function fetchSupportEmail(): Promise<string | undefined> {
    try {
        const response = await callApiService<ConfigurationResponse>(
            CONFIGURATION
        );
        const email = response.data?.data?.supportEmail?.trim();
        return email || undefined;
    } catch {
        return undefined;
    }
}

/** `settled` is false until the CMS has answered (or failed to). */
export function useSupportEmail(): {
    settled: boolean;
    email: string | undefined;
} {
    const [state, setState] = useState<{
        settled: boolean;
        email: string | undefined;
    }>({ settled: false, email: undefined });

    useEffect(() => {
        let active = true;
        const load = async (): Promise<void> => {
            const found = await fetchSupportEmail();
            if (active) setState({ settled: true, email: found });
        };
        load();
        return () => {
            active = false;
        };
    }, []);

    return state;
}
