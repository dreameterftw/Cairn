import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { usePrefs } from "../lib/prefs";
import { renderAt } from "./render";

beforeEach(() => {
  usePrefs.setState({ lang: "en" });
  window.scrollTo = vi.fn() as typeof window.scrollTo;
});

test("landing offers both apps and all five stress conditions", async () => {
  renderAt("/");
  expect(await screen.findByRole("link", { name: "Try the worker app" })).toHaveAttribute("href", "/app");
  expect(screen.getByRole("link", { name: "Open reviewer console" })).toHaveAttribute("href", "/review");
  expect(screen.getAllByRole("link").filter((a) => a.getAttribute("href")?.startsWith("/demo?run="))).toHaveLength(5);
});

test("language toggle switches to Hindi and is remembered", async () => {
  renderAt("/");
  await userEvent.click(await screen.findByRole("button", { name: "हिंदी" }));
  expect(await screen.findByRole("link", { name: "वर्कर ऐप चलाएँ" })).toBeInTheDocument();
  expect(localStorage.getItem("cairn-prefs")).toContain('"lang":"hi"');
});

test("trust page states the authority boundary", async () => {
  renderAt("/trust");
  expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("never decide");
});
