export interface StudioLinkCredentials {
	provider: string;
	apiKey: string;
	model: string;
}

export function loadStudioLinkEnvCredentials(): StudioLinkCredentials | undefined {
	const provider =
		process.env.STUDIOLINK_AI_PROVIDER ??
		(process.env.OPENROUTER_API_KEY
			? "openrouter"
			: process.env.ANTHROPIC_API_KEY
				? "anthropic"
				: process.env.OPENAI_API_KEY
					? "openai"
					: undefined);
	if (!provider) return undefined;
	const apiKey = process.env.STUDIOLINK_AI_API_KEY ?? process.env[`${provider.toUpperCase()}_API_KEY`];
	if (!apiKey) return undefined;
	const model =
		process.env.STUDIOLINK_AI_MODEL ??
		(provider === "openrouter"
			? "anthropic/claude-sonnet-4"
			: provider === "anthropic"
				? "claude-sonnet-4-5"
				: "gpt-4o");
	return { provider, apiKey, model };
}
