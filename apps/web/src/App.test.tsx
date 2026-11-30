import { renderToString } from "react-dom/server";
import { expect, it } from "vitest";
import { App } from "./App";

it("hiện tên sản phẩm", () => { expect(renderToString(<App />)).toContain("DevSpace"); });
