import Anthropic from "@anthropic-ai/sdk";
import { MODEL, calculateCostUsd } from "../extraction";
import { todayIso } from "../rent";
import { getLeases, getLeasesTool } from "./tools";

const client = new Anthropic(); 
const MAX_ROUNDS = 5;           // safety limit: at most 5 calls to Claude per question

function systemPrompt() {
  return `Today is ${todayIso()}. You help a landlord with their rental portfolio.
- For questions about their properties, tenants, leases or rents, use the tools and answer only from their results.
- If the tools don't contain the answer, say "I couldn't find that in your data." Never invent names, dates or amounts.
- You don't give legal advice. For legal questions, give the facts and recommend a lawyer.
- Answer short and clear, in the language of the question.`;
}


async function runTool(name: string): Promise<unknown> {
  if (name === "get_leases") return getLeases();
  throw new Error(`Unknown tool: ${name}`);
}

export async function askAgent(question: string) {
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: question }];
  let costUsd = 0;

  for (let round = 1; round <= MAX_ROUNDS; round++) {
    // 1. Send everything so far to Claude
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 1024,
      system: systemPrompt(),
      tools: [getLeasesTool],
      messages,
    });
    costUsd += calculateCostUsd(response.model, response.usage.input_tokens, response.usage.output_tokens);

    // 2. Remember Claude's reply in the history
    messages.push({ role: "assistant", content: response.content });

    // 3. No tool wanted → this is the final answer
    if (response.stop_reason !== "tool_use") {
      const answer = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n");
      return { answer, rounds: round, costUsd };
    }

    // 4. Claude wants tools → run each one and collect the results
    const results: Anthropic.ToolResultBlockParam[] = [];
    for (const block of response.content) {
      if (block.type !== "tool_use") continue;
      console.log(`→ Claude calls ${block.name}`);
      const output = await runTool(block.name);
      results.push({ type: "tool_result", tool_use_id: block.id, content: JSON.stringify(output) });
    }

    // 5. Send the results back, then the loop starts again
    messages.push({ role: "user", content: results });
  }

  return { answer: "Sorry, I couldn't finish the answer.", rounds: MAX_ROUNDS, costUsd };
}