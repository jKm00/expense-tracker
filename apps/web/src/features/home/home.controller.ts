import { singleFlight } from "@/lib/tanstack-query/single-flight";
import { HOME_QUERY_KEY } from "@/features/home/home.queries";
import { SHORTCUT_QUERY_KEY } from "@/features/shortcuts/shortcuts.queries";
import { createServerFn } from "@tanstack/react-start";
import { authenticated } from "../auth/auth.utils";
import { homeService } from "./home.service";
import { saveHomeConfigSchema } from "./home.dtos";

const getHomeWidgets = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .handler(async ({ context }) => {
    return await homeService.getHomeWidgets(context.user.id);
  });

const saveHomeConfig = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [HOME_QUERY_KEY, SHORTCUT_QUERY_KEY])])
  .validator(saveHomeConfigSchema)
  .handler(async ({ context, data }) => {
    return await homeService.saveHomeConfig(context.user.id, data);
  });

export const homeController = {
  getHomeWidgets,
  saveHomeConfig,
};
