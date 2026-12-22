import type { RouteObject } from "react-router-dom";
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
];
