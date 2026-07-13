import type { AgentToolResult } from "@earendil-works/pi-agent-core";
import { type Static, Type } from "typebox";
import { defineTool, type ToolDefinition } from "../core/extensions/types.js";

export interface StudioLinkToolOptions {
	placeId: string;
	port: number;
	authToken?: string;
}

interface AgentEndpointResponse {
	success: boolean;
	result?: unknown;
	error?: string;
}

const emptySchema = Type.Object({});
const pathSchema = Type.Object({ path: Type.String(), uniqueId: Type.Optional(Type.String()) });
const contentSchema = Type.Object({
	path: Type.String(),
	uniqueId: Type.Optional(Type.String()),
	content: Type.String(),
});
const createSchema = Type.Object({
	path: Type.String(),
	uniqueId: Type.Optional(Type.String()),
	className: Type.Optional(
		Type.Union([Type.Literal("Script"), Type.Literal("LocalScript"), Type.Literal("ModuleScript")]),
	),
	content: Type.String(),
});
const renameSchema = Type.Object({ from: Type.String(), to: Type.String(), uniqueId: Type.Optional(Type.String()) });
const restoreSchema = Type.Object({ path: Type.String(), toCommit: Type.String() });
const commitSchema = Type.Object({ message: Type.String() });
const logSchema = Type.Object({ limit: Type.Optional(Type.Number()) });
const diffSchema = Type.Object({
	path: Type.String(),
	fromCommit: Type.String(),
	toCommit: Type.Optional(Type.String()),
});

type EmptyInput = Static<typeof emptySchema>;

function studioLinkHeaders(options: StudioLinkToolOptions): Record<string, string> {
	return {
		"content-type": "application/json",
		"x-studiolink-place-id": options.placeId,
		...(options.authToken ? { "x-roagent-token": options.authToken } : {}),
	};
}

async function callStudioLink(
	options: StudioLinkToolOptions,
	endpoint: string,
	body: object,
): Promise<AgentToolResult<unknown>> {
	const response = await fetch(`http://127.0.0.1:${options.port}/agent/${endpoint}`, {
		method: "POST",
		headers: studioLinkHeaders(options),
		body: JSON.stringify({ placeId: options.placeId, ...body }),
	});
	const json = (await response
		.json()
		.catch(() => ({ success: false, error: `HTTP ${response.status}` }))) as AgentEndpointResponse;
	if (!response.ok || !json.success) {
		throw new Error(json.error ?? `StudioLink request failed with HTTP ${response.status}`);
	}
	return {
		content: [{ type: "text", text: JSON.stringify(json.result ?? {}, null, 2) }],
		details: json.result,
	};
}

function makeTool<TParams extends Parameters<typeof defineTool>[0]["parameters"]>(
	options: StudioLinkToolOptions,
	name: string,
	label: string,
	description: string,
	endpoint: string,
	parameters: TParams,
	promptSnippet: string,
): ToolDefinition<TParams> {
	return defineTool({
		name,
		label,
		description,
		promptSnippet,
		parameters,
		executionMode: "sequential",
		execute: async (_toolCallId, params) => callStudioLink(options, endpoint, params as object),
	});
}

export function createStudioLinkTools(options: StudioLinkToolOptions): ToolDefinition[] {
	return [
		makeTool(
			options,
			"script_read",
			"Read Roblox script",
			"Read a Lua/Luau script's full source code. Use uniqueId when duplicate paths are present.",
			"script/read",
			pathSchema,
			"Read a Lua script's full source code; pass uniqueId if duplicate paths exist",
		),
		makeTool(
			options,
			"script_write",
			"Write Roblox script",
			"Overwrite a Lua/Luau script's source code. Use uniqueId when duplicate paths are present.",
			"script/write",
			contentSchema,
			"Overwrite a script's source code; pass uniqueId if duplicate paths exist",
		),
		makeTool(
			options,
			"script_create",
			"Create Roblox script",
			"Create a new Lua/Luau Script, LocalScript, or ModuleScript. Pass className explicitly, or use Rojo-style suffixes.",
			"script/create",
			createSchema,
			"Create a Lua script. Pass className as Script, LocalScript, or ModuleScript; Rojo-style suffixes are also accepted.",
		),
		makeTool(
			options,
			"script_delete",
			"Delete Roblox script",
			"Delete a Lua/Luau script after user confirmation. Use uniqueId when duplicate paths are present.",
			"script/delete",
			pathSchema,
			"Delete a script after confirmation; pass uniqueId if duplicate paths exist",
		),
		makeTool(
			options,
			"script_rename",
			"Rename Roblox script",
			"Rename or move a Lua/Luau script. Use uniqueId when duplicate paths are present.",
			"script/rename",
			renameSchema,
			"Rename or move a script; pass uniqueId if duplicate paths exist",
		),
		makeTool(
			options,
			"script_list",
			"List Roblox scripts",
			"List all scripts in the current place",
			"script/list",
			emptySchema,
			"List all scripts in the current place",
		),
		makeTool(
			options,
			"script_restore",
			"Restore Roblox script",
			"Restore a script to a previous git commit",
			"script/restore",
			restoreSchema,
			"Restore a script to a previous git commit",
		),
		makeTool(
			options,
			"git_status",
			"Git status",
			"Get current git status of the place",
			"git/status",
			emptySchema,
			"Get current git status of the place",
		),
		makeTool(
			options,
			"git_commit",
			"Git commit",
			"Commit all current changes",
			"git/commit",
			commitSchema,
			"Commit all current changes",
		),
		makeTool(
			options,
			"git_log",
			"Git log",
			"Get recent commit history",
			"git/log",
			logSchema,
			"Get recent commit history",
		),
		makeTool(
			options,
			"git_diff",
			"Git diff",
			"Get a unified diff for a file between commits",
			"git/diff",
			diffSchema,
			"Get diff for a file between commits",
		),
		makeTool(
			options,
			"recent_actions",
			"Recent StudioLink actions",
			"Show recent Studio and RoAgent script actions for this place",
			"actions/recent",
			emptySchema,
			"Show recent StudioLink script/action logs",
		),
	];
}

export async function fetchStudioLinkStartupContext(options: StudioLinkToolOptions): Promise<string> {
	const [scripts, git, recentActions] = await Promise.all([
		callStartupEndpoint(options, "script/list", {} as EmptyInput),
		callStartupEndpoint(options, "git/status", {} as EmptyInput),
		callStartupEndpoint(options, "actions/recent", {} as EmptyInput),
	]);
	return `# StudioLink Startup Context

## script_list
${JSON.stringify(scripts, null, 2)}

## git_status
${JSON.stringify(git, null, 2)}

## recent_actions
${JSON.stringify(recentActions, null, 2)}`;
}

async function callStartupEndpoint(options: StudioLinkToolOptions, endpoint: string, body: object): Promise<unknown> {
	const response = await fetch(`http://127.0.0.1:${options.port}/agent/${endpoint}`, {
		method: "POST",
		headers: studioLinkHeaders(options),
		body: JSON.stringify({ placeId: options.placeId, ...body }),
	});
	const json = (await response.json()) as AgentEndpointResponse;
	if (!response.ok || !json.success) return { error: json.error ?? `HTTP ${response.status}` };
	return json.result;
}
