"use client";

import { useCallback, useEffect, useState } from "react";
import { getProjects, createProject, renameProject, deleteProject } from "@/features/projects";
import type { Project } from "@/features/projects";
import { Card } from "@/features/ui/components/ui/card";
import { Skeleton } from "@/features/ui/components/ui/skeleton";
import { Button } from "@/features/ui/components/ui/button";
import { useTranslations } from "next-intl";
import { FolderPlus, FolderOpen } from "lucide-react";
import { PageHeader } from "@office/shared/components/page-header";
import { ProjectFolderCard } from "@/features/projects/components/ProjectFolderCard";
import { CreateProjectDialog } from "@/features/projects/components/CreateProjectDialog";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { LoadError } from "@/shared/components/LoadError";

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [showCreateProject, setShowCreateProject] = useState(false);
  const t = useTranslations("Projects");
  const tTitles = useTranslations("PageTitles");
  useDocumentTitle(tTitles("projects"));

  const fetchData = useCallback(async () => {
    try {
      const projectsRes = await getProjects();
      setProjects(projectsRes.data);
      setError(null);
    } catch (err) {
      console.error("[projects] load failed", err);
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();

    const intervalId = setInterval(fetchData, 5000);
    const onRefresh = () => fetchData();
    window.addEventListener("focus", onRefresh);
    window.addEventListener("translations-updated", onRefresh);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener("focus", onRefresh);
      window.removeEventListener("translations-updated", onRefresh);
    };
  }, [fetchData]);

  const handleCreateProject = async (name: string) => {
    const res = await createProject(name);
    setProjects((prev) => [...prev, res.data]);
  };

  const handleRenameProject = async (id: string, name: string) => {
    await renameProject(id, name);
    setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, name } : p)));
  };

  const handleDeleteProject = async (id: string) => {
    await deleteProject(id);
    setProjects((prev) => prev.filter((p) => p.id !== id));
  };

  if (loading) {
    return (
      <div className="max-w-3xl px-4 py-6 md:px-6">
        <Skeleton className="h-8 w-56 mb-8" />
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="p-4 border border-border/60">
              <div className="flex items-center gap-4">
                <Skeleton className="h-10 w-10 rounded-lg" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-5 w-3/5" />
                  <Skeleton className="h-3 w-2/5" />
                </div>
                <Skeleton className="h-6 w-20 rounded" />
              </div>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-3xl px-4 py-6 md:px-6">
        <LoadError
          error={error}
          onRetry={() => {
            setLoading(true);
            void fetchData();
          }}
        />
      </div>
    );
  }

  return (
    <div className="max-w-3xl px-4 py-6 md:px-6">
      <PageHeader
        icon={FolderOpen}
        hue="blue"
        title={t("title")}
        actions={
          <Button onClick={() => setShowCreateProject(true)} size="sm" className="gap-2 shrink-0">
            <FolderPlus className="h-4 w-4" />
            {t("newProject")}
          </Button>
        }
      />

      {projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="p-4 rounded-2xl bg-muted/50 mb-6">
            <FolderPlus className="h-10 w-10 text-muted-foreground" />
          </div>
          <p className="text-muted-foreground mb-4 max-w-sm">{t("emptyProjects")}</p>
          <Button onClick={() => setShowCreateProject(true)} className="gap-2">
            <FolderPlus className="h-4 w-4" />
            {t("newProject")}
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {projects.map((project) => (
            <ProjectFolderCard
              key={project.id}
              project={project}
              onRename={handleRenameProject}
              onDelete={handleDeleteProject}
            />
          ))}
        </div>
      )}

      <CreateProjectDialog
        open={showCreateProject}
        onOpenChange={setShowCreateProject}
        onCreate={handleCreateProject}
      />
    </div>
  );
}
