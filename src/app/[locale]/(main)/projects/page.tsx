"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getProjects, createProject, renameProject, deleteProject } from "@/features/projects";
import type { Project } from "@/features/projects";
import { Card } from "@/features/ui/components/ui/card";
import { Skeleton } from "@/features/ui/components/ui/skeleton";
import { Button } from "@/features/ui/components/ui/button";
import { Input } from "@/features/ui/components/ui/input";
import { useTranslations } from "next-intl";
import { FolderPlus, FolderOpen, Search } from "lucide-react";
import { PageHeader } from "@office/shared/components/page-header";
import { ProjectFolderCard } from "@/features/projects/components/ProjectFolderCard";
import { CreateProjectDialog } from "@/features/projects/components/CreateProjectDialog";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { LoadError } from "@/shared/components/LoadError";

type SortKey = "recent" | "name" | "size";
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [showCreateProject, setShowCreateProject] = useState(false);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("recent");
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

  const stats = useMemo(() => {
    const now = Date.now();
    return {
      projects: projects.length,
      translations: projects.reduce((sum, p) => sum + p.translationCount, 0),
      thisWeek: projects.filter((p) => now - new Date(p.updatedAt).getTime() < WEEK_MS).length,
      maxCount: projects.reduce((max, p) => Math.max(max, p.translationCount), 0),
    };
  }, [projects]);

  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = projects.filter((p) => p.name.toLowerCase().includes(needle));
    return list.sort((a, b) =>
      sort === "name"
        ? a.name.localeCompare(b.name)
        : sort === "size"
          ? b.translationCount - a.translationCount
          : new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  }, [projects, query, sort]);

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
      <div className="mx-auto max-w-4xl px-4 py-6 md:px-6">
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
      <div className="mx-auto max-w-4xl px-4 py-6 md:px-6">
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
    <div className="mx-auto max-w-4xl px-4 py-6 md:px-6">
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
            {t("createFirst")}
          </Button>
        </div>
      ) : (
        <>
          <dl className="grid grid-cols-3 gap-2 sm:gap-3 mb-5">
            {[
              [t("statProjects"), stats.projects],
              [t("statTranslations"), stats.translations],
              [t("statWeek"), stats.thisWeek],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg border border-border/60 bg-card px-3 py-2.5 sm:px-4">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="text-xl font-medium text-foreground">{value}</dd>
              </div>
            ))}
          </dl>

          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("searchPlaceholder")}
                aria-label={t("searchPlaceholder")}
                className="pl-9"
              />
            </div>
            <div role="group" aria-label={t("sortLabel")} className="flex overflow-hidden rounded-lg border border-border">
              {(["recent", "name", "size"] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={sort === key}
                  onClick={() => setSort(key)}
                  className={`h-9 flex-1 px-3 text-sm transition-colors sm:flex-none ${
                    sort === key ? "bg-accent text-accent-foreground font-medium" : "text-muted-foreground hover:bg-muted"
                  }`}
                >
                  {t(key === "recent" ? "sortRecent" : key === "name" ? "sortName" : "sortSize")}
                </button>
              ))}
            </div>
          </div>

          {shown.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">{t("noMatch")}</p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {shown.map((project) => (
                <ProjectFolderCard
                  key={project.id}
                  project={project}
                  maxCount={stats.maxCount}
                  onRename={handleRenameProject}
                  onDelete={handleDeleteProject}
                />
              ))}
              <button
                type="button"
                onClick={() => setShowCreateProject(true)}
                className="flex min-h-36 flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-border text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
              >
                <FolderPlus className="size-6" aria-hidden="true" />
                {t("newProject")}
              </button>
            </div>
          )}
        </>
      )}

      <CreateProjectDialog
        open={showCreateProject}
        onOpenChange={setShowCreateProject}
        onCreate={handleCreateProject}
      />
    </div>
  );
}
