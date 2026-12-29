import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { matchRequestSchema } from "@/modules/matching/api";
import { listProgramsQuerySchema, programIdParamSchema } from "@/modules/programs/api";
import { ApiError, errorResponse, parseJsonBody, parseQuery } from "../http";

vi.mock("server-only", () => ({}));

const req = (url: string, init?: ConstructorParameters<typeof NextRequest>[1]) => new NextRequest(`http://test${url}`, init);
const body = async (r: Response) => (await r.json()) as { error: { code: string; message: string; details?: { path: string; message: string }[]; requestId: string } };

describe("errorResponse", () => {
  it("ApiError'ı kendi durum koduyla döndürür", async () => {
    const r = errorResponse(new ApiError("NOT_FOUND", "Yok"), "rid-1");
    expect(r.status).toBe(404);
    expect(r.headers.get("x-request-id")).toBe("rid-1");
    expect((await body(r)).error).toEqual({ code: "NOT_FOUND", message: "Yok", requestId: "rid-1" });
  });

  it("ZodError'ı 400 ve alan yollarıyla döndürür", async () => {
    const e = z.object({ a: z.object({ b: z.number() }) }).safeParse({ a: { b: "x" } }).error!;
    const r = errorResponse(e, "rid");
    expect(r.status).toBe(400);
    expect((await body(r)).error.details?.[0].path).toBe("a.b");
  });

  it("veritabanı erişilemezse 503 ve retry-after", async () => {
    const e = Object.assign(new Error("DatabaseNotReachable"), { code: "P2010" });
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = errorResponse(e, "rid");
    expect(r.status).toBe(503);
    expect(r.headers.get("retry-after")).toBe("10");
    spy.mockRestore();
  });

  it("beklenmeyen hatada iç ayrıntıyı sızdırmaz", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = errorResponse(new Error("password=gizli tablo xyz patladı"), "rid");
    const b = await body(r);
    expect(r.status).toBe(500);
    expect(JSON.stringify(b)).not.toContain("gizli");
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});

describe("parseQuery + listProgramsQuerySchema", () => {
  it("varsayılanları uygular", () => {
    expect(parseQuery(req("/api/programs"), listProgramsQuerySchema)).toMatchObject({ page: 1, pageSize: 20 });
  });
  it("virgüllü ve tekrarlanan parametreleri diziye çevirir", () => {
    const q = parseQuery(req("/api/programs?institution=KOSGEB,TICARET&supportType=HIBE&supportType=SGK_DESTEGI&verified=false"), listProgramsQuerySchema);
    expect(q.institution).toEqual(["KOSGEB", "TICARET"]);
    expect(q.supportType).toEqual(["HIBE", "SGK_DESTEGI"]);
    expect(q.verified).toBe(false);
  });
  it("geçersiz değerlerde 'query.' önekli ayrıntı verir", () => {
    try {
      parseQuery(req("/api/programs?pageSize=999&callStatus=ACIK&foo=1"), listProgramsQuerySchema);
      expect.unreachable();
    } catch (e) {
      const paths = (e as ApiError).details!.map((d) => d.path);
      expect(paths).toEqual(expect.arrayContaining(["query.pageSize", "query.callStatus.0", "query"]));
    }
  });
  it("program kimliği olarak UUID ve slug kabul eder, saçma değeri reddeder", () => {
    expect(programIdParamSchema.safeParse("ticaret-bakanligi-yurt-disi-fuar-destegi").success).toBe(true);
    expect(programIdParamSchema.safeParse("8b0c8f7e-1c2d-4e5f-9a0b-1c2d3e4f5a6b").success).toBe(true);
    expect(programIdParamSchema.safeParse("'; DROP TABLE--").success).toBe(false);
  });
});

describe("parseJsonBody + matchRequestSchema", () => {
  const post = (b: string, type = "application/json") => req("/api/match", { method: "POST", body: b, headers: { "content-type": type } });

  it("geçerli gövdeyi varsayılanlarla döndürür", async () => {
    const r = await parseJsonBody(post(JSON.stringify({ company: { provinceCode: "22" } })), matchRequestSchema);
    expect(r).toMatchObject({ sortBy: "score", includeNotEligible: true, company: { extraFacts: {}, documents: {} } });
  });
  it("JSON olmayan içerik tipini 415 ile reddeder", async () => {
    await expect(parseJsonBody(post("{}", "text/plain"), matchRequestSchema)).rejects.toMatchObject({ code: "UNSUPPORTED_MEDIA_TYPE", status: 415 });
  });
  it("bozuk JSON'u 400 INVALID_JSON ile reddeder", async () => {
    await expect(parseJsonBody(post("{company:"), matchRequestSchema)).rejects.toMatchObject({ code: "INVALID_JSON" });
  });
  it("64 KB'tan büyük gövdeyi 413 ile reddeder", async () => {
    await expect(parseJsonBody(post(JSON.stringify({ x: "a".repeat(70_000) })), matchRequestSchema)).rejects.toMatchObject({ status: 413 });
  });
  it("alan hatalarını yollarıyla birlikte toplar", async () => {
    const bad = { company: { provinceCode: "Edirne", employeeCount: -3, foundedAt: "21.12.2024", isExporter: false, exportRevenue: 10, bilinmeyen: 1 }, sortBy: "random" };
    try {
      await parseJsonBody(post(JSON.stringify(bad)), matchRequestSchema);
      expect.unreachable();
    } catch (e) {
      const paths = (e as ApiError).details!.map((d) => d.path);
      expect(paths).toEqual(expect.arrayContaining(["company.provinceCode", "company.employeeCount", "company.foundedAt", "company", "sortBy"]));
    }
  });
  it("çelişkili ihracat bilgisini yakalar", async () => {
    const r = matchRequestSchema.safeParse({ company: { isExporter: false, exportRevenue: 5 } });
    expect(r.error?.issues[0].path).toEqual(["company", "exportRevenue"]);
  });
});
