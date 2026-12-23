import { costLimitPlugin } from "@escape.tech/graphql-armor-cost-limit";
import { maxAliasesPlugin } from "@escape.tech/graphql-armor-max-aliases";
import { maxDepthPlugin } from "@escape.tech/graphql-armor-max-depth";
import { maxTokensPlugin } from "@escape.tech/graphql-armor-max-tokens";
import { createYoga } from "graphql-yoga";

import type { GraphQLContext } from "./builder";
import { useReadOnlyAccounts } from "./read-only";
import { schema } from "./schema";

// The deepest client query (feed > items > exercises > sets > id) is five levels.
export const MAX_QUERY_DEPTH = 8;

export const yoga = createYoga<GraphQLContext>({
  schema,
  graphqlEndpoint: "/graphql",
  graphiql: process.env.NODE_ENV !== "production",
  landingPage: false,
  // Without these one request could ask for the whole graph, nested or aliased many times over.
  plugins: [
    maxTokensPlugin({ n: 1_000 }),
    maxDepthPlugin({ n: MAX_QUERY_DEPTH }),
    maxAliasesPlugin({ n: 10 }),
    costLimitPlugin({ maxCost: 5_000 }),
    useReadOnlyAccounts(),
  ],
});
