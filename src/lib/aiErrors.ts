import Anthropic from "@anthropic-ai/sdk";

// Turns an error from the AI call into one sentence for the landlord (no JSON, no status codes)
export function friendlyError(e: unknown): string {
  if (e instanceof Anthropic.APIConnectionError) {
    return "The AI service could not be reached. Check the internet connection and try again.";
  }

  if (e instanceof Anthropic.APIError) {
    const text = e.message.toLowerCase();
    if (e.status === 401) return "The Anthropic API key is invalid. Check ANTHROPIC_API_KEY in .env.";
    if (e.status === 403) return "The Anthropic API key is not allowed to use this model.";
    if (text.includes("credit balance")) return "The Anthropic account has no credit left. Add credit and try again.";
    if (e.status === 413) return "The PDF is too large for the AI. Try a smaller file.";
    if (e.status === 429) return "Too many requests to the AI at once. Wait a minute and upload the file again.";
    if (e.status === 529 || (e.status ?? 0) >= 500) return "The AI service is busy right now. Please try again later.";
    return "The AI could not read this document. Please try again.";
  }

  // Thrown by the SDK when no key is set at all
  if (e instanceof Error && e.message.includes("apiKey")) {
    return "No Anthropic API key found. Set ANTHROPIC_API_KEY in .env and restart the app.";
  }

  return "The document could not be read. Please try again.";
}
