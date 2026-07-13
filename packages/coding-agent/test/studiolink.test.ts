import { describe, expect, it } from "vitest";
import { parseArgs } from "../src/cli/args.js";
import { buildStudioLinkSystemPrompt } from "../src/studiolink/systemPrompt.js";
import { createStudioLinkTools } from "../src/studiolink/tools.js";

describe("StudioLink runtime", () => {
	it("parses the daemon launch contract", () => {
		const parsed = parseArgs([
			"--studiolink",
			"--studiolink-place-id",
			"place-123",
			"--studiolink-place-name",
			"Test Place",
			"--studiolink-daemon-port",
			"45679",
			"--studiolink-auth-token",
			"secret",
			"--studiolink-scripts-dir",
			"C:/StudioLink/scripts",
		]);

		expect(parsed).toMatchObject({
			studiolink: true,
			studiolinkPlaceId: "place-123",
			studiolinkPlaceName: "Test Place",
			studiolinkDaemonPort: 45679,
			studiolinkAuthToken: "secret",
			studiolinkScriptsDir: "C:/StudioLink/scripts",
		});
	});

	it("registers the Roblox and Git tool set", () => {
		const names = createStudioLinkTools({ placeId: "place-123", port: 45678, authToken: "secret" }).map(
			(tool) => tool.name,
		);
		expect(names).toEqual([
			"script_read",
			"script_write",
			"script_create",
			"script_delete",
			"script_rename",
			"script_list",
			"script_restore",
			"git_status",
			"git_commit",
			"git_log",
			"git_diff",
			"recent_actions",
		]);
	});

	it("uses the Roblox-specific operating prompt", () => {
		const prompt = buildStudioLinkSystemPrompt({
			placeId: "place-123",
			placeName: "Test Place",
			scriptsDir: "C:/StudioLink/scripts",
		});
		expect(prompt).toContain("You are RoAgent");
		expect(prompt).toContain("Roblox uses Luau");
		expect(prompt).toContain("Prefer StudioLink tools");
	});
});
