import { resolveLinkTarget } from "../linkTarget";

const options = { origin: "https://zn.example", basePath: "/new" };

describe("Link Finder results go through the legacy URL translator", () => {
    it("opens a prevalence link in the explorer, in the router", () => {
        const target = resolveLinkTarget(
            "/prevalence?microorganism=Salmonella%20spp.&samplingYear=2021&lang=de",
            options
        );
        expect(target.kind).toBe("router");
        if (target.kind !== "router") return;
        expect(target.to.pathname).toBe("/explore/prevalence/chart");
        expect(target.to.search).toContain("lang=de");
        expect(target.to.search).toContain("Salmonella");
        expect(target.href.startsWith("https://zn.example/new/explore/")).toBe(
            true
        );
    });

    it.each([
        ["substance", "view=substance"],
        ["trend", "view=trend&antimicrobialSubstance=CIP"],
        ["multi-resistance", "view=multi"],
    ])(
        "maps a %s link onto a Resistance view once Resistance is built",
        (_name, view) => {
            const target = resolveLinkTarget(
                `/antibiotic-resistance?microorganism=Salmonella%20spp.&${view}&lang=en`,
                { ...options, builtPages: [{ path: "explore/resistance" }] }
            );
            expect(target).toMatchObject({
                kind: "router",
                to: {
                    pathname: expect.stringMatching(/^\/explore\/resistance\//),
                },
            });
        }
    );

    it("keeps a Resistance link on the current frontend until Resistance is built", () => {
        const target = resolveLinkTarget(
            "/antibiotic-resistance?microorganism=Salmonella%20spp.&view=trend&lang=en",
            { ...options, builtPages: [] }
        );
        expect(target.kind).toBe("page");
    });

    it("leaves a page that is not built on the current frontend, as a plain link", () => {
        const target = resolveLinkTarget("/antimicrobial?lang=de", {
            ...options,
            builtPages: [],
        });
        expect(target).toEqual({
            kind: "page",
            href: "https://zn.example/antimicrobial?lang=de",
        });
    });
});
