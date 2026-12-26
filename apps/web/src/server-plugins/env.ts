import { config } from "dotenv";
import { definePlugin } from "nitro";
import { applyAppTimezone } from "../utils/timezone";

config({ path: [".env.local", ".env"] });
applyAppTimezone();

export default definePlugin(() => {});
