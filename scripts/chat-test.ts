import "dotenv/config";                      
import { prisma } from "../src/lib/db";
import { getLeases } from "../src/lib/chat/tools";

async function main(){
    const leases = await getLeases() ; 
    console.log(JSON.stringify(leases,null,2)) ; 
}
main().finally(()=>prisma.$disconnect());