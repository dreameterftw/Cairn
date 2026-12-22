import type { RouteObject } from "react-router-dom";
import { PublicShell } from "./components/PublicShell";
import { Loading } from "./components/states";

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
];
