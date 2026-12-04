import { activityResolvers } from "./activity.resolvers.js";
import { authResolvers } from "./auth.resolvers.js";
import { dashboardResolvers } from "./dashboard.resolvers.js";
import { resourceResolvers } from "./resource.resolvers.js";
import { telemetryResolvers } from "./telemetry.resolvers.js";

export const resolvers = {
  Query: {
    ...authResolvers.Query,
    ...resourceResolvers.Query,
    ...dashboardResolvers.Query,
    ...activityResolvers.Query,
    ...telemetryResolvers.Query,
  },
  Mutation: {
    ...authResolvers.Mutation,
    ...resourceResolvers.Mutation,
  },
  User: authResolvers.User,
  Resource: resourceResolvers.Resource,
  ActivityEvent: activityResolvers.ActivityEvent,
  TelemetryReading: telemetryResolvers.TelemetryReading,
};
