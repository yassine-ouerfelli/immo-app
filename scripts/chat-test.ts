import "dotenv/config";                      
import { prisma } from "../src/lib/db";
import { getLeases } from "../src/lib/chat/tools";
import { askAgent } from "../src/lib/chat/agents";
async function main(){
    const questions = [
    "Who lives in Hauptstraße 5?",
    "What is my total monthly rent?",
    "Which leases end next year?",
    "What's the weather in Frankfurt?",
  ];
  for (const q of questions) {
    const result = await askAgent(q);
    console.log(`\nQ: ${q}\nA: ${result.answer}\n(${result.rounds} rounds, $${result.costUsd.toFixed(4)})`);
  }
}
main().finally(()=>prisma.$disconnect());