import { handler } from "@/server/http";
import * as race from "@/server/services/racelab.service";

export const POST = handler({ auth: true }, async ({ user, meta }) => Response.json({ deleted: await race.resetRaceLab(user, meta) }));
