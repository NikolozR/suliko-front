"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Folder, Pencil, Trash2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Card } from "@/features/ui/components/ui/card";
import { ConfirmDialog } from "@/features/ui/components/ui/confirm-dialog";
import { projectTone, relativeDay } from "../utils/projectStyle";
import type { Project } from "../types/types.Project";
import { CardMenu } from "./CardMenu";
import { RenameProjectDialog } from "./RenameProjectDialog";

interface ProjectFolderCardProps {
  project: Project;
  /** The largest translation count among the projects, for the size bar. */
  maxCount: number;
  onRename: (id: string, name: string) => Promise<void> | void;
  onDelete: (id: string) => Promise<void> | void;
}

export function ProjectFolderCard({ project, maxCount, onRename, onDelete }: ProjectFolderCardProps) {
  const t = useTranslations("Projects");
  const locale = useLocale();
  const tone = projectTone(project.id);
  const share = maxCount > 0 ? Math.max(6, Math.round((project.translationCount / maxCount) * 100)) : 0;
  const [showRename, setShowRename] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await onDelete(project.id);
    } finally {
      setDeleting(false);
      setShowDeleteConfirm(false);
    }
  };

  return (
    <>
      <Card className="group relative gap-0 p-4 border border-border/60 transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md motion-reduce:hover:translate-y-0">
        <Link
          href={`/projects/${project.id}`}
          className="absolute inset-0 z-0 rounded-xl"
          aria-label={project.name}
        />
        <div className="relative flex items-start justify-between pointer-events-none">
          <div className={`flex size-10 items-center justify-center rounded-xl ${tone.tile}`}>
            <Folder className="size-5" aria-hidden="true" />
          </div>
          <div className="relative z-10 pointer-events-auto">
            <CardMenu
              items={[
                {
                  label: t("rename"),
                  icon: Pencil,
                  onClick: () => setShowRename(true),
                },
                {
                  label: t("deleteProject"),
                  icon: Trash2,
                  destructive: true,
                  onClick: () => setShowDeleteConfirm(true),
                },
              ]}
            />
          </div>
        </div>
        <div className="relative pointer-events-none mt-3 min-w-0">
          <h3 className="truncate font-medium text-foreground group-hover:text-primary transition-colors">
            {project.name}
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {t("updatedWhen", { when: relativeDay(project.updatedAt, locale) })}
          </p>
        </div>
        <div className="relative pointer-events-none mt-3 flex items-center justify-between border-t border-border/60 pt-3">
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${tone.pill}`}>
            {t("translationsCount", { count: project.translationCount })}
          </span>
          <span className="h-1 w-14 overflow-hidden rounded-full bg-muted" aria-hidden="true">
            <span className={`block h-full rounded-full ${tone.bar}`} style={{ width: `${share}%` }} />
          </span>
        </div>
      </Card>

      <RenameProjectDialog
        open={showRename}
        onOpenChange={setShowRename}
        currentName={project.name}
        onRename={(name) => onRename(project.id, name)}
      />

      <ConfirmDialog
        open={showDeleteConfirm}
        onOpenChange={setShowDeleteConfirm}
        title={t("deleteProject")}
        description={t("deleteProjectWarning", { count: project.translationCount })}
        confirmLabel={t("delete")}
        loading={deleting}
        onConfirm={handleDelete}
      />
    </>
  );
}
