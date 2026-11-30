import type { ReactNode } from "react";
import type { RouteObject } from "react-router";
import { AppLayout } from "./layout/AppLayout";
import { RouteError } from "./layout/RouteError";
import { AdminPage } from "./modules/admin/AdminPage";
import { SettingsPage } from "./modules/settings/SettingsPage";
import { HomePage } from "./pages/HomePage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { PlaceholderPage } from "./pages/PlaceholderPage";

export interface RouteHandle {
  title: string;
}

const page = (path: string, title: string, element: ReactNode): RouteObject => ({
  path,
  element,
  handle: { title } satisfies RouteHandle,
});
const placeholder = (path: string, title: string, message: string) =>
  page(path, title, <PlaceholderPage title={title} message={message} />);

export const routes: RouteObject[] = [
  {
    path: "/",
    Component: AppLayout,
    ErrorBoundary: RouteError,
    children: [
      { index: true, Component: HomePage },
      placeholder("knowledge", "Knowledge", "No articles yet."),
      placeholder("favorites", "Favorites", "No favorites yet."),
      placeholder("tools", "Developer Tools", "No tools yet."),
      page("settings", "Settings", <SettingsPage />),
      page("admin", "Admin", <AdminPage />),
      page("*", "Page not found", <NotFoundPage />),
    ],
  },
];
