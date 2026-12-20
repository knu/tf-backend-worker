import { describe, expect, it } from "vitest";
import { SELF } from "cloudflare:test";

describe("worker", () => {
  const authHeaders = (username: string, password: string) => {
    return {
      Authorization: `Basic ${btoa(`${username}:${password}`)}`,
    };
  };
  const defaultHeaders = authHeaders("user", "pass");
  const doRequest = (
    method: string,
    url: string,
    options: RequestInit = {},
  ) => {
    const req = new Request(url, {
      method,
      headers: defaultHeaders,
      ...options,
    });
    return SELF.fetch(req);
  };

  describe("authorization", () => {
    describe("without authorization", () => {
      it.each(["foo", "nested/foo"])("returns 401 for %s", async (path) => {
        const res = await doRequest("GET", `http://localhost/${path}`, {
          headers: {},
        });

        expect(res.status).toBe(401);
      });
    });

    describe("with wrong authorization", () => {
      it.each(["foo", "nested/foo"])("returns 401 for %s", async (path) => {
        const res = await doRequest("GET", `http://localhost/${path}`, {
          headers: authHeaders("wronguser", "wrongpassword"),
        });

        expect(res.status).toBe(401);
      });
    });

    describe("with correct authorization", () => {
      it.each(["foo", "nested/foo"])(
        "returns a non-401 response for %s",
        async (path) => {
          const res = await doRequest("GET", `http://localhost/${path}`);

          expect(res.status).toBe(404);
        },
      );
    });
  });

  describe("locking", () => {
    it("works", async () => {
      let res;

      res = await doRequest("LOCK", "http://localhost/foo");
      expect(res.ok).toBe(true);

      res = await doRequest("LOCK", "http://localhost/foo");
      expect(res.ok).toBe(false);
      expect(res.status).toBe(423);

      res = await doRequest("UNLOCK", "http://localhost/foo");
      expect(res.ok).toBe(true);

      res = await doRequest("UNLOCK", "http://localhost/foo");
      expect(res.ok).toBe(true);
    });
  });

  describe("CRUD", () => {
    it.each(["foo", "nested/foo"])("works for %s", async (path) => {
      let res;
      const data = { foo: "bar" };

      res = await doRequest("LOCK", `http://localhost/${path}`);
      expect(res.ok).toBe(true);

      res = await doRequest("POST", `http://localhost/${path}`, {
        body: JSON.stringify(data),
      });

      res = await doRequest("GET", `http://localhost/${path}`);
      expect(res.ok).toBe(true);
      expect(await res.json()).toEqual(data);

      res = await doRequest("UNLOCK", `http://localhost/${path}`);
      expect(res.ok).toBe(true);

      res = await doRequest("DELETE", `http://localhost/${path}`);
      expect(res.ok).toBe(true);

      res = await doRequest("GET", `http://localhost/${path}`);
      expect(res.status).toBe(404);
    });
  });
});
