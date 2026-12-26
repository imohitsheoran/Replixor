import { defineStorage } from "@aws-amplify/backend";

/**
 * Private per-user upload area. Company-shared access is intentionally not
 * enabled until server-enforced tenant membership authorization is in place.
 */
export const storage = defineStorage({
  name: "replixorPrivateFiles",
  access: (allow) => ({
    "users/{entity_id}/*": [
      allow.entity("identity").to(["read", "write", "delete"]),
    ],
  }),
});
