export type {
  WorkflowRoleRequest as RoleRequest,
  WorkflowSession,
} from "@earth-stories/story-schema";
import type { WorkflowSession } from "@earth-stories/story-schema";
export type WorkflowModel = WorkflowSession["model"];
export type RoleResponse = Awaited<ReturnType<WorkflowModel["invoke"]>>;
