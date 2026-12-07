import { lazy, type ReactNode } from "react";
import type { RouteObject } from "react-router";
import { AppLayout } from "./layout/AppLayout";
import { RouteError } from "./layout/RouteError";
import { AdminGate } from "./modules/admin/AdminGate";
import { ArticlePage } from "./modules/knowledge/ArticlePage";
import { FavoritesPage } from "./modules/knowledge/FavoritesPage";
import { KnowledgeListPage } from "./modules/knowledge/KnowledgeListPage";
import { SettingsPage } from "./modules/settings/SettingsPage";
import { ToolPage } from "./modules/tools/ToolPage";
import { ToolsPage } from "./modules/tools/ToolsPage";
import { HomePage } from "./pages/HomePage";
import { NotFoundPage } from "./pages/NotFoundPage";

// Admin pages stay out of the bundle every visitor downloads.
const AdminPage = lazy(() => import("./modules/admin/AdminPage").then((m) => ({ default: m.AdminPage })));
const ArticleListPage = lazy(() => import("./modules/admin/ArticleListPage").then((m) => ({ default: m.ArticleListPage })));
const EditorPage = lazy(() => import("./modules/admin/editor/EditorPage").then((m) => ({ default: m.EditorPage })));
const CategoriesPage = lazy(() => import("./modules/admin/CategoriesPage").then((m) => ({ default: m.CategoriesPage })));
const TagsPage = lazy(() => import("./modules/admin/TagsPage").then((m) => ({ default: m.TagsPage })));

export interface RouteHandle {
  title: string;
}

const page = (path: string, title: string, element: ReactNode): RouteObject => ({
  path,
  element,
  handle: { title } satisfies RouteHandle,
});

export const routes: RouteObject[] = [
  {
    path: "/",
    Component: AppLayout,
    ErrorBoundary: RouteError,
    children: [
      { index: true, Component: HomePage },
      {
        path: "knowledge",
        handle: { title: "Knowledge" } satisfies RouteHandle,
        children: [
          { index: true, element: <KnowledgeListPage /> },
          // No title here: the article page sets its own breadcrumb.
          { path: ":slug", element: <ArticlePage /> },
        ],
      },
      page("favorites", "Favorites", <FavoritesPage />),
      {
        path: "tools",
        handle: { title: "Developer Tools" } satisfies RouteHandle,
        children: [
          { index: true, element: <ToolsPage /> },
          // No title here: the tool page sets its own breadcrumb.
          { path: ":slug", element: <ToolPage /> },
        ],
      },
      page("settings", "Settings", <SettingsPage />),
      {
        path: "admin",
        Component: AdminGate,
        handle: { title: "Admin" } satisfies RouteHandle,
        children: [
          { index: true, element: <AdminPage /> },
          {
            path: "knowledge",
            handle: { title: "Articles" } satisfies RouteHandle,
            children: [
              { index: true, element: <ArticleListPage /> },
              page("new", "New article", <EditorPage />),
              page(":id", "Edit article", <EditorPage />),
            ],
          },
          page("categories", "Categories", <CategoriesPage />),
          page("tags", "Tags", <TagsPage />),
        ],
      },
      page("*", "Page not found", <NotFoundPage />),
    ],
  },
];
