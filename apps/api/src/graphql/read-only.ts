import { getOperationAST, Kind, type DocumentNode } from "graphql";
import { createGraphQLError, type Plugin } from "graphql-yoga";

import { READ_ONLY_MESSAGE } from "../http/demo-guard";
import type { GraphQLContext } from "./builder";

/** Toggles a visitor can flip back; anything that stores text stays closed to the demo account. */
const OPEN_MUTATIONS = new Set(["likeWorkout", "unlikeWorkout", "follow", "unfollow"]);

/** True for queries, and for mutations made only of the fields above. */
export function isOpenToReadOnly(document: DocumentNode, operationName?: string | null): boolean {
  const operation = getOperationAST(document, operationName);
  if (operation?.operation !== "mutation") return true;
  return operation.selectionSet.selections.every(
    (selection) => selection.kind === Kind.FIELD && OPEN_MUTATIONS.has(selection.name.value),
  );
}

export function useReadOnlyAccounts(): Plugin<GraphQLContext> {
  return {
    onExecute({ args, setResultAndStopExecution }) {
      if (!args.contextValue.readOnly) return;
      if (isOpenToReadOnly(args.document, args.operationName)) return;
      setResultAndStopExecution({
        errors: [createGraphQLError(READ_ONLY_MESSAGE, { extensions: { code: "READ_ONLY" } })],
      });
    },
  };
}
