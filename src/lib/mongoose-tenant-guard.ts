import { type Aggregate, type Query, type Schema, Types } from "mongoose";

function isConcreteOrgId(value: unknown): boolean {
  if (value instanceof Types.ObjectId) return true;
  if (typeof value === "string" && value.trim().length > 0) {
    return Types.ObjectId.isValid(value);
  }
  return false;
}

const GUARDED_QUERY_REGEX =
  /^(find|findOne|findOneAndUpdate|findOneAndDelete|findOneAndReplace|updateOne|updateMany|deleteOne|deleteMany|replaceOne|countDocuments|distinct|exists)$/;

export function tenantIsolationPlugin(schema: Schema) {
  schema.pre(
    GUARDED_QUERY_REGEX,
    { query: true, document: false },
    function (this: Query<unknown, unknown>) {
      const options = this.getOptions() as { allowCrossTenant?: boolean };
      if (options?.allowCrossTenant === true) return;

      const filter = this.getFilter() as Record<string, unknown> | undefined;
      if (!filter || !isConcreteOrgId(filter.orgId)) {
        throw new Error(
          `Tenant isolation error: ${this.model.modelName} query requires a concrete orgId filter`
        );
      }
    }
  );

  schema.pre("aggregate", function (this: Aggregate<unknown[]>) {
    const options = this.options as { allowCrossTenant?: boolean } | undefined;
    if (options?.allowCrossTenant === true) return;

    const first = this.pipeline()[0] as
      | { $match?: Record<string, unknown> }
      | undefined;
    if (!first?.$match || !isConcreteOrgId(first.$match.orgId)) {
      throw new Error(
        `Tenant isolation error: ${this.model().modelName}.aggregate requires a leading $match stage with a concrete orgId`
      );
    }
  });
}
