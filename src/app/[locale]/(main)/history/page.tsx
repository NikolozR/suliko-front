"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getChatHistory, deleteChat, moveChatToProject } from "@/features/chatHistory";
import type { Chat } from "@/features/chatHistory";
import { getProjects } from "@/features/projects";
import type { Project } from "@/features/projects";
import { TranslationCard } from "@/features/projects/components/TranslationCard";
import { Card } from "@/features/ui/components/ui/card";
import { Skeleton } from "@/features/ui/components/ui/skeleton";
import { Button } from "@/features/ui/components/ui/button";
import { useTranslations } from "next-intl";
import { History as HistoryIcon, Plus, ArrowRight } from "lucide-react";
import { PageHeader } from "@office/shared/components/page-header";
import { Link } from "@/i18n/navigation";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { LoadError } from "@/shared/components/LoadError";

const PAGE_SIZE = 20;

/** Every translation the person has made, in or out of a project, newest first. */
export default function HistoryPage() {
  const [chats, setChats] = useState<Chat[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const t = useTranslations("HistoryPage");
  const tTitles = useTranslations("PageTitles");
  const tSidebar = useTranslations("Sidebar");
  const pagesLoaded = useRef(1);
  useDocumentTitle(tTitles("history"));

  // The first page, and again on focus or when a translation finishes. Pages the
  // person has already loaded beyond the first stay as they are.
  const fetchFirstPage = useCallback(async () => {
    try {
      const [chatsRes, projectsRes] = await Promise.all([
        getChatHistory({ pageSize: PAGE_SIZE, pageNumber: 1 }),
        getProjects(),
      ]);
      setChats((prev) => {
        const fresh = chatsRes.data.chats;
        const freshIds = new Set(fresh.map((c) => c.chatId));
        // What was loaded further down stays below the fresh first page.
        return [...fresh, ...prev.filter((c) => !freshIds.has(c.chatId))];
      });
      setHasNextPage((prev) => (chatsRes.data.hasNextPage ? true : prev));
      setProjects(projectsRes.data);
      setError(null);
    } catch (err) {
      console.error("[history] load failed", err);
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFirstPage();
    const onRefresh = () => fetchFirstPage();
    window.addEventListener("focus", onRefresh);
    window.addEventListener("translations-updated", onRefresh);
    return () => {
      window.removeEventListener("focus", onRefresh);
      window.removeEventListener("translations-updated", onRefresh);
    };
  }, [fetchFirstPage]);

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const nextPage = pagesLoaded.current + 1;
      const res = await getChatHistory({ pageSize: PAGE_SIZE, pageNumber: nextPage });
      pagesLoaded.current = nextPage;
      setChats((prev) => {
        const known = new Set(prev.map((c) => c.chatId));
        return [...prev, ...res.data.chats.filter((c) => !known.has(c.chatId))];
      });
      setHasNextPage(res.data.hasNextPage);
    } catch (err) {
      console.error("[history] load more failed", err);
      setError(err);
    } finally {
      setLoadingMore(false);
    }
  };

  const handleDelete = async (chatId: string) => {
    await deleteChat(chatId);
    setChats((prev) => prev.filter((c) => c.chatId !== chatId));
  };

  const handleMove = async (chatId: string, projectId: string | null) => {
    await moveChatToProject(chatId, projectId);
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-6 md:px-6">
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

  if (error && chats.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-6 md:px-6">
        <LoadError
          error={error}
          onRetry={() => {
            setLoading(true);
            void fetchFirstPage();
          }}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 md:px-6">
      <PageHeader icon={HistoryIcon} hue="blue" title={t("title")} description={chats.length > 0 ? t("description") : undefined} />

      {chats.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="p-4 rounded-2xl bg-muted/50 mb-6">
            <Plus className="h-10 w-10 text-muted-foreground" />
          </div>
          <p className="text-muted-foreground mb-4 max-w-sm">{t("empty")}</p>
          <Link
            href="/document"
            className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
          >
            {tSidebar("newTranslation")} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <>
          <div className="space-y-3">
            {chats.map((chat) => (
              <TranslationCard
                key={chat.chatId}
                chat={chat}
                projects={projects}
                onDelete={handleDelete}
                onMove={handleMove}
              />
            ))}
          </div>
          {hasNextPage && (
            <div className="mt-6 flex justify-center">
              <Button variant="outline" onClick={loadMore} disabled={loadingMore}>
                {t("showMore")}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
