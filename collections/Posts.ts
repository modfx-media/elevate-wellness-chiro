import type { CollectionConfig } from "payload";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import { authenticated, authenticatedOrPublished } from "./access";
import { draftVersions, migratedContentFields, previewAdmin, routingFields } from "./contentFields";
import { cmsCollectionHooks } from "../lib/cms/revalidate";
import { normalizeRoutingData } from "../lib/cms/paths";

export const Posts: CollectionConfig = {
  slug: "posts",
  hooks: {
    ...cmsCollectionHooks("posts"),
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
          fields: [
            {
              name: "content",
              type: "richText",
              label: "Article",
              editor: lexicalEditor(),
              admin: {
                description:
                  "Article body. Use the image button to upload inline images. The featured image is the SEO image.",
              },
            },
            ...migratedContentFields,
          ],
        },
      ],
    },
  ],
  versions: draftVersions,
};
