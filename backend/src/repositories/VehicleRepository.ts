import { and, asc, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import type {
  GarageEntryRecord,
  IAppDatabase,
  IVehicleRepository,
  PaginatedResult,
  VehicleListQuery,
  VehicleLocationRecord,
  VehicleRecord,
} from "../domain/interfaces/index.js";
import {
  pins,
  regions,
  userGarageVehicles,
  vehicleLocations,
  vehicles,
} from "../infrastructure/database/schema.js";

/**
 * Drizzle/PostgreSQL implementation of `IVehicleRepository`.
 */
export class VehicleRepository implements IVehicleRepository {
  private readonly database: IAppDatabase;

  constructor(database: IAppDatabase) {
    this.database = database;
  }

  public async listVehicles(
    query: VehicleListQuery
  ): Promise<PaginatedResult<VehicleRecord>> {
    const db = this.database.getDb();
    const conditions = [];

    if (query.vehicleClass) {
      conditions.push(eq(vehicles.vehicleClass, query.vehicleClass));
    }
    if (query.acquisitionMethod) {
      conditions.push(eq(vehicles.acquisitionMethod, query.acquisitionMethod));
    }
    if (query.keyClonerRequired !== undefined) {
      conditions.push(eq(vehicles.keyClonerRequired, query.keyClonerRequired));
    }
    if (query.wainkCompatible !== undefined) {
      conditions.push(eq(vehicles.wainkCompatible, query.wainkCompatible));
    }
    if (query.q?.trim()) {
      const pattern = `%${query.q.trim()}%`;
      conditions.push(
        or(
          ilike(vehicles.manufacturer, pattern),
          ilike(vehicles.modelName, pattern),
          ilike(vehicles.descriptionPt, pattern)
        )!
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const [countRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(whereClause);

    const rows = await db
      .select()
      .from(vehicles)
      .where(whereClause)
      .orderBy(asc(vehicles.manufacturer), asc(vehicles.modelName), asc(vehicles.id))
      .limit(query.limit)
      .offset(query.offset);

    const hydrated = await this.hydrateVehicles(rows);
    return {
      items: hydrated,
      total: countRow?.count ?? 0,
      limit: query.limit,
      offset: query.offset,
    };
  }

  public async findVehicleBySlug(slug: string): Promise<VehicleRecord | null> {
    const db = this.database.getDb();
    const [row] = await db
      .select()
      .from(vehicles)
      .where(eq(vehicles.slug, slug))
      .limit(1);

    if (!row) return null;
    const hydrated = await this.hydrateVehicles([row]);
    return hydrated[0] ?? null;
  }

  public async listVehiclesByPinId(pinId: number): Promise<VehicleRecord[]> {
    const db = this.database.getDb();
    const [locMatches, modShopMatches] = await Promise.all([
      db
        .select({ vehicleId: vehicleLocations.vehicleId })
        .from(vehicleLocations)
        .where(eq(vehicleLocations.pinId, pinId)),
      db
        .select({ id: vehicles.id })
        .from(vehicles)
        .where(eq(vehicles.recommendedModShopPinId, pinId)),
    ]);

    const vehicleIds = Array.from(
      new Set([
        ...locMatches.map((r) => r.vehicleId),
        ...modShopMatches.map((r) => r.id),
      ])
    );
    if (vehicleIds.length === 0) return [];

    const rows = await db
      .select()
      .from(vehicles)
      .where(inArray(vehicles.id, vehicleIds))
      .orderBy(asc(vehicles.manufacturer), asc(vehicles.modelName));

    return this.hydrateVehicles(rows);
  }

  public async existsVehicleById(vehicleId: number): Promise<boolean> {
    const [row] = await this.database
      .getDb()
      .select({ id: vehicles.id })
      .from(vehicles)
      .where(eq(vehicles.id, vehicleId))
      .limit(1);
    return Boolean(row);
  }

  public async listUserGarage(userId: number): Promise<GarageEntryRecord[]> {
    const rows = await this.database
      .getDb()
      .select({
        vehicleId: userGarageVehicles.vehicleId,
        nickname: userGarageVehicles.nickname,
        ownedAt: userGarageVehicles.ownedAt,
      })
      .from(userGarageVehicles)
      .where(eq(userGarageVehicles.userId, userId))
      .orderBy(desc(userGarageVehicles.ownedAt));
    return rows;
  }

  public async addToGarage(
    userId: number,
    vehicleId: number,
    nickname?: string | null
  ): Promise<GarageEntryRecord> {
    const now = Date.now();
    const [upserted] = await this.database
      .getDb()
      .insert(userGarageVehicles)
      .values({
        userId,
        vehicleId,
        nickname: nickname ?? null,
        ownedAt: now,
      })
      .onConflictDoUpdate({
        target: [userGarageVehicles.userId, userGarageVehicles.vehicleId],
        set: {
          nickname: nickname ?? null,
        },
      })
      .returning({
        vehicleId: userGarageVehicles.vehicleId,
        nickname: userGarageVehicles.nickname,
        ownedAt: userGarageVehicles.ownedAt,
      });

    if (!upserted) {
      throw new Error("Failed to save vehicle to garage.");
    }
    return upserted;
  }

  public async removeFromGarage(
    userId: number,
    vehicleId: number
  ): Promise<boolean> {
    const deleted = await this.database
      .getDb()
      .delete(userGarageVehicles)
      .where(
        and(
          eq(userGarageVehicles.userId, userId),
          eq(userGarageVehicles.vehicleId, vehicleId)
        )
      )
      .returning({ id: userGarageVehicles.id });
    return deleted.length > 0;
  }

  private async hydrateVehicles(
    rows: Array<typeof vehicles.$inferSelect>
  ): Promise<VehicleRecord[]> {
    if (rows.length === 0) return [];
    const db = this.database.getDb();
    const vehicleIds = rows.map((r) => r.id);
    const modShopIds = Array.from(
      new Set(
        rows
          .map((r) => r.recommendedModShopPinId)
          .filter((id): id is number => typeof id === "number")
      )
    );

    const [locRows, modShopRows] = await Promise.all([
      db
        .select({
          id: vehicleLocations.id,
          vehicleId: vehicleLocations.vehicleId,
          pinId: vehicleLocations.pinId,
          pinSlug: pins.slug,
          pinTitlePt: pins.titlePt,
          regionSlug: regions.slug,
          x: pins.x,
          y: pins.y,
          spawnType: vehicleLocations.spawnType,
          conditionPt: vehicleLocations.conditionPt,
          conditionEn: vehicleLocations.conditionEn,
        })
        .from(vehicleLocations)
        .innerJoin(pins, eq(pins.id, vehicleLocations.pinId))
        .leftJoin(regions, eq(regions.id, pins.regionId))
        .where(inArray(vehicleLocations.vehicleId, vehicleIds))
        .orderBy(asc(vehicleLocations.id)),
      modShopIds.length > 0
        ? db
            .select({
              id: pins.id,
              slug: pins.slug,
              titlePt: pins.titlePt,
            })
            .from(pins)
            .where(inArray(pins.id, modShopIds))
        : Promise.resolve([]),
    ]);

    const modShopById = new Map(modShopRows.map((p) => [p.id, p]));
    const locsByVehicleId = new Map<number, VehicleLocationRecord[]>();

    for (const loc of locRows) {
      const list = locsByVehicleId.get(loc.vehicleId) ?? [];
      list.push({
        id: loc.id,
        pinId: loc.pinId,
        pinSlug: loc.pinSlug,
        pinTitlePt: loc.pinTitlePt,
        regionSlug: loc.regionSlug ?? null,
        x: loc.x,
        y: loc.y,
        spawnType: loc.spawnType,
        conditionPt: loc.conditionPt ?? null,
        conditionEn: loc.conditionEn ?? null,
      });
      locsByVehicleId.set(loc.vehicleId, list);
    }

    return rows.map((row) => {
      const modShop = row.recommendedModShopPinId
        ? modShopById.get(row.recommendedModShopPinId)
        : undefined;
      return {
        ...row,
        recommendedModShopPinSlug: modShop?.slug ?? null,
        recommendedModShopTitlePt: modShop?.titlePt ?? null,
        locations: locsByVehicleId.get(row.id) ?? [],
      };
    });
  }
}
