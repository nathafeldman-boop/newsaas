import { SchoolStageGuide, schoolGuideMetadata } from "@/components/schoolStage/SchoolStageGuide";

// Page guide des stages scolaires (18/11), voir components/schoolStage/SchoolStageGuide.tsx.
export const revalidate = 86400;
export const metadata = schoolGuideMetadata("seconde");

export default function Page() {
  return <SchoolStageGuide level="seconde" />;
}
