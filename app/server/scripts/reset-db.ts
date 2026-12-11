import { resetAndSeed } from "../src/seed.js";
import { db } from "../src/db.js";

resetAndSeed();
// eslint-disable-next-line no-console
console.log("reset-db: database rebuilt and reseeded.");
db.close();
