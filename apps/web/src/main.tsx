import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { applyPrefs, usePrefs } from "./lib/prefs";
import { routes } from "./routes";
import "./styles.css";

applyPrefs(usePrefs.getState());
usePrefs.subscribe(applyPrefs);
window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => applyPrefs(usePrefs.getState()));

const queries = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } });
const router = createBrowserRouter(routes);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queries}><RouterProvider router={router} /></QueryClientProvider>
  </StrictMode>,
);
