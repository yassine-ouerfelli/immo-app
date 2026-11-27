import type { Document } from "@/generated/prisma/client";
import { applyFixture, processDocument, saveDocument } from "@/lib/documents";

// we upload only on epdf per request 


export const POST = async (request: Request) => {
    const form  = await request.formData() ; 
    const file  =  form.get("file")
    // Test mode only while developing; the real app always uses the AI
    const useFixtures = process.env.ENABLE_TEST_MODE === "true" && form.get("fixtures") === "true";
    if(!(file instanceof File)){
        return Response.json({
            error : "No file sent"},{status : 400
        })
    }
    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if(!isPdf){
        return Response.json({error : "Only PDF files are allowed"},{status : 400})
    }
    const { document, duplicate } = await saveDocument({
        filename: file.name,
        mimeType: "application/pdf",
        data: Buffer.from(await file.arrayBuffer()),
  });
  const onlyFixture = document.model === "fixture" && !useFixtures;
  if (duplicate && document.status === "DONE" && !onlyFixture) {
    return Response.json(toResult(document, true));
  }
  const done = useFixtures
    ? await applyFixture(document.id, document.filename)
    : await processDocument(document.id);
  return Response.json(toResult(done, false));
  function toResult(doc: Document, duplicate: boolean) {
    return {
      id: doc.id,
      filename: doc.filename,
      status: doc.status,
      docType: doc.docType,
      error: doc.error,
      costUsd: Number(doc.costUsd ?? 0),
      duplicate,
    };
  }
}
