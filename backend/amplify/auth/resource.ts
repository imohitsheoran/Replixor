import { defineAuth } from "@aws-amplify/backend";

/**
 * REPLIXOR identity foundation.
 * Company profile and membership data live in the data layer; never store
 * passwords or authentication tokens in application records.
 */
export const auth = defineAuth({
  loginWith: {
    email: true,
  },
});
