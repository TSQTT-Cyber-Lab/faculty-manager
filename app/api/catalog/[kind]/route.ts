import { KINDS, type FieldDef, type KindDef } from "@/lib/catalog";
import { pool, transaction } from "@/lib/db";
import { ApiError, guard, id, num, readJson, route, str } from "@/lib/http";

type Ctx = { params: Promise<{ kind: string }> };

async function kindOf({ params }: Ctx): Promise<KindDef> {
  const kind = (await params).kind;
  if (!Object.hasOwn(KINDS, kind)) throw new ApiError(404, "Danh mục không tồn tại.");
  return KINDS[kind as keyof typeof KINDS];
}

function parse(field: FieldDef, value: unknown) {
  switch (field.type) {
    case "text":
      return str(value, field.label, 200);
    case "number":
      return num(value, field.label, field.min ?? 0, field.max);
    case "lecturer":
      return id(value, field.label);
    case "checkbox":
      if (typeof value !== "boolean") throw new ApiError(400, `${field.label} không hợp lệ.`);
      return value;
  }
}

const keyOf = (def: KindDef, raw: string | null) =>
  def.pk === "id" ? id(raw, "Mã") : str(raw, "Mã", 100);

// Only one semester may be current at a time.
const SINGLE_ACTIVE = "update semesters set is_active = false where id <> $1";

export const POST = route(async (request: Request, ctx: Ctx) => {
  await guard(request, { adminOnly: true });
  const def = await kindOf(ctx);
  const body = await readJson(request);
  const values = def.fields.map((field) => parse(field, body[field.key]));
  const cols = def.fields.map((field) => field.col);

  await transaction(async (client) => {
    if (def.scoped) {
      const semester = await client.query<{ id: number }>("select id from semesters where name = $1", [str(body.semester, "Học kỳ", 100)]);
      if (!semester.rows[0]) throw new ApiError(404, "Không tìm thấy học kỳ.");
      cols.push("semester_id");
      values.push(semester.rows[0].id);
    }
    const marks = values.map((_, i) => `$${i + 1}`).join(", ");
    const created = await client.query<{ k: number | string }>(
      `insert into ${def.table} (${cols.join(", ")}) values (${marks}) returning ${def.pk} as k`,
      values
    );
    if (def.table === "semesters" && body.isActive === true) await client.query(SINGLE_ACTIVE, [created.rows[0].k]);
  });
  return Response.json({ ok: true }, { status: 201 });
});

export const PATCH = route(async (request: Request, ctx: Ctx) => {
  await guard(request, { adminOnly: true });
  const def = await kindOf(ctx);
  const key = keyOf(def, new URL(request.url).searchParams.get("id"));
  const body = await readJson(request);
  const fields = def.fields.filter((field) => !field.fixed);
  const values = fields.map((field) => parse(field, body[field.key]));

  await transaction(async (client) => {
    const sets = fields.map((field, i) => `${field.col} = $${i + 1}`).join(", ");
    const updated = await client.query(`update ${def.table} set ${sets} where ${def.pk} = $${values.length + 1}`, [...values, key]);
    if (!updated.rowCount) throw new ApiError(404, "Không tìm thấy bản ghi.");
    if (def.table === "semesters" && body.isActive === true) await client.query(SINGLE_ACTIVE, [key]);
  });
  return Response.json({ ok: true });
});

export const DELETE = route(async (request: Request, ctx: Ctx) => {
  await guard(request, { adminOnly: true });
  const def = await kindOf(ctx);
  const key = keyOf(def, new URL(request.url).searchParams.get("id"));
  const result = await pool.query(`delete from ${def.table} where ${def.pk} = $1`, [key]);
  if (!result.rowCount) throw new ApiError(404, "Không tìm thấy bản ghi.");
  return Response.json({ deleted: true });
});
