import TemplateForm from "@/features/myTemplates/TemplateForm";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TemplateForm templateId={id} />;
}
