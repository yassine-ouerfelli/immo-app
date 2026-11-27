import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { HowItWorks } from "@/components/upload/HowItWorks";
import { UploadForm } from "@/components/upload/UploadForm";

export const metadata: Metadata = { title: "Upload · Immo Portfolio" };

export default function UploadPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-8 md:px-10">
      <PageHeader
        title="Upload documents"
        description="Each PDF is read once by the AI the portfolio is rebuilt from all documents at the end."
      />

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        {/* Test mode only while developing we can enable it in env  */}
        <UploadForm allowTestMode={process.env.ENABLE_TEST_MODE === "true"} />
        <HowItWorks />
      </div>
    </main>
  );
}
