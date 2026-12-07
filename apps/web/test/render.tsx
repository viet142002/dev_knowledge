import { render } from "@testing-library/react";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { routes } from "../src/routes";
// Lazy pages: loaded up front so the first findBy* in a test does not wait for the transform.
import "../src/modules/admin/AdminPage";
import "../src/modules/admin/ArticleListPage";
import "../src/modules/admin/editor/EditorPage";
import "../src/modules/admin/CategoriesPage";
import "../src/modules/admin/TagsPage";
import "../src/modules/markdown/Markdown";
import "../src/modules/search/CommandPalette";
import "../src/modules/tools/case-converter/Tool";

export function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}
