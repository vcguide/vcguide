import bcrypt from "bcryptjs";
import type { IPasswordHasher } from "../../domain/interfaces/index.js";

const BCRYPT_SALT_ROUNDS = 12;
const DUMMY_BCRYPT_HASH = bcrypt.hashSync(
  "gta6maps_dummy_constant_time_verification_guard",
  BCRYPT_SALT_ROUNDS
);

/**
 * Infrastructure `IPasswordHasher` backed by `bcryptjs` (salt rounds = 12)
 * with constant-time dummy verification for unknown user lookups.
 */
export class BcryptPasswordHasher implements IPasswordHasher {
  public async hash(plain: string): Promise<string> {
    return bcrypt.hash(plain, BCRYPT_SALT_ROUNDS);
  }

  public async compare(plain: string, hashed: string): Promise<boolean> {
    return bcrypt.compare(plain, hashed);
  }

  public async compareDummy(plain: string): Promise<void> {
    await bcrypt.compare(plain, DUMMY_BCRYPT_HASH);
  }
}
