import type { CollectionConfig } from "payload";
import { authenticated, authenticatedOrPublished } from "./access";
import { draftVersions, migratedContentFields, previewAdmin, routingFields } from "./contentFields";
import { cmsCollectionHooks } from "../lib/cms/revalidate";
import { normalizeRoutingData } from "../lib/cms/paths";

export const Pages: CollectionConfig = {
  slug: "pages",
  hooks: {
    ...cmsCollectionHooks("pages"),
    beforeValidate: [
      ({ data }) => (data ? normalizeRoutingData(data) : data),
    ],
  },
  access: {
    create: authenticated,
    delete: authenticated,
    read: authenticatedOrPublished,
    update: authenticated,
  },
  admin: previewAdmin,
  fields: [
    ...routingFields,
    {
      type: "tabs",
      tabs: [
        {
          label: "Content",
          fields: migratedContentFields,
        },
      ],
    },
  ],
  versions: draftVersions,
};
