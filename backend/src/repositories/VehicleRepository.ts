import { and, asc, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import type {
  CreateVehicleRepoInput,
  GarageEntryRecord,
  IAppDatabase,
  IVehicleRepository,
  PaginatedResult,
  UpdateVehicleAdminRepoInput,
  VehicleListQuery,
  VehicleLocationRecord,
  VehicleRecord,
} from "../domain/interfaces/index.js";
import {
  pins,
  regions,
  userGarageVehicles,
  userVehicleVotes,
  users,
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
    const conditions = [eq(vehicles.status, "approved")];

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

    const whereClause = and(...conditions);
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
    return this.findVehicleBySlugInternal(slug, false);
  }

  private async findVehicleBySlugInternal(
    slug: string,
    includeNonApproved: boolean
  ): Promise<VehicleRecord | null> {
    const db = this.database.getDb();
    const [row] = await db
      .select()
      .from(vehicles)
      .where(
        includeNonApproved
          ? eq(vehicles.slug, slug)
          : and(eq(vehicles.slug, slug), eq(vehicles.status, "approved"))
      )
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
        .where(
          and(
            eq(vehicles.recommendedModShopPinId, pinId),
            eq(vehicles.status, "approved")
          )
        ),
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
      .where(and(inArray(vehicles.id, vehicleIds), eq(vehicles.status, "approved")))
      .orderBy(asc(vehicles.manufacturer), asc(vehicles.modelName));

    return this.hydrateVehicles(rows);
  }

  public async existsVehicleById(vehicleId: number): Promise<boolean> {
    const [row] = await this.database
      .getDb()
      .select({ id: vehicles.id })
      .from(vehicles)
      .where(and(eq(vehicles.id, vehicleId), eq(vehicles.status, "approved")))
      .limit(1);
    return Boolean(row);
  }

  public async createVehicle(
    input: CreateVehicleRepoInput
  ): Promise<VehicleRecord> {
    const createdSlug = await this.database.withTransaction(async (tx) => {
      const now = Date.now();
      const [created] = await tx
        .insert(vehicles)
        .values({
          slug: input.slug,
          manufacturer: input.manufacturer,
          modelName: input.modelName,
          vehicleClass: input.vehicleClass,
          acquisitionMethod: input.acquisitionMethod,
          priceUsd: input.priceUsd ?? null,
          topSpeedMph: input.topSpeedMph ?? null,
          accelerationScore: input.accelerationScore ?? null,
          handlingScore: input.handlingScore ?? null,
          keyClonerRequired: input.keyClonerRequired,
          wainkCompatible: input.wainkCompatible,
          recommendedModShopPinId: input.recommendedModShopPinId ?? null,
          imageUrl: input.imageUrl ?? input.imageUrls?.[0] ?? null,
          imageUrls:
            input.imageUrls && input.imageUrls.length > 0
              ? input.imageUrls
              : input.imageUrl
                ? [input.imageUrl]
                : [],
          videoUrl: input.videoUrl ?? null,
          descriptionPt: input.descriptionPt,
          descriptionEn: input.descriptionEn ?? null,
          authorUserId: input.authorUserId,
          verified: input.verified,
          status: input.status,
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      if (!created) {
        throw new Error("Failed to insert vehicle.");
      }

      if (input.locations.length > 0) {
        await tx.insert(vehicleLocations).values(
          input.locations.map((loc) => ({
            vehicleId: created.id,
            pinId: loc.pinId,
            spawnType: loc.spawnType,
            conditionPt: loc.conditionPt ?? null,
            conditionEn: loc.conditionEn ?? null,
            createdAt: now,
          }))
        );
      }

      return created.slug;
    });

    const reloaded = await this.findVehicleBySlugInternal(createdSlug, true);
    if (!reloaded) {
      throw new Error("Created vehicle could not be reloaded.");
    }
    return reloaded;
  }

  public async listVehiclesByStatus(
    status: "pending" | "approved" | "rejected"
  ): Promise<VehicleRecord[]> {
    const rows = await this.database
      .getDb()
      .select()
      .from(vehicles)
      .where(eq(vehicles.status, status))
      .orderBy(desc(vehicles.createdAt), desc(vehicles.id))
      .limit(100);

    return this.hydrateVehicles(rows);
  }

  public async reviewVehicle(
    id: number,
    decision: "approved" | "rejected"
  ): Promise<VehicleRecord | null> {
    const [updated] = await this.database
      .getDb()
      .update(vehicles)
      .set({
        status: decision,
        verified: decision === "approved",
        updatedAt: Date.now(),
      })
      .where(eq(vehicles.id, id))
      .returning();

    if (!updated) return null;
    const hydrated = await this.hydrateVehicles([updated]);
    return hydrated[0] ?? null;
  }

  public async updateVehicle(
    id: number,
    input: UpdateVehicleAdminRepoInput
  ): Promise<VehicleRecord | null> {
    const db = this.database.getDb();
    const updateSet: Partial<typeof vehicles.$inferInsert> = {
      updatedAt: Date.now(),
    };
    if (input.manufacturer !== undefined) updateSet.manufacturer = input.manufacturer;
    if (input.modelName !== undefined) updateSet.modelName = input.modelName;
    if (input.vehicleClass !== undefined) updateSet.vehicleClass = input.vehicleClass;
    if (input.acquisitionMethod !== undefined) {
      updateSet.acquisitionMethod = input.acquisitionMethod;
    }
    if (input.priceUsd !== undefined) updateSet.priceUsd = input.priceUsd;
    if (input.topSpeedMph !== undefined) updateSet.topSpeedMph = input.topSpeedMph;
    if (input.accelerationScore !== undefined) {
      updateSet.accelerationScore = input.accelerationScore;
    }
    if (input.handlingScore !== undefined) updateSet.handlingScore = input.handlingScore;
    if (input.keyClonerRequired !== undefined) {
      updateSet.keyClonerRequired = input.keyClonerRequired;
    }
    if (input.wainkCompatible !== undefined) {
      updateSet.wainkCompatible = input.wainkCompatible;
    }
    if (input.imageUrl !== undefined) updateSet.imageUrl = input.imageUrl;
    if (input.imageUrls !== undefined) {
      updateSet.imageUrls = input.imageUrls;
      if (input.imageUrl === undefined) {
        updateSet.imageUrl = input.imageUrls[0] ?? null;
      }
    }
    if (input.videoUrl !== undefined) updateSet.videoUrl = input.videoUrl;
    if (input.descriptionPt !== undefined) updateSet.descriptionPt = input.descriptionPt;
    if (input.descriptionEn !== undefined) updateSet.descriptionEn = input.descriptionEn;
    if (input.verified !== undefined) updateSet.verified = input.verified;
    if (input.status !== undefined) updateSet.status = input.status;

    const [updated] = await db
      .update(vehicles)
      .set(updateSet)
      .where(eq(vehicles.id, id))
      .returning();

    if (!updated) return null;
    const hydrated = await this.hydrateVehicles([updated]);
    return hydrated[0] ?? null;
  }

  public async deleteVehicle(id: number): Promise<boolean> {
    const deleted = await this.database
      .getDb()
      .delete(vehicles)
      .where(eq(vehicles.id, id))
      .returning({ id: vehicles.id });
    return deleted.length > 0;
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

  public async listUserGarageVehicles(userId: number): Promise<VehicleRecord[]> {
    const rows = await this.database
      .getDb()
      .select({ vehicle: vehicles })
      .from(userGarageVehicles)
      .innerJoin(vehicles, eq(vehicles.id, userGarageVehicles.vehicleId))
      .where(
        and(
          eq(userGarageVehicles.userId, userId),
          eq(vehicles.status, "approved")
        )
      )
      .orderBy(desc(userGarageVehicles.ownedAt))
      .limit(100);
    return this.hydrateVehicles(rows.map((r) => r.vehicle));
  }

  public async listUserLikedVehicles(userId: number): Promise<VehicleRecord[]> {
    const rows = await this.database
      .getDb()
      .select({ vehicle: vehicles })
      .from(userVehicleVotes)
      .innerJoin(vehicles, eq(vehicles.id, userVehicleVotes.vehicleId))
      .where(
        and(
          eq(userVehicleVotes.userId, userId),
          eq(vehicles.status, "approved")
        )
      )
      .orderBy(desc(userVehicleVotes.createdAt))
      .limit(100);
    return this.hydrateVehicles(rows.map((r) => r.vehicle));
  }

  public async toggleVehicleVote(
    slug: string,
    userId: number
  ): Promise<{
    vehicleId: number;
    slug: string;
    voted: boolean;
    votesCount: number;
  } | null> {
    return this.database.withTransaction(async (tx) => {
      const [vehicle] = await tx
        .select({
          id: vehicles.id,
          slug: vehicles.slug,
        })
        .from(vehicles)
        .where(and(eq(vehicles.slug, slug), eq(vehicles.status, "approved")))
        .limit(1);

      if (!vehicle) return null;

      const [existing] = await tx
        .select({ id: userVehicleVotes.id })
        .from(userVehicleVotes)
        .where(
          and(
            eq(userVehicleVotes.userId, userId),
            eq(userVehicleVotes.vehicleId, vehicle.id)
          )
        )
        .limit(1);

      const now = Date.now();
      let voted: boolean;

      if (existing) {
        await tx
          .delete(userVehicleVotes)
          .where(eq(userVehicleVotes.id, existing.id));
        voted = false;
      } else {
        await tx.insert(userVehicleVotes).values({
          userId,
          vehicleId: vehicle.id,
          createdAt: now,
        });
        voted = true;
      }

      const [countRow] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(userVehicleVotes)
        .where(eq(userVehicleVotes.vehicleId, vehicle.id));
      const nextVotesCount = countRow?.count ?? 0;

      await tx
        .update(vehicles)
        .set({ votesCount: nextVotesCount, updatedAt: now })
        .where(eq(vehicles.id, vehicle.id));

      return {
        vehicleId: vehicle.id,
        slug: vehicle.slug,
        voted,
        votesCount: nextVotesCount,
      };
    });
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

    const authorIds = Array.from(
      new Set(
        rows
          .map((r) => r.authorUserId)
          .filter((id): id is number => typeof id === "number")
      )
    );

    const [locRows, modShopRows, authorRows] = await Promise.all([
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
      authorIds.length > 0
        ? db
            .select({
              id: users.id,
              username: users.username,
            })
            .from(users)
            .where(inArray(users.id, authorIds))
        : Promise.resolve([]),
    ]);

    const modShopById = new Map(modShopRows.map((p) => [p.id, p]));
    const authorById = new Map(authorRows.map((u) => [u.id, u.username]));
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
      const imageUrls =
        Array.isArray(row.imageUrls) && row.imageUrls.length > 0
          ? row.imageUrls
          : row.imageUrl
            ? [row.imageUrl]
            : [];
      return {
        ...row,
        imageUrl: row.imageUrl ?? imageUrls[0] ?? null,
        imageUrls,
        videoUrl: row.videoUrl ?? null,
        authorUsername: row.authorUserId
          ? (authorById.get(row.authorUserId) ?? null)
          : null,
        recommendedModShopPinSlug: modShop?.slug ?? null,
        recommendedModShopTitlePt: modShop?.titlePt ?? null,
        locations: locsByVehicleId.get(row.id) ?? [],
      };
    });
  }
}
