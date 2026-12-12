import { friendlyError } from "@/lib/aiErrors";
import { askAgent } from "@/lib/chat/agents";

export const POST = async (request:Request)=>{
    const body =  await request.json().catch(()=>null)
    const question =  typeof body ?.question === "string" ? body.question.trim() : "" ; 

    if(!question ){
        return Response.json({error:"Please type a question"},{status:400});

    }
    if(question.length >1000){
        return Response.json({error:"The question is too long (max 1000 characters) "},{status : 400})

    }
    try{
        const result  =  await askAgent(question) ; 
        return Response.json(result) ; 

    }catch(e){
        console.error("Chat failed",e) ; 
        return Response.json({error : friendlyError(e)},{status:500})
    }

} 