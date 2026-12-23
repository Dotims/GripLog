import { getOperationAST, Kind, type DocumentNode } from "graphql";
import { createGraphQLError, type Plugin } from "graphql-yoga";

import { READ_ONLY_MESSAGE } from "../http/demo-guard";
import type { GraphQLContext } from "./builder";

/**
 * A like is a toggle the next visitor can flip back, and it shows nobody's text.
 * Following stays closed: it would put a stranger's workouts in front of every later visitor.
 */
const OPEN_MUTATIONS = new Set(["likeWorkout", "unlikeWorkout"]);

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
