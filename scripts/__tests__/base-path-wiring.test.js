const fs = require("fs");
const path = require("path");
const { resolveBasePath } = require("../base-path");

/**
 * APP_BASE_PATH is read twice in one build: by webpack (bundle, router,
 * translations, images) and by cp:all (index.html, .htaccess). Set on only
 * one of the two steps, the page loads one app's shell with the other's
 * paths. So it may only be set workflow-wide, and only where intended.
 */

const CLIENT_ROOT = path.resolve(__dirname, "../..");
const WORKFLOWS_DIR = path.join(CLIENT_ROOT, ".github", "workflows");

const workflows = fs
    .readdirSync(WORKFLOWS_DIR)
    .filter((file) => /\.ya?ml$/.test(file))
    .map((file) => ({
        file,
        yaml: fs
            .readFileSync(path.join(WORKFLOWS_DIR, file), "utf8")
            .replace(/\r\n/g, "\n"),
    }));

/** The value of APP_BASE_PATH in the top-level `env:` block, if any. */
const workflowBasePath = (yaml) => {
    const block = yaml.match(/^env:\n((?:[ \t]+.*\n|[ \t]*\n)*)/m);
    const line = block?.[1].match(/^[ \t]+APP_BASE_PATH:[ \t]*(\S+)/m);
    return line?.[1];
};

describe("APP_BASE_PATH in CD workflows", () => {
    it("is set workflow-wide, never per step", () => {
        for (const { file, yaml } of workflows) {
            const mentions = (yaml.match(/^[ \t]+APP_BASE_PATH:/gm) ?? [])
                .length;
            const workflowWide = workflowBasePath(yaml) === undefined ? 0 : 1;
            expect({ file, mentions }).toEqual({
                file,
                mentions: workflowWide,
            });
        }
    });

    it("puts the QA /new/ deploy at /new/", () => {
        const { yaml } = workflows.find((w) => w.file === "cd-qa-new.yml");
        expect(resolveBasePath(workflowBasePath(yaml))).toBe("/new/");
        expect(yaml).toMatch(
            /target-dir: \$\{\{ vars\.QA_DEPLOY_DIR \}\}\/new$/m
        );
    });

    it.each(["cd-qa.yml", "deploy-on-qa.yml", "deploy-on-prod.yml"])(
        "leaves %s at the site root",
        (file) => {
            const workflow = workflows.find((w) => w.file === file);
            expect(workflow).toBeDefined();
            expect(workflow.yaml).not.toMatch(/APP_BASE_PATH/);
        }
    );
});

/**
 * APP_FRONTEND (ADR 0012) has the same two readers as APP_BASE_PATH, so the
 * same rule: workflow-wide, only in the /new/ deploy, never in a root one.
 */
const workflowFrontend = (yaml) => {
    const block = yaml.match(/^env:\n((?:[ \t]+.*\n|[ \t]*\n)*)/m);
    const line = block?.[1].match(/^[ \t]+APP_FRONTEND:[ \t]*(\S+)/m);
    return line?.[1];
};

describe("APP_FRONTEND in CD workflows", () => {
    it("is set workflow-wide, never per step", () => {
        for (const { file, yaml } of workflows) {
            const mentions = (yaml.match(/^[ \t]+APP_FRONTEND:/gm) ?? [])
                .length;
            const workflowWide = workflowFrontend(yaml) === undefined ? 0 : 1;
            expect({ file, mentions }).toEqual({
                file,
                mentions: workflowWide,
            });
        }
    });

    it("builds the new frontend in the QA /new/ deploy, beside APP_BASE_PATH", () => {
        const { yaml } = workflows.find((w) => w.file === "cd-qa-new.yml");
        expect(workflowFrontend(yaml)).toBe("new");
        expect(workflowBasePath(yaml)).toBe("/new/");
    });

    it.each(["cd-qa.yml", "deploy-on-qa.yml", "deploy-on-prod.yml"])(
        "leaves %s on the current frontend",
        (file) => {
            const workflow = workflows.find((w) => w.file === file);
            expect(workflow.yaml).not.toMatch(/APP_FRONTEND/);
        }
    );

    it("keeps every other workflow that builds free of it too", () => {
        for (const { file, yaml } of workflows) {
            if (file === "cd-qa-new.yml") continue;
            // ci.yml may build the new frontend in its own, named job.
            if (file === "ci.yml") continue;
            expect({ file, set: /APP_FRONTEND/.test(yaml) }).toEqual({
                file,
                set: false,
            });
        }
    });
});

describe("cp:all", () => {
    it("copies the frontend's own files after index.html", () => {
        const { scripts } = require("../../package.json");
        const steps = scripts["cp:all"].split("&&").map((s) => s.trim());
        expect(steps).toContain("npm run cp:frontend");
        expect(steps.indexOf("npm run cp:frontend")).toBeGreaterThan(
            steps.indexOf("npm run cp:html")
        );
    });

    it("fits index.html to the base path after copying it", () => {
        const { scripts } = require("../../package.json");
        const steps = scripts["cp:all"].split("&&").map((s) => s.trim());
        expect(steps).toContain("npm run cp:base-path");
        expect(steps.indexOf("npm run cp:base-path")).toBeGreaterThan(
            steps.indexOf("npm run cp:html")
        );
    });
});

describe("start:new scripts", () => {
    const { scripts } = require("../../package.json");

    it.each(["start:new", "start:new:qa", "start:e2e:new"])(
        "%s sets APP_FRONTEND=new for cp:all and for webpack",
        (name) => {
            const [copy, serve] = scripts[name].split("cp:all");
            expect(copy).toMatch(/APP_FRONTEND=new/);
            expect(serve).toMatch(/APP_FRONTEND=new/);
        }
    );
});
