import type { RouteObject } from "react-router-dom";
import { ConsoleShell } from "./components/ConsoleShell";
import { PublicShell } from "./components/PublicShell";
import { Loading } from "./components/states";
import { WorkerShell } from "./components/worker/WorkerShell";

type PageModule = { default: React.ComponentType };
const page = (load: () => Promise<PageModule>) => async () => ({ Component: (await load()).default });

export const routes: RouteObject[] = [
  {
    HydrateFallback: Loading,
    element: <PublicShell />,
    children: [
      { path: "/", lazy: page(() => import("./pages/public/Landing")) },
      { path: "/how-it-works", lazy: page(() => import("./pages/public/HowItWorks")) },
      { path: "/trust", lazy: page(() => import("./pages/public/Trust")) },
      { path: "/evaluation", lazy: page(() => import("./pages/public/Evaluation")) },
      { path: "/demo", lazy: page(() => import("./pages/public/Demo")) },
      { path: "/audit/:id", lazy: page(() => import("./pages/public/Audit")) },
      { path: "*", lazy: page(() => import("./pages/public/NotFound")) },
    ],
  },
  {
    HydrateFallback: Loading,
    element: <WorkerShell />,
    children: [
      { path: "/app", lazy: page(() => import("./pages/worker/Start")) },
      { path: "/app/s/:id", lazy: page(() => import("./pages/worker/Guide")) },
      { path: "/app/s/:id/issues", lazy: page(() => import("./pages/worker/Issues")) },
      { path: "/app/s/:id/dossier", lazy: page(() => import("./pages/worker/DossierPage")) },
    ],
  },
  {
    HydrateFallback: Loading,
    element: <ConsoleShell />,
    children: [
      { path: "/review", lazy: page(() => import("./pages/review/Queue")) },
      { path: "/review/escalations", lazy: page(() => import("./pages/review/Escalations")) },
      { path: "/review/insights", lazy: page(() => import("./pages/review/Insights")) },
      { path: "/studio", lazy: page(() => import("./pages/studio/Studio")) },
      { path: "/review/:id", lazy: page(() => import("./pages/review/Record")) },
    ],
  },
];
