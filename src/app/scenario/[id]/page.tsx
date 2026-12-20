import ScenarioPageContent from "@/components/ScenarioPageContent";

type ScenarioPageProps = {
  params: Promise<{ id: string }>;
};

export default async function ScenarioPage({ params }: ScenarioPageProps) {
  const { id } = await params;
  return <ScenarioPageContent key={id} id={id} />;
}
