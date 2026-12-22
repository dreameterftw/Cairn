import "fake-indexeddb/auto";
import { beforeEach, expect, test, vi } from "vitest";
import { useQueue } from "../lib/queue";

const answer = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

beforeEach(async () => {
  await useQueue.getState().load();
  for (const item of useQueue.getState().items) await useQueue.getState().discard(item.id);
});

test("items wait in order, survive a failed send and keep the same request id", async () => {
  const { add } = useQueue.getState();
  await add("s1", { kind: "text", text: "first" });
  await add("s1", { kind: "text", text: "second" });

  const sent: string[] = [];
  const network = vi.fn<typeof fetch>().mockRejectedValueOnce(new TypeError("offline"));
  vi.stubGlobal("fetch", network);
  await useQueue.getState().flush(() => undefined);
  expect(network).toHaveBeenCalledTimes(1);
  expect(useQueue.getState().items).toHaveLength(2);
  const firstTry = (network.mock.calls[0][1]?.body as FormData).get("request_id");

  network.mockImplementation(async (_, init) => {
    sent.push(String((init?.body as FormData).get("text")));
    return answer(200, { id: "s1" });
  });
  await useQueue.getState().flush(() => undefined);
  expect(sent).toEqual(["first", "second"]);
  expect((network.mock.calls[1][1]?.body as FormData).get("request_id")).toBe(firstTry);
  expect(useQueue.getState().items).toEqual([]);
});

test("an item the server refuses is kept and explained, not lost", async () => {
  await useQueue.getState().add("s1", { kind: "text", text: "late" });
  vi.stubGlobal("fetch", vi.fn(async () => answer(409, { detail: "This record was already sent" })));
  await useQueue.getState().flush(() => undefined);
  expect(useQueue.getState().items[0].refused).toBe("This record was already sent");
});
